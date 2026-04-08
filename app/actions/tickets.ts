'use server'

import { createClient } from '@/lib/supabase/server'
import { Ticket } from '@/lib/types/database'
import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
})

// Helper function to extract JSON from markdown code blocks
function extractJSON(text: string): string {
  // Remove markdown code blocks if present
  const codeBlockRegex = /```(?:json)?\s*([\s\S]*?)```/
  const match = text.match(codeBlockRegex)
  if (match) {
    return match[1].trim()
  }
  return text.trim()
}

interface Question {
  question: string
  context?: string
}

interface GenerateQuestionsResult {
  success: boolean
  questions?: Question[]
  error?: string
}

interface GenerateTicketsInput {
  projectId: string
  answers: Record<string, string>
}

interface GenerateTicketsResult {
  success: boolean
  tickets?: Ticket[]
  error?: string
}

export async function generateQuestions(projectId: string): Promise<GenerateQuestionsResult> {
  try {
    const supabase = await createClient()

    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return { success: false, error: 'Not authenticated' }
    }

    // Get the project
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .eq('user_id', user.id)
      .single()

    if (projectError || !project) {
      return { success: false, error: 'Project not found' }
    }

    // Use Claude to generate clarifying questions
    const systemPrompt = `You are an expert product manager helping to gather requirements for a software project. Based on the project overview, generate 3-5 targeted clarifying questions that will help create a comprehensive backlog of development tickets.

Focus on:
- Technical stack preferences
- Key user flows and features
- Data models and integrations
- Non-functional requirements (auth, performance, etc.)
- Deployment and infrastructure needs

Return ONLY a JSON array of questions in this exact format:
[
  {"question": "What authentication method do you prefer?", "context": "This helps determine user management tickets"},
  {"question": "Will you need real-time features?", "context": "Affects infrastructure and technology choices"}
]`

    const userPrompt = `Project Name: ${project.name}
Project Overview: ${project.overview}

Generate 3-5 targeted questions to gather the information needed to create a development backlog.`

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 2000,
      messages: [{
        role: 'user',
        content: userPrompt,
      }],
      system: systemPrompt,
    })

    // Extract the JSON from the response
    const content = message.content
      .filter(block => block.type === 'text')
      .map(block => (block as Anthropic.TextBlock).text)
      .join('\n')

    const jsonContent = extractJSON(content)
    const questions = JSON.parse(jsonContent) as Question[]

    return { success: true, questions }
  } catch (error) {
    console.error('Error generating questions:', error)
    return { success: false, error: 'Failed to generate questions' }
  }
}

export async function generateTickets(input: GenerateTicketsInput): Promise<GenerateTicketsResult> {
  try {
    const supabase = await createClient()

    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return { success: false, error: 'Not authenticated' }
    }

    // Get the project
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', input.projectId)
      .eq('user_id', user.id)
      .single()

    if (projectError || !project) {
      return { success: false, error: 'Project not found' }
    }

    // Format answers for the prompt
    const answersText = Object.entries(input.answers)
      .map(([question, answer]) => `Q: ${question}\nA: ${answer}`)
      .join('\n\n')

    // Use Claude to generate tickets
    const systemPrompt = `You are an expert product manager and tech lead. Generate a prioritized backlog of development tickets for a software project.

Each ticket should:
- Have a clear, actionable title
- Include a detailed description with acceptance criteria
- Be appropriately scoped (not too large, not too small)
- Be ordered by logical implementation sequence

Return ONLY a JSON array of tickets in this exact format:
[
  {
    "title": "Set up authentication system",
    "description": "Implement user authentication using [specified method]\\n\\nAcceptance Criteria:\\n- Users can sign up with email/password\\n- Users can log in\\n- Sessions are managed securely",
    "priority": "high",
    "status": "backlog"
  }
]

Priorities: "low", "medium", "high", "critical"
Status: always use "backlog"`

    const userPrompt = `Project Name: ${project.name}
Project Overview: ${project.overview}

Requirements gathered:
${answersText}

Generate 8-12 development tickets that cover the full scope of building this product. Focus on MVP features first, then enhancements.`

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 4000,
      messages: [{
        role: 'user',
        content: userPrompt,
      }],
      system: systemPrompt,
    })

    // Extract the JSON from the response
    const content = message.content
      .filter(block => block.type === 'text')
      .map(block => (block as Anthropic.TextBlock).text)
      .join('\n')

    const jsonContent = extractJSON(content)
    const ticketsData = JSON.parse(jsonContent) as Array<{
      title: string
      description: string
      priority: 'low' | 'medium' | 'high' | 'critical'
      status: 'backlog'
    }>

    // Insert tickets into database
    const ticketsToInsert = ticketsData.map((ticket, index) => ({
      project_id: input.projectId,
      title: ticket.title,
      description: ticket.description,
      priority: ticket.priority,
      status: ticket.status as 'backlog',
      ai_generated: true,
      order_index: index,
    }))

    const { data: tickets, error: insertError } = await supabase
      .from('tickets')
      .insert(ticketsToInsert)
      .select()

    if (insertError || !tickets) {
      return { success: false, error: 'Failed to save tickets' }
    }

    return { success: true, tickets: tickets as Ticket[] }
  } catch (error) {
    console.error('Error generating tickets:', error)
    return { success: false, error: 'Failed to generate tickets' }
  }
}

export async function getProjectTickets(projectId: string): Promise<Ticket[]> {
  try {
    const supabase = await createClient()

    const { data: tickets, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('project_id', projectId)
      .order('order_index', { ascending: true })

    if (error || !tickets) {
      return []
    }

    return tickets as Ticket[]
  } catch (error) {
    console.error('Error getting tickets:', error)
    return []
  }
}

export async function getTicket(ticketId: string) {
  try {
    const supabase = await createClient()

    const { data: ticket, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('id', ticketId)
      .single()

    if (error || !ticket) {
      return { success: false, error: 'Ticket not found', ticket: null }
    }

    return { success: true, ticket: ticket as Ticket }
  } catch (error) {
    console.error('Error fetching ticket:', error)
    return { success: false, error: 'Failed to fetch ticket', ticket: null }
  }
}

export async function updateTicketStatus(ticketId: string, status: Ticket['status']): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    const { error } = await supabase
      .from('tickets')
      .update({ status })
      .eq('id', ticketId)

    if (error) {
      return { success: false, error: 'Failed to update ticket' }
    }

    return { success: true }
  } catch (error) {
    console.error('Error updating ticket:', error)
    return { success: false, error: 'Failed to update ticket' }
  }
}

export async function setCurrentPreview(ticketId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    // Get the ticket to find the project
    const { data: ticket, error: ticketError } = await supabase
      .from('tickets')
      .select('project_id, status')
      .eq('id', ticketId)
      .single()

    if (ticketError || !ticket) {
      return { success: false, error: 'Ticket not found' }
    }

    // Update this ticket to be the current preview
    // The database trigger will automatically unset other tickets
    const { error } = await supabase
      .from('tickets')
      .update({
        is_current_preview: true,
        status: 'in_preview',
        preview_deployed_at: new Date().toISOString(),
      })
      .eq('id', ticketId)

    if (error) {
      return { success: false, error: 'Failed to set current preview' }
    }

    return { success: true }
  } catch (error) {
    console.error('Error setting current preview:', error)
    return { success: false, error: 'Failed to set current preview' }
  }
}

export async function getCurrentPreviewTicket(projectId: string): Promise<Ticket | null> {
  try {
    const supabase = await createClient()

    const { data: ticket, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('project_id', projectId)
      .eq('is_current_preview', true)
      .single()

    if (error || !ticket) {
      return null
    }

    return ticket as Ticket
  } catch (error) {
    console.error('Error getting current preview ticket:', error)
    return null
  }
}

export async function markTicketDeployed(ticketId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    const { error } = await supabase
      .from('tickets')
      .update({
        status: 'deployed',
        deployed_at: new Date().toISOString(),
        is_current_preview: false,
      })
      .eq('id', ticketId)

    if (error) {
      return { success: false, error: 'Failed to mark ticket as deployed' }
    }

    return { success: true }
  } catch (error) {
    console.error('Error marking ticket as deployed:', error)
    return { success: false, error: 'Failed to mark ticket as deployed' }
  }
}
