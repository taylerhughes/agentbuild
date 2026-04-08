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
    const { conceptId, feedback, brief } = body

    if (!conceptId || !feedback || !brief) {
      return Response.json(
        { error: 'Missing required fields: conceptId, feedback, brief' },
        { status: 400 }
      )
    }

    // Get the current concept
    const { data: concept } = await supabase
      .from('ui_concepts')
      .select('*')
      .eq('id', conceptId)
      .eq('project_id', project.id)
      .single()

    if (!concept) {
      return Response.json({ error: 'Concept not found' }, { status: 404 })
    }

    // Build iteration context from existing iterations
    const iterations = concept.iterations || []
    let iterationContext = `\n\nCurrent HTML to improve:\n${concept.html}\n\nUser feedback: ${feedback}\n`

    if (iterations.length > 0) {
      iterationContext += `\n\nPrevious iterations and feedback:\n`
      iterations.forEach((item: any, idx: number) => {
        iterationContext += `\nIteration ${idx + 1}:\nFeedback: ${item.feedback}\n`
      })
    }

    const directionDescriptions = {
      minimal: 'Minimal & Clean - Focus on whitespace, simple typography, muted colors, and essential elements only. Think Apple or Linear.',
      bold: 'Bold & Expressive - Use striking colors, large typography, creative layouts, and eye-catching visual elements. Think Stripe or Figma marketing.',
      functional: 'Functional & Data-Dense - Prioritize information display, tables, charts, compact layouts. Think dashboards or admin panels.',
      playful: 'Playful & Modern - Use gradients, rounded corners, friendly illustrations, bright colors. Think Notion or Slack.'
    }

    const systemPrompt = `You are a senior UI designer and front-end developer.

Your task is to improve upon an existing UI design while maintaining the ${directionDescriptions[concept.direction as keyof typeof directionDescriptions]}

CRITICAL RULES:
1. Return ONLY raw HTML - no markdown, no backticks, no code blocks, no commentary
2. Include ALL styles in a <style> block within the HTML
3. The HTML must be completely self-contained and work in a sandboxed iframe
4. Make it responsive and fill the viewport
5. Use only standard HTML/CSS - no external dependencies
6. Design should clearly reflect the "${concept.direction}" direction
7. Base the content and structure on the product brief provided
8. This is an iteration - improve upon the previous version based on the user's feedback
9. Keep what works, change what doesn't based on the feedback`

    const userPrompt = `Product brief: ${brief}${iterationContext}

Generate an improved version of the HTML page based on the feedback.`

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

    // Add current version to iterations array
    const newIterations = [
      ...iterations,
      {
        feedback,
        html: concept.html,
        created_at: new Date().toISOString(),
      }
    ]

    // Update the concept with new HTML and iteration history
    const { error } = await supabase
      .from('ui_concepts')
      .update({
        html: cleanHtml,
        iterations: newIterations,
      })
      .eq('id', conceptId)

    if (error) {
      console.error('Error updating UI concept:', error)
      return Response.json({ error: 'Failed to update concept' }, { status: 500 })
    }

    return Response.json({ html: cleanHtml, iterations: newIterations })
  } catch (error) {
    console.error('Error iterating UI concept:', error)
    return Response.json(
      { error: 'Failed to iterate UI concept' },
      { status: 500 }
    )
  }
}
