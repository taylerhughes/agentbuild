'use server'

import { createClient } from '@/lib/supabase/server'
import { inngest } from '@/lib/inngest'

export async function startAgentOnTicket(ticketId: string) {
  try {
    const supabase = await createClient()

    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return { success: false, error: 'Not authenticated' }
    }

    // Get the ticket and verify ownership
    const { data: ticket, error: ticketError } = await supabase
      .from('tickets')
      .select('*, projects(*)')
      .eq('id', ticketId)
      .single()

    if (ticketError || !ticket) {
      return { success: false, error: 'Ticket not found' }
    }

    const project = (ticket as any).projects
    if (!project || project.user_id !== user.id) {
      return { success: false, error: 'Not authorized' }
    }

    // Update ticket status to in_progress
    const { error: updateError } = await supabase
      .from('tickets')
      .update({
        status: 'in_progress',
        agent_status: 'pending',
      })
      .eq('id', ticketId)

    if (updateError) {
      return { success: false, error: 'Failed to update ticket status' }
    }

    // Trigger the Inngest function
    await inngest.send({
      name: 'ticket/agent.start',
      data: {
        ticketId,
        projectId: project.id,
        userId: user.id,
      },
    })

    return { success: true }
  } catch (error) {
    console.error('Error starting agent:', error)
    return { success: false, error: 'Failed to start agent' }
  }
}

export async function getAgentLogs(projectId: string, limit: number = 10) {
  try {
    const supabase = await createClient()

    const { data: logs, error } = await supabase
      .from('agent_logs')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error) {
      return { success: false, error: 'Failed to fetch logs', logs: [] }
    }

    return { success: true, logs: logs || [] }
  } catch (error) {
    console.error('Error fetching agent logs:', error)
    return { success: false, error: 'Failed to fetch logs', logs: [] }
  }
}

export async function getTicketAgentLogs(ticketId: string) {
  try {
    const supabase = await createClient()

    const { data: logs, error } = await supabase
      .from('agent_logs')
      .select('*')
      .eq('ticket_id', ticketId)
      .order('created_at', { ascending: false })

    if (error) {
      return { success: false, error: 'Failed to fetch logs', logs: [] }
    }

    return { success: true, logs: logs || [] }
  } catch (error) {
    console.error('Error fetching ticket agent logs:', error)
    return { success: false, error: 'Failed to fetch logs', logs: [] }
  }
}

export async function retryFailedTicket(ticketId: string) {
  try {
    const supabase = await createClient()

    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return { success: false, error: 'Not authenticated' }
    }

    // Get the ticket and verify ownership
    const { data: ticket, error: ticketError } = await supabase
      .from('tickets')
      .select('*, projects(*)')
      .eq('id', ticketId)
      .single()

    if (ticketError || !ticket) {
      return { success: false, error: 'Ticket not found' }
    }

    const project = (ticket as any).projects
    if (!project || project.user_id !== user.id) {
      return { success: false, error: 'Not authorized' }
    }

    // Reset ticket status
    const { error: updateError } = await supabase
      .from('tickets')
      .update({
        agent_status: 'pending',
      })
      .eq('id', ticketId)

    if (updateError) {
      return { success: false, error: 'Failed to reset ticket status' }
    }

    // Trigger the Inngest function again
    await inngest.send({
      name: 'ticket/agent.start',
      data: {
        ticketId,
        projectId: project.id,
        userId: user.id,
      },
    })

    return { success: true }
  } catch (error) {
    console.error('Error retrying agent:', error)
    return { success: false, error: 'Failed to retry agent' }
  }
}

export async function clearAgentStatus(ticketId: string) {
  try {
    const supabase = await createClient()

    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return { success: false, error: 'Not authenticated' }
    }

    // Get the ticket and verify ownership
    const { data: ticket, error: ticketError } = await supabase
      .from('tickets')
      .select('*, projects(*)')
      .eq('id', ticketId)
      .single()

    if (ticketError || !ticket) {
      return { success: false, error: 'Ticket not found' }
    }

    const project = (ticket as any).projects
    if (!project || project.user_id !== user.id) {
      return { success: false, error: 'Not authorized' }
    }

    // Clear agent status
    const { error: updateError } = await supabase
      .from('tickets')
      .update({
        agent_status: null,
      })
      .eq('id', ticketId)

    if (updateError) {
      return { success: false, error: 'Failed to clear agent status' }
    }

    return { success: true }
  } catch (error) {
    console.error('Error clearing agent status:', error)
    return { success: false, error: 'Failed to clear agent status' }
  }
}
