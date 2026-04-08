'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

interface ActivityEvent {
  id: string
  type: 'agent' | 'build' | 'ticket'
  title: string
  description: string
  timestamp: Date
  status?: 'pending' | 'in_progress' | 'success' | 'failed'
  icon: React.ReactNode
}

interface ActivitySidebarProps {
  projectId: string
}

export default function ActivitySidebar({ projectId }: ActivitySidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [activities, setActivities] = useState<ActivityEvent[]>([])

  // Load collapse state from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('activitySidebarCollapsed')
    if (saved !== null) {
      setIsCollapsed(saved === 'true')
    }
  }, [])

  const toggleCollapse = () => {
    const newState = !isCollapsed
    setIsCollapsed(newState)
    localStorage.setItem('activitySidebarCollapsed', String(newState))
  }

  // Subscribe to real-time updates
  useEffect(() => {
    const supabase = createClient()

    // Subscribe to ticket changes
    const ticketChannel = supabase
      .channel('ticket-activity')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tickets',
          filter: `project_id=eq.${projectId}`
        },
        (payload) => {
          const ticket = payload.new as any
          const eventType = payload.eventType

          let title = ''
          let description = ''
          let status: ActivityEvent['status'] = 'in_progress'

          if (eventType === 'INSERT') {
            title = 'New ticket created'
            description = ticket.title
            status = 'success'
          } else if (eventType === 'UPDATE') {
            if (ticket.agent_status === 'pending') {
              title = 'Agent queued'
              description = ticket.title
              status = 'pending'
            } else if (ticket.agent_status === 'generating') {
              title = 'Agent generating code'
              description = ticket.title
              status = 'in_progress'
            } else if (ticket.agent_status === 'creating_pr') {
              title = 'Creating pull request'
              description = ticket.title
              status = 'in_progress'
            } else if (ticket.agent_status === 'completed') {
              title = 'Agent completed'
              description = ticket.title
              status = 'success'
            } else if (ticket.agent_status === 'failed') {
              title = 'Agent failed'
              description = ticket.title
              status = 'failed'
            } else if (ticket.status !== payload.old?.status) {
              title = 'Ticket status changed'
              description = `${ticket.title} → ${ticket.status}`
              status = 'success'
            }
          }

          if (title) {
            const newActivity: ActivityEvent = {
              id: `ticket-${ticket.id}-${Date.now()}`,
              type: 'ticket',
              title,
              description,
              timestamp: new Date(),
              status,
              icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              )
            }
            setActivities((prev) => [newActivity, ...prev].slice(0, 50))
          }
        }
      )
      .subscribe()

    // Subscribe to build changes
    const buildChannel = supabase
      .channel('build-activity')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'builds',
          filter: `project_id=eq.${projectId}`
        },
        (payload) => {
          const build = payload.new as any
          const eventType = payload.eventType

          let title = ''
          let description = ''
          let status: ActivityEvent['status'] = 'in_progress'

          if (eventType === 'INSERT') {
            title = 'Build started'
            description = build.branch_name || 'main'
            status = 'in_progress'
          } else if (eventType === 'UPDATE') {
            if (build.status === 'SUCCEEDED') {
              title = 'Build succeeded'
              description = build.branch_name || 'main'
              status = 'success'
            } else if (build.status === 'FAILED') {
              title = 'Build failed'
              description = build.branch_name || 'main'
              status = 'failed'
            } else if (build.status === 'IN_PROGRESS') {
              title = 'Build in progress'
              description = build.branch_name || 'main'
              status = 'in_progress'
            }
          }

          if (title) {
            const newActivity: ActivityEvent = {
              id: `build-${build.id}-${Date.now()}`,
              type: 'build',
              title,
              description,
              timestamp: new Date(),
              status,
              icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              )
            }
            setActivities((prev) => [newActivity, ...prev].slice(0, 50))
          }
        }
      )
      .subscribe()

    // Load initial activity
    const loadInitialActivity = async () => {
      // Get recent tickets
      const { data: tickets } = await supabase
        .from('tickets')
        .select('*')
        .eq('project_id', projectId)
        .order('updated_at', { ascending: false })
        .limit(10)

      // Get recent builds
      const { data: builds } = await supabase
        .from('builds')
        .select('*')
        .eq('project_id', projectId)
        .order('updated_at', { ascending: false })
        .limit(10)

      const initialActivities: ActivityEvent[] = []

      // Add ticket activities
      tickets?.forEach((ticket) => {
        if (ticket.agent_status && ['pending', 'generating', 'creating_pr'].includes(ticket.agent_status)) {
          const statusMap: Record<string, string> = {
            pending: 'Agent queued',
            generating: 'Agent generating code',
            creating_pr: 'Creating pull request'
          }
          initialActivities.push({
            id: `ticket-${ticket.id}-initial`,
            type: 'agent',
            title: statusMap[ticket.agent_status],
            description: ticket.title,
            timestamp: new Date(ticket.updated_at),
            status: 'in_progress',
            icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            )
          })
        }
      })

      // Add build activities
      builds?.forEach((build) => {
        const statusMap: Record<string, { title: string; status: ActivityEvent['status'] }> = {
          IN_PROGRESS: { title: 'Build in progress', status: 'in_progress' },
          SUCCEEDED: { title: 'Build succeeded', status: 'success' },
          FAILED: { title: 'Build failed', status: 'failed' }
        }
        const mapped = statusMap[build.status]
        if (mapped) {
          initialActivities.push({
            id: `build-${build.id}-initial`,
            type: 'build',
            title: mapped.title,
            description: build.branch_name || 'main',
            timestamp: new Date(build.updated_at),
            status: mapped.status,
            icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            )
          })
        }
      })

      // Sort by timestamp
      initialActivities.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      setActivities(initialActivities.slice(0, 50))
    }

    loadInitialActivity()

    return () => {
      supabase.removeChannel(ticketChannel)
      supabase.removeChannel(buildChannel)
    }
  }, [projectId])

  const getStatusColor = (status?: ActivityEvent['status']) => {
    switch (status) {
      case 'success':
        return 'text-green-600 bg-green-50'
      case 'failed':
        return 'text-red-600 bg-red-50'
      case 'in_progress':
        return 'text-blue-600 bg-blue-50'
      case 'pending':
        return 'text-yellow-600 bg-yellow-50'
      default:
        return 'text-gray-600 bg-gray-50'
    }
  }

  const formatTimestamp = (timestamp: Date) => {
    const now = new Date()
    const diff = now.getTime() - timestamp.getTime()
    const minutes = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days = Math.floor(diff / 86400000)

    if (minutes < 1) return 'Just now'
    if (minutes < 60) return `${minutes}m ago`
    if (hours < 24) return `${hours}h ago`
    return `${days}d ago`
  }

  return (
    <div
      className={`fixed right-0 top-0 h-full bg-white border-l border-gray-200 transition-all duration-300 ${
        isCollapsed ? 'w-0' : 'w-80'
      } overflow-hidden`}
    >
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-900">Activity</h2>
          <button
            onClick={toggleCollapse}
            className="p-1 hover:bg-gray-100 rounded transition-colors"
            title="Collapse sidebar"
          >
            <svg className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* Activity Feed */}
        <div className="flex-1 overflow-y-auto">
          {activities.length === 0 ? (
            <div className="flex items-center justify-center h-full text-gray-500 text-sm">
              No recent activity
            </div>
          ) : (
            <div className="p-3 space-y-2">
              {activities.map((activity) => (
                <div
                  key={activity.id}
                  className="p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-start gap-2">
                    <div className={`p-1.5 rounded ${getStatusColor(activity.status)}`}>
                      {activity.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-900">{activity.title}</p>
                      <p className="text-xs text-gray-600 truncate mt-0.5">{activity.description}</p>
                      <p className="text-xs text-gray-400 mt-1">{formatTimestamp(activity.timestamp)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Collapsed state button */}
      {isCollapsed && (
        <button
          onClick={toggleCollapse}
          className="fixed right-4 top-4 p-2 bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-all z-50"
          title="Show activity"
        >
          <svg className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
        </button>
      )}
    </div>
  )
}
