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
    const { screenType, description } = body

    if (!screenType) {
      return Response.json(
        { error: 'Missing required field: screenType' },
        { status: 400 }
      )
    }

    // Get design system with tokens and components
    const { data: designSystem } = await supabase
      .from('design_systems')
      .select('*')
      .eq('id', project.design_system_id)
      .single()

    const { data: tokens } = await supabase
      .from('design_tokens')
      .select('*')
      .eq('design_system_id', project.design_system_id)

    const { data: components } = await supabase
      .from('design_system_components')
      .select('*')
      .eq('design_system_id', project.design_system_id)

    // Build design system context
    const colorTokens = tokens?.filter(t => t.category === 'colors') || []
    const typographyTokens = tokens?.filter(t => t.category === 'typography') || []
    const spacingTokens = tokens?.filter(t => t.category === 'spacing') || []

    const tokensContext = `
DESIGN TOKENS:
Colors:
${colorTokens.map(t => `  ${t.name}: ${t.value} (${t.css_variable})`).join('\n')}

Typography:
${typographyTokens.map(t => `  ${t.name}: ${t.value} (${t.css_variable})`).join('\n')}

Spacing:
${spacingTokens.map(t => `  ${t.name}: ${t.value} (${t.css_variable})`).join('\n')}
`

    const componentsContext = components && components.length > 0 ? `
AVAILABLE COMPONENTS:
${components.map(c => `
${c.component_name} (${c.category}):
  Code: ${c.code_template.slice(0, 200)}...
  Usage: ${c.usage_example || 'No example'}
`).join('\n')}
` : 'No components defined yet.'

    const screenTypeDescriptions: Record<string, string> = {
      dashboard: 'a data-rich dashboard with charts, stats, and key metrics',
      landing: 'a landing page with hero section, features, and call-to-action',
      form: 'a form page with various input fields and validation',
      profile: 'a user profile page with avatar, bio, and activity',
      settings: 'a settings page with tabs and configuration options',
      list: 'a list/table view with filtering and pagination',
      detail: 'a detail page showing comprehensive information about an item',
      onboarding: 'an onboarding flow with steps and progress',
    }

    const systemPrompt = `You are a senior UI/UX designer and front-end developer.

Your task is to generate a complete, production-ready example screen that showcases a design system.

CRITICAL RULES:
1. Return ONLY raw HTML - no markdown, no backticks, no code blocks, no commentary
2. Include ALL styles in a <style> block using CSS variables from the design tokens
3. The HTML must be completely self-contained and work in a sandboxed iframe
4. Make it responsive and modern
5. Use the design tokens extensively via CSS variables (var(--color-primary), etc.)
6. If components are available, use HTML that matches their patterns
7. Create realistic content - names, text, numbers that make sense
8. Make it look professional and polished
9. Include proper spacing, typography hierarchy, and visual balance
10. The screen should showcase the design system's capabilities

Design System Context:
${tokensContext}
${componentsContext}

Screen Type: ${screenTypeDescriptions[screenType] || screenType}
Project: ${project.name}
${description ? `Additional Requirements: ${description}` : ''}`

    const userPrompt = `Generate a complete example ${screenType} screen that showcases this design system.

The screen should:
- Use design tokens extensively
- Look professional and production-ready
- Include realistic content
- Be fully responsive
- Demonstrate the design system's visual style

Generate the HTML now.`

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 8000,
      messages: [{
        role: 'user',
        content: userPrompt,
      }],
      system: systemPrompt,
    })

    const html = message.content
      .filter(block => block.type === 'text')
      .map(block => (block as Anthropic.TextBlock).text)
      .join('\n')
      .trim()

    // Remove markdown code blocks if Claude added them despite instructions
    const cleanHtml = html.replace(/```html\n?/g, '').replace(/```\n?/g, '').trim()

    // Save to database
    const { data: screen, error } = await supabase
      .from('generated_screens')
      .insert({
        design_system_id: project.design_system_id,
        screen_type: screenType,
        description: description || null,
        html: cleanHtml,
      })
      .select()
      .single()

    if (error) {
      console.error('Error saving generated screen:', error)
      return Response.json({ error: 'Failed to save screen' }, { status: 500 })
    }

    return Response.json({ success: true, screen })
  } catch (error) {
    console.error('Error generating screen:', error)
    return Response.json(
      { error: 'Failed to generate screen' },
      { status: 500 }
    )
  }
}
