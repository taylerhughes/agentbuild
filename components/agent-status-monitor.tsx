'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function AgentStatusMonitor() {
  const [agentRunning, setAgentRunning] = useState(false)
  const [agentStatus, setAgentStatus] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()

    // Subscribe to ticket changes
    const channel = supabase
      .channel('agent-status')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tickets',
          filter: 'agent_status=neq.null'
        },
        (payload) => {
          const ticket = payload.new as any
          if (ticket?.agent_status && ['pending', 'generating', 'creating_pr'].includes(ticket.agent_status)) {
            setAgentRunning(true)
            setAgentStatus(ticket.agent_status)
          } else {
            setAgentRunning(false)
            setAgentStatus(null)
          }
        }
      )
      .subscribe()

    // Check for any running agents on mount
    const checkRunningAgents = async () => {
      const { data } = await supabase
        .from('tickets')
        .select('agent_status')
        .in('agent_status', ['pending', 'generating', 'creating_pr'])
        .limit(1)
        .single()

      if (data) {
        setAgentRunning(true)
        setAgentStatus(data.agent_status)
      }
    }

    checkRunningAgents()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  useEffect(() => {
    if (agentRunning && agentStatus) {
      // Update document title
      const statusText = {
        pending: '⏳ Agent Queued',
        generating: '🤖 Generating Code',
        creating_pr: '📝 Creating PR'
      }[agentStatus] || '🤖 Agent Working'

      document.title = `${statusText} - Forge`

      // Create and update favicon with animation
      const canvas = document.createElement('canvas')
      canvas.width = 32
      canvas.height = 32
      const ctx = canvas.getContext('2d')

      if (ctx) {
        // Draw spinning circle animation
        const drawFavicon = (rotation: number) => {
          ctx.clearRect(0, 0, 32, 32)

          // Background circle
          ctx.fillStyle = '#3B82F6'
          ctx.beginPath()
          ctx.arc(16, 16, 14, 0, Math.PI * 2)
          ctx.fill()

          // Spinning arc
          ctx.strokeStyle = '#FFFFFF'
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.arc(16, 16, 10, rotation, rotation + Math.PI * 1.5)
          ctx.stroke()

          // Update favicon
          const link = document.querySelector("link[rel*='icon']") as HTMLLinkElement || document.createElement('link')
          link.type = 'image/x-icon'
          link.rel = 'shortcut icon'
          link.href = canvas.toDataURL()
          document.getElementsByTagName('head')[0].appendChild(link)
        }

        let rotation = 0
        const interval = setInterval(() => {
          drawFavicon(rotation)
          rotation += 0.2
        }, 100)

        return () => clearInterval(interval)
      }
    } else {
      // Reset to default
      document.title = 'Forge'

      // Reset favicon to default
      const link = document.querySelector("link[rel*='icon']") as HTMLLinkElement
      if (link) {
        link.href = '/favicon.ico'
      }
    }
  }, [agentRunning, agentStatus])

  return null
}
