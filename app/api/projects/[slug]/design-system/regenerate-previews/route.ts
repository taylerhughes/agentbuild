import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * POST /api/projects/[slug]/design-system/regenerate-previews
 * Regenerate missing previews for existing design system components
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const supabase = await createClient()

    // Verify user owns this project
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: project } = await supabase
      .from('projects')
      .select('*, design_system_id')
      .eq('slug', params.slug)
      .eq('user_id', user.id)
      .single()

    if (!project || !project.design_system_id) {
      return NextResponse.json({ error: 'Project or design system not found' }, { status: 404 })
    }

    // Get all components for this design system
    const { data: components } = await supabase
      .from('design_system_components')
      .select('*')
      .eq('design_system_id', project.design_system_id)

    if (!components || components.length === 0) {
      return NextResponse.json({ message: 'No components found' }, { status: 200 })
    }

    // For each component, check if it has previews
    let created = 0
    for (const component of components) {
      const { data: existingPreviews } = await supabase
        .from('component_previews')
        .select('id')
        .eq('design_system_component_id', component.id)

      if (!existingPreviews || existingPreviews.length === 0) {
        // Create a default preview
        const { error: previewError } = await supabase
          .from('component_previews')
          .insert({
            design_system_component_id: component.id,
            variant_name: 'default',
            preview_html: component.usage_example || '<div class="p-4">Component preview</div>',
            description: `Default ${component.component_name} preview`,
          })

        if (!previewError) {
          created++
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `Created ${created} preview(s)`,
      created,
    })
  } catch (error) {
    console.error('Error regenerating previews:', error)
    return NextResponse.json(
      { error: 'Failed to regenerate previews' },
      { status: 500 }
    )
  }
}
