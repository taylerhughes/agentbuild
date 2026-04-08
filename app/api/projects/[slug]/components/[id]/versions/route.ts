import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * GET /api/projects/[slug]/components/[id]/versions
 * Fetch version history for a component
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string; id: string } }
) {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify component belongs to user's project
    const { data: component } = await supabase
      .from('design_system_components')
      .select(`
        id,
        design_systems!inner (
          id,
          projects!inner (
            user_id,
            slug
          )
        )
      `)
      .eq('id', params.id)
      .single()

    if (!component) {
      return NextResponse.json({ error: 'Component not found' }, { status: 404 })
    }

    const componentData = component as any
    if (componentData.design_systems.projects.user_id !== user.id ||
        componentData.design_systems.projects.slug !== params.slug) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Fetch all versions
    const { data: versions, error } = await supabase
      .from('component_versions')
      .select(`
        id,
        version_number,
        change_description,
        change_type,
        created_at,
        created_by
      `)
      .eq('design_system_component_id', params.id)
      .order('version_number', { ascending: false })

    if (error) {
      console.error('Error fetching versions:', error)
      return NextResponse.json({ error: 'Failed to fetch versions' }, { status: 500 })
    }

    return NextResponse.json({ versions })
  } catch (error) {
    console.error('Error in GET /api/projects/[slug]/components/[id]/versions:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * POST /api/projects/[slug]/components/[id]/versions/restore
 * Restore a component to a specific version
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { slug: string; id: string } }
) {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Parse request body
    const body = await request.json()
    const { version_number } = body

    if (!version_number) {
      return NextResponse.json({ error: 'version_number is required' }, { status: 400 })
    }

    // Verify component belongs to user's project
    const { data: component } = await supabase
      .from('design_system_components')
      .select(`
        id,
        design_systems!inner (
          id,
          projects!inner (
            user_id,
            slug
          )
        )
      `)
      .eq('id', params.id)
      .single()

    if (!component) {
      return NextResponse.json({ error: 'Component not found' }, { status: 404 })
    }

    const componentData = component as any
    if (componentData.design_systems.projects.user_id !== user.id ||
        componentData.design_systems.projects.slug !== params.slug) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Fetch the version to restore
    const { data: version, error: versionError } = await supabase
      .from('component_versions')
      .select('*')
      .eq('design_system_component_id', params.id)
      .eq('version_number', version_number)
      .single()

    if (versionError || !version) {
      return NextResponse.json({ error: 'Version not found' }, { status: 404 })
    }

    // Update component with version data
    const { error: updateError } = await supabase
      .from('design_system_components')
      .update({
        code_template: version.code_template,
        props_schema: version.props_schema
      })
      .eq('id', params.id)

    if (updateError) {
      console.error('Error restoring component version:', updateError)
      return NextResponse.json({ error: 'Failed to restore version' }, { status: 500 })
    }

    // Restore style configs if snapshot exists
    if (version.style_config_snapshot) {
      for (const [styleConfigId, styleUpdates] of Object.entries(version.style_config_snapshot)) {
        await supabase
          .from('component_style_configs')
          .update(styleUpdates as any)
          .eq('id', styleConfigId)
      }
    }

    // Create a new version record for this restoration
    const { data: versions } = await supabase
      .from('component_versions')
      .select('version_number')
      .eq('design_system_component_id', params.id)
      .order('version_number', { ascending: false })
      .limit(1)

    const nextVersion = versions && versions.length > 0 ? versions[0].version_number + 1 : 1

    await supabase
      .from('component_versions')
      .insert({
        design_system_component_id: params.id,
        version_number: nextVersion,
        code_template: version.code_template,
        style_config_snapshot: version.style_config_snapshot,
        props_schema: version.props_schema,
        change_type: 'manual',
        change_description: `Restored to version ${version_number}`,
        created_by: user.id
      })

    return NextResponse.json({
      success: true,
      restored_version: version_number,
      new_version: nextVersion
    })
  } catch (error) {
    console.error('Error in POST /api/projects/[slug]/components/[id]/versions/restore:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
