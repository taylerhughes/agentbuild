import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateComponentCode } from '@/lib/component-generator'

/**
 * POST /api/projects/[slug]/components/[id]/generate
 * Generate component code from style configuration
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
    const { variant_name = 'default' } = body

    // Fetch component with verification
    const { data: component } = await supabase
      .from('design_system_components')
      .select(`
        id,
        component_name,
        code_template,
        design_system_id,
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

    // Fetch style config for variant
    const { data: styleConfig } = await supabase
      .from('component_style_configs')
      .select('*')
      .eq('design_system_component_id', params.id)
      .eq('variant_name', variant_name)
      .single()

    if (!styleConfig) {
      return NextResponse.json(
        { error: `Style config for variant "${variant_name}" not found` },
        { status: 404 }
      )
    }

    // Fetch design tokens for reference resolution
    const { data: tokens } = await supabase
      .from('design_tokens')
      .select('*')
      .eq('design_system_id', component.design_system_id)

    // Generate code
    const result = await generateComponentCode(
      component.code_template,
      styleConfig,
      tokens || []
    )

    return NextResponse.json({
      component_name: component.component_name,
      variant_name,
      code: result.code,
      tailwind_classes: result.tailwindClasses,
      used_tokens: result.usedTokens
    })
  } catch (error) {
    console.error('Error in POST /api/projects/[slug]/components/[id]/generate:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
