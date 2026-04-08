import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * GET /api/projects/[slug]/ui-concepts
 * Load existing UI concepts for a project
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } }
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

    // Get project and verify ownership
    const { data: project } = await supabase
      .from('projects')
      .select('id, user_id, design_system_id')
      .eq('slug', params.slug)
      .eq('user_id', user.id)
      .single()

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // Get all UI concepts for this project
    const { data: concepts, error: conceptsError } = await supabase
      .from('ui_concepts')
      .select('*')
      .eq('project_id', project.id)
      .order('created_at', { ascending: true })

    if (conceptsError) {
      console.error('Error fetching concepts:', conceptsError)
      return NextResponse.json({ error: 'Failed to fetch concepts' }, { status: 500 })
    }

    return NextResponse.json({
      concepts: concepts || [],
      designSystemId: project.design_system_id,
    })
  } catch (error) {
    console.error('Error in GET /api/projects/[slug]/ui-concepts:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
