import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * PATCH /api/projects/[slug]/prd
 * Update the PRD content
 */
export async function PATCH(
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
      .select('id')
      .eq('slug', params.slug)
      .eq('user_id', user.id)
      .single()

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    const body = await request.json()
    const { content } = body

    if (!content) {
      return NextResponse.json(
        { error: 'Content is required' },
        { status: 400 }
      )
    }

    // Get the current PRD
    const { data: currentPrd } = await supabase
      .from('prds')
      .select('*')
      .eq('project_id', project.id)
      .order('version', { ascending: false })
      .limit(1)
      .single()

    if (!currentPrd) {
      return NextResponse.json({ error: 'PRD not found' }, { status: 404 })
    }

    // Update the PRD
    const { data: updatedPrd, error: updateError } = await supabase
      .from('prds')
      .update({
        content,
        updated_at: new Date().toISOString(),
      })
      .eq('id', currentPrd.id)
      .select()
      .single()

    if (updateError) {
      console.error('Error updating PRD:', updateError)
      return NextResponse.json(
        { error: 'Failed to update PRD' },
        { status: 500 }
      )
    }

    return NextResponse.json({ prd: updatedPrd })
  } catch (error) {
    console.error('Error in PATCH /api/projects/[slug]/prd:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
