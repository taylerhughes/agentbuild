import { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
})

export async function POST(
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
    const { description } = body

    if (!description) {
      return Response.json(
        { error: 'Missing required field: description' },
        { status: 400 }
      )
    }

    // Get design system with tokens
    const { data: designSystem } = await supabase
      .from('design_systems')
      .select('*')
      .eq('id', project.design_system_id)
      .single()

    const { data: tokens } = await supabase
      .from('design_tokens')
      .select('*')
      .eq('design_system_id', project.design_system_id)

    const { data: existingComponents } = await supabase
      .from('design_system_components')
      .select('component_name, category')
      .eq('design_system_id', project.design_system_id)

    // Build context about the design system
    const colorTokens = tokens?.filter(t => t.category === 'colors') || []
    const typographyTokens = tokens?.filter(t => t.category === 'typography') || []
    const spacingTokens = tokens?.filter(t => t.category === 'spacing') || []

    const designSystemContext = `
Design System: ${designSystem?.name}
Framework: React with Tailwind CSS

Available Design Tokens:
Colors: ${colorTokens.map(t => `${t.name} (${t.value})`).join(', ')}
Typography: ${typographyTokens.map(t => `${t.name} (${t.value})`).join(', ')}
Spacing: ${spacingTokens.map(t => `${t.name} (${t.value})`).join(', ')}

Existing Components: ${existingComponents?.map(c => c.component_name).join(', ') || 'None'}
`

    const systemPrompt = `You are a senior front-end developer and component library architect.

Your task is to generate a new React component that matches an existing design system.

You must return a valid JSON object with the following structure:
{
  "component": {
    "component_name": "Button",
    "category": "forms",
    "code_template": "export default function Button({ children, variant = 'primary' }: { children: React.ReactNode; variant?: 'primary' | 'secondary' }) { return <button className={variant === 'primary' ? 'bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700' : 'bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300'}>{children}</button> }",
    "props_schema": {"variant": "primary | secondary", "children": "ReactNode"},
    "usage_example": "<Button variant='primary'>Click me</Button>",
    "dependencies": []
  },
  "previews": [
    {
      "variant_name": "default",
      "preview_html": "<button class='bg-blue-600 text-white px-4 py-2 rounded-md'>Click me</button>",
      "props_values": {"variant": "primary", "children": "Click me"},
      "description": "Default primary button"
    },
    {
      "variant_name": "secondary",
      "preview_html": "<button class='bg-gray-200 text-gray-800 px-4 py-2 rounded-md'>Click me</button>",
      "props_values": {"variant": "secondary", "children": "Click me"},
      "description": "Secondary button variant"
    }
  ]
}

CRITICAL RULES:
1. Return ONLY valid JSON - no markdown, no backticks, no commentary
2. Use React with TypeScript
3. Use Tailwind CSS classes that match the design tokens provided
4. Include multiple variant previews (default, hover, disabled, etc. as appropriate)
5. Component should be production-ready and accessible
6. Category should be one of: forms, navigation, layout, feedback, data-display
7. Generate self-contained preview HTML for each variant

Design System Context:
${designSystemContext}`

    const userPrompt = `Generate a component based on this description:

${description}

Return the component as JSON.`

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 4000,
      messages: [{
        role: 'user',
        content: userPrompt,
      }],
      system: systemPrompt,
    })

    const responseText = message.content
      .filter(block => block.type === 'text')
      .map(block => (block as Anthropic.TextBlock).text)
      .join('\n')
      .trim()

    // Clean up response - remove markdown if present
    const cleanJson = responseText
      .replace(/```json\n?/g, '')
      .replace(/```\n?/g, '')
      .trim()

    let generated
    try {
      generated = JSON.parse(cleanJson)
    } catch (err) {
      console.error('Failed to parse generated component:', cleanJson)
      return Response.json(
        { error: 'Failed to parse component generation' },
        { status: 500 }
      )
    }

    // Insert component
    const { data: component, error: componentError } = await supabase
      .from('design_system_components')
      .insert({
        design_system_id: project.design_system_id,
        component_name: generated.component.component_name,
        category: generated.component.category,
        code_template: generated.component.code_template,
        props_schema: generated.component.props_schema || {},
        usage_example: generated.component.usage_example,
        dependencies: generated.component.dependencies || [],
      })
      .select()
      .single()

    if (componentError) {
      console.error('Error inserting component:', componentError)
      return Response.json(
        { error: 'Failed to save component' },
        { status: 500 }
      )
    }

    // Insert previews
    if (generated.previews && generated.previews.length > 0) {
      const previewInserts = generated.previews.map((preview: any) => ({
        design_system_component_id: component.id,
        variant_name: preview.variant_name,
        preview_html: preview.preview_html,
        props_values: preview.props_values || {},
        description: preview.description,
      }))

      const { error: previewsError } = await supabase
        .from('component_previews')
        .insert(previewInserts)

      if (previewsError) {
        console.error('Error inserting previews:', previewsError)
      }
    }

    return Response.json({
      success: true,
      componentId: component.id,
    })
  } catch (error) {
    console.error('Error generating component:', error)
    return Response.json(
      { error: 'Failed to generate component' },
      { status: 500 }
    )
  }
}
