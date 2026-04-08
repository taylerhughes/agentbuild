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
    const { brief, direction, history = [] } = body

    if (!brief || !direction) {
      return Response.json(
        { error: 'Missing required fields: brief, direction' },
        { status: 400 }
      )
    }

    // Build iteration context from history
    let iterationContext = ''
    if (history.length > 0) {
      iterationContext = `\n\nPrevious iterations and feedback:\n`
      history.forEach((item: any, idx: number) => {
        iterationContext += `\nIteration ${idx + 1}:\nFeedback: ${item.feedback}\n`
      })
      iterationContext += `\nCurrent HTML to improve:\n${history[history.length - 1].html}\n`
    }

    const directionDescriptions = {
      minimal: 'Minimal & Clean - Focus on whitespace, simple typography, muted colors, and essential elements only. Think Apple or Linear.',
      bold: 'Bold & Expressive - Use striking colors, large typography, creative layouts, and eye-catching visual elements. Think Stripe or Figma marketing.',
      functional: 'Functional & Data-Dense - Prioritize information display, tables, charts, compact layouts. Think dashboards or admin panels.',
      playful: 'Playful & Modern - Use gradients, rounded corners, friendly illustrations, bright colors. Think Notion or Slack.'
    }

    const systemPrompt = `You are a senior UI designer and front-end developer.

Your task is to create a ${directionDescriptions[direction as keyof typeof directionDescriptions]}

CRITICAL RULES:
1. Return ONLY raw HTML - no markdown, no backticks, no code blocks, no commentary
2. Include ALL styles in a <style> block within the HTML
3. The HTML must be completely self-contained and work in a sandboxed iframe
4. Make it responsive and fill the viewport
5. Use only standard HTML/CSS - no external dependencies
6. Design should clearly reflect the "${direction}" direction
7. Base the content and structure on the product brief provided
${history.length > 0 ? '8. This is an iteration - improve upon the previous version based on the feedback' : ''}

The HTML should represent a key screen or component from the product, not just a landing page.`

    const userPrompt = `Product brief: ${brief}${iterationContext}

Generate a complete, self-contained HTML page that demonstrates this UI concept.`

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 4000,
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
    const { data: concept, error } = await supabase
      .from('ui_concepts')
      .insert({
        project_id: project.id,
        direction,
        html: cleanHtml,
        selected: false,
      })
      .select()
      .single()

    if (error) {
      console.error('Error saving UI concept:', error)
      return Response.json({ error: 'Failed to save concept' }, { status: 500 })
    }

    return Response.json({ html: cleanHtml, id: concept.id })
  } catch (error) {
    console.error('Error generating UI concept:', error)
    return Response.json(
      { error: 'Failed to generate UI concept' },
      { status: 500 }
    )
  }
}
