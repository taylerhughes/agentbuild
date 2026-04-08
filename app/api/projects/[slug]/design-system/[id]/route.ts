import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * GET /api/projects/[slug]/design-system/[id]
 * Fetch design system data with component and token counts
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

    // Get design system
    const { data: designSystem, error: dsError } = await supabase
      .from('design_systems')
      .select('*')
      .eq('id', params.id)
      .single()

    if (dsError || !designSystem) {
      return NextResponse.json({ error: 'Design system not found' }, { status: 404 })
    }

    // Get component count
    const { count: componentsCount } = await supabase
      .from('design_system_components')
      .select('*', { count: 'exact', head: true })
      .eq('design_system_id', params.id)

    // Get token count
    const { count: tokensCount } = await supabase
      .from('design_tokens')
      .select('*', { count: 'exact', head: true })
      .eq('design_system_id', params.id)

    return NextResponse.json({
      id: designSystem.id,
      name: designSystem.name,
      description: designSystem.description,
      componentsCount: componentsCount || 0,
      tokensCount: tokensCount || 0,
    })
  } catch (error) {
    console.error('Error in GET /api/projects/[slug]/design-system/[id]:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
