import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
})

/**
 * POST /api/projects/generate-title
 * Generate a project title based on the user's description
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { description } = await request.json()

    if (!description || description.trim().length === 0) {
      return NextResponse.json({ error: 'Description is required' }, { status: 400 })
    }

    const systemPrompt = `You are a product naming expert. Generate a descriptive, clear project name based on the user's description.

Rules:
- Return ONLY the project name, nothing else
- Keep it short (2-4 words max)
- Make it descriptive and clearly convey what the product does
- Use PascalCase (e.g., "HabitTracker", "ExpenseManager", "TeamCollaborationTool")
- Be straightforward and professional, not creative or clever
- The name should instantly tell someone what the product is`

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 100,
      messages: [
        {
          role: 'user',
          content: `Generate a project name for: ${description}`,
        },
      ],
      system: systemPrompt,
    })

    const title = message.content
      .filter((block) => block.type === 'text')
      .map((block) => (block as Anthropic.TextBlock).text)
      .join('')
      .trim()

    return NextResponse.json({ title })
  } catch (error) {
    console.error('Error generating title:', error)
    return NextResponse.json({ error: 'Failed to generate title' }, { status: 500 })
  }
}
