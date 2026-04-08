import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * POST /api/projects/[slug]/ui-concepts/select
 * Mark a UI concept as selected
 */
export async function POST(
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
      .select('id, user_id')
      .eq('slug', params.slug)
      .eq('user_id', user.id)
      .single()

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // Parse request body
    const { conceptId } = await request.json()

    if (!conceptId) {
      return NextResponse.json({ error: 'Concept ID is required' }, { status: 400 })
    }

    // Verify concept belongs to project
    const { data: concept, error: conceptError } = await supabase
      .from('ui_concepts')
      .select('id, project_id')
      .eq('id', conceptId)
      .single()

    if (conceptError || !concept || concept.project_id !== project.id) {
      return NextResponse.json({ error: 'Concept not found' }, { status: 404 })
    }

    // Unselect all other concepts for this project
    await supabase
      .from('ui_concepts')
      .update({ selected: false })
      .eq('project_id', project.id)

    // Mark this concept as selected
    const { error: updateError } = await supabase
      .from('ui_concepts')
      .update({ selected: true })
      .eq('id', conceptId)

    if (updateError) {
      console.error('Error selecting concept:', updateError)
      return NextResponse.json({ error: 'Failed to select concept' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error in POST /api/projects/[slug]/ui-concepts/select:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
