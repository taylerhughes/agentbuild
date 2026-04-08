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

    const body = await request.json()
    const { conceptId } = body

    if (!conceptId) {
      return Response.json(
        { error: 'Missing required field: conceptId' },
        { status: 400 }
      )
    }

    // Get the approved UI concept
    const { data: concept } = await supabase
      .from('ui_concepts')
      .select('*')
      .eq('id', conceptId)
      .eq('project_id', project.id)
      .single()

    if (!concept) {
      return Response.json({ error: 'Concept not found' }, { status: 404 })
    }

    const systemPrompt = `You are a design system architect and front-end expert.

Your task is to analyze an HTML page and extract a comprehensive design system from it.

You must return a valid JSON object with the following structure:
{
  "designSystem": {
    "name": "Project Name Design System",
    "description": "Brief description",
    "framework": "react"
  },
  "tokens": [
    {
      "category": "colors",
      "name": "primary",
      "value": "#3B82F6",
      "css_variable": "--color-primary",
      "metadata": {"hex": "#3B82F6", "usage": "Primary buttons, links"}
    },
    {
      "category": "typography",
      "name": "heading-1",
      "value": "32px",
      "css_variable": "--font-size-h1"
    },
    {
      "category": "spacing",
      "name": "md",
      "value": "16px",
      "css_variable": "--space-md"
    }
  ],
  "components": [
    {
      "component_name": "Button",
      "category": "forms",
      "code_template": "export default function Button({ children, variant = 'primary' }: { children: React.ReactNode; variant?: 'primary' | 'secondary' }) { return <button className={variant === 'primary' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-800'}>{children}</button> }",
      "props_schema": {"variant": "primary | secondary", "children": "ReactNode"},
      "usage_example": "<Button variant='primary'>Click me</Button>",
      "preview_html": "<button class='bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700'>Click me</button>",
      "dependencies": []
    }
  ]
}

IMPORTANT: For each component, include a "preview_html" field with a simple HTML snippet showing what the component looks like. This should be plain HTML with inline Tailwind classes, NOT React JSX. Make it look good and representative of the actual component.

Extract:
1. Colors: All unique colors used (backgrounds, text, borders). Create a palette with primary, secondary, accent, neutral shades.
2. Typography: Font sizes, weights, line heights. Create a scale (h1-h6, body, small).
3. Spacing: Extract the spacing pattern used. Create a scale (xs, sm, md, lg, xl).
4. Shadows: Any box shadows used.
5. Border Radius: Rounding values.
6. Components: Identify reusable UI patterns (buttons, inputs, cards, navigation). Generate React components using Tailwind CSS.

CRITICAL: Return ONLY valid JSON, no markdown, no commentary.`

    const userPrompt = `Project: ${project.name}

HTML to analyze:
${concept.html}

Extract the design system as JSON.`

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 8000,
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

    let extracted
    try {
      extracted = JSON.parse(cleanJson)
    } catch (err) {
      console.error('Failed to parse extracted design system:', cleanJson)
      return Response.json(
        { error: 'Failed to parse design system extraction' },
        { status: 500 }
      )
    }

    // Create design system record
    const { data: designSystem, error: dsError } = await supabase
      .from('design_systems')
      .insert({
        name: extracted.designSystem.name || `${project.name} Design System`,
        slug: `${project.slug}-design-system`,
        description: extracted.designSystem.description || `Design system extracted from ${concept.direction} UI concept`,
        framework: 'react',
        source_ui_concept_id: concept.id,
        extracted_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (dsError) {
      console.error('Error creating design system:', dsError)
      return Response.json(
        { error: 'Failed to create design system' },
        { status: 500 }
      )
    }

    // Insert design tokens
    if (extracted.tokens && extracted.tokens.length > 0) {
      const tokenInserts = extracted.tokens.map((token: any) => ({
        design_system_id: designSystem.id,
        category: token.category,
        name: token.name,
        value: token.value,
        css_variable: token.css_variable,
        metadata: token.metadata || {},
      }))

      const { error: tokensError } = await supabase
        .from('design_tokens')
        .insert(tokenInserts)

      if (tokensError) {
        console.error('Error inserting design tokens:', tokensError)
      }
    }

    // Insert components and create preview records
    if (extracted.components && extracted.components.length > 0) {
      console.log(`Inserting ${extracted.components.length} components`)

      const componentInserts = extracted.components.map((comp: any) => ({
        design_system_id: designSystem.id,
        component_name: comp.component_name,
        category: comp.category,
        code_template: comp.code_template,
        props_schema: comp.props_schema || {},
        usage_example: comp.usage_example,
        dependencies: comp.dependencies || [],
      }))

      const { data: insertedComponents, error: componentsError } = await supabase
        .from('design_system_components')
        .insert(componentInserts)
        .select()

      if (componentsError) {
        console.error('Error inserting components:', componentsError)
      } else if (insertedComponents) {
        console.log(`Successfully inserted ${insertedComponents.length} components, now creating previews`)

        // Create default preview for each component using extracted preview_html
        const previewInserts = insertedComponents.map((comp: any, index: number) => {
          const originalComp = extracted.components[index]
          const preview = {
            design_system_component_id: comp.id,
            variant_name: 'default',
            preview_html: originalComp.preview_html || comp.usage_example || '<div>Component preview</div>',
            description: `Default ${comp.component_name} preview`,
          }
          console.log(`Creating preview for ${comp.component_name}:`, preview)
          return preview
        })

        const { data: insertedPreviews, error: previewsError } = await supabase
          .from('component_previews')
          .insert(previewInserts)
          .select()

        if (previewsError) {
          console.error('Error inserting component previews:', previewsError)
        } else {
          console.log(`Successfully created ${insertedPreviews?.length || 0} previews`)
        }
      }
    }

    // Update project to link design system
    await supabase
      .from('projects')
      .update({ design_system_id: designSystem.id })
      .eq('id', project.id)

    return Response.json({
      success: true,
      designSystemId: designSystem.id,
    })
  } catch (error) {
    console.error('Error extracting design system:', error)
    return Response.json(
      { error: 'Failed to extract design system' },
      { status: 500 }
    )
  }
}
