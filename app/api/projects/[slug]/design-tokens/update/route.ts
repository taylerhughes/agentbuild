import { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function PATCH(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const supabase = await createClient()

    // Verify user owns this project
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: project } = await supabase
      .from('projects')
      .select('*')
      .eq('slug', params.slug)
      .eq('user_id', user.id)
      .single()

    if (!project) {
      return Response.json({ error: 'Project not found' }, { status: 404 })
    }

    if (!project.design_system_id) {
      return Response.json(
        { error: 'Project does not have a design system' },
        { status: 400 }
      )
    }

    const body = await request.json()
    const { tokenId, value } = body

    if (!tokenId || !value) {
      return Response.json(
        { error: 'Missing required fields: tokenId, value' },
        { status: 400 }
      )
    }

    // Verify token belongs to this project's design system
    const { data: token } = await supabase
      .from('design_tokens')
      .select('*')
      .eq('id', tokenId)
      .eq('design_system_id', project.design_system_id)
      .single()

    if (!token) {
      return Response.json(
        { error: 'Token not found or does not belong to this project' },
        { status: 404 }
      )
    }

    // Update the token
    const { data: updatedToken, error } = await supabase
      .from('design_tokens')
      .update({ value })
      .eq('id', tokenId)
      .select()
      .single()

    if (error) {
      console.error('Error updating token:', error)
      return Response.json({ error: 'Failed to update token' }, { status: 500 })
    }

    return Response.json({ success: true, token: updatedToken })
  } catch (error) {
    console.error('Error updating design token:', error)
    return Response.json(
      { error: 'Failed to update design token' },
      { status: 500 }
    )
  }
}
