'use client'

import { useState, useEffect } from 'react'
import { Ticket } from '@/lib/types/database'
import { updateTicketStatus, getTicket } from '@/app/actions/tickets'
import { startAgentOnTicket, retryFailedTicket, clearAgentStatus, getTicketAgentLogs } from '@/app/actions/agent'

interface ProjectBacklogProps {
  tickets: Ticket[]
}

const priorityColors = {
  low: 'bg-gray-100 text-gray-800',
  medium: 'bg-blue-100 text-blue-800',
  high: 'bg-orange-100 text-orange-800',
  critical: 'bg-red-100 text-red-800',
}

const statusLabels = {
  backlog: 'Backlog',
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  in_preview: 'In Preview',
  deployed: 'Deployed',
  done: 'Done',
}

export default function ProjectBacklog({ tickets: initialTickets }: ProjectBacklogProps) {
  const [tickets, setTickets] = useState(initialTickets)
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [startingAgent, setStartingAgent] = useState<string | null>(null)
  const [retryingAgent, setRetryingAgent] = useState<string | null>(null)
  const [clearingStatus, setClearingStatus] = useState<string | null>(null)
  const [agentLogs, setAgentLogs] = useState<any[]>([])
  const [showLogs, setShowLogs] = useState(false)
  const [loadingLogs, setLoadingLogs] = useState(false)

  const handleStatusChange = async (ticketId: string, newStatus: Ticket['status']) => {
    setIsUpdating(true)

    const result = await updateTicketStatus(ticketId, newStatus)

    if (result.success) {
      setTickets(prev =>
        prev.map(ticket =>
          ticket.id === ticketId ? { ...ticket, status: newStatus } : ticket
        )
      )
    }

    setIsUpdating(false)
  }

  const handleStartAgent = async (ticketId: string) => {
    setStartingAgent(ticketId)

    const result = await startAgentOnTicket(ticketId)

    if (result.success) {
      setTickets(prev =>
        prev.map(ticket =>
          ticket.id === ticketId
            ? { ...ticket, status: 'in_progress', agent_status: 'pending' }
            : ticket
        )
      )
    }

    setStartingAgent(null)
  }

  const handleRetryAgent = async (ticketId: string) => {
    setRetryingAgent(ticketId)

    const result = await retryFailedTicket(ticketId)

    if (result.success) {
      setTickets(prev =>
        prev.map(ticket =>
          ticket.id === ticketId
            ? { ...ticket, agent_status: 'pending' }
            : ticket
        )
      )
      setSelectedTicket(prev => prev ? { ...prev, agent_status: 'pending' } : null)
    }

    setRetryingAgent(null)
  }

  const handleClearStatus = async (ticketId: string) => {
    setClearingStatus(ticketId)

    const result = await clearAgentStatus(ticketId)

    if (result.success) {
      setTickets(prev =>
        prev.map(ticket =>
          ticket.id === ticketId
            ? { ...ticket, agent_status: null }
            : ticket
        )
      )
      setSelectedTicket(prev => prev ? { ...prev, agent_status: null } : null)
    }

    setClearingStatus(null)
  }

  const loadAgentLogs = async (ticketId: string) => {
    setLoadingLogs(true)
    const result = await getTicketAgentLogs(ticketId)
    if (result.success) {
      setAgentLogs(result.logs)
    }
    setLoadingLogs(false)
  }

  useEffect(() => {
    if (selectedTicket?.agent_status) {
      loadAgentLogs(selectedTicket.id)
      setShowLogs(false)
    } else {
      setAgentLogs([])
      setShowLogs(false)
    }
  }, [selectedTicket?.id, selectedTicket?.agent_status])

  // Poll for agent status updates when agent is running
  useEffect(() => {
    if (!selectedTicket?.id) return

    const agentIsRunning = selectedTicket.agent_status &&
      ['pending', 'generating', 'creating_pr'].includes(selectedTicket.agent_status)

    if (!agentIsRunning) return

    const pollInterval = setInterval(async () => {
      // Fetch fresh ticket data
      const result = await getTicket(selectedTicket.id)
      if (result.success && result.ticket) {
        // Update the selected ticket
        setSelectedTicket(result.ticket)

        // Update in the tickets list
        setTickets(prev =>
          prev.map(t => t.id === result.ticket!.id ? result.ticket! : t)
        )

        // Reload logs
        await loadAgentLogs(selectedTicket.id)
      }
    }, 3000) // Poll every 3 seconds

    return () => clearInterval(pollInterval)
  }, [selectedTicket?.id, selectedTicket?.agent_status])

  const groupedTickets = {
    backlog: tickets.filter(t => t.status === 'backlog'),
    todo: tickets.filter(t => t.status === 'todo'),
    in_progress: tickets.filter(t => t.status === 'in_progress'),
    in_review: tickets.filter(t => t.status === 'in_review'),
    in_preview: tickets.filter(t => t.status === 'in_preview'),
    deployed: tickets.filter(t => t.status === 'deployed'),
    done: tickets.filter(t => t.status === 'done'),
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Development Backlog</h2>
          <p className="text-gray-600 mt-1">
            {tickets.length} ticket{tickets.length !== 1 ? 's' : ''} total
          </p>
        </div>
        {tickets.some(t => t.ai_generated) && (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M11 3a1 1 0 10-2 0v1a1 1 0 102 0V3zM15.657 5.757a1 1 0 00-1.414-1.414l-.707.707a1 1 0 001.414 1.414l.707-.707zM18 10a1 1 0 01-1 1h-1a1 1 0 110-2h1a1 1 0 011 1zM5.05 6.464A1 1 0 106.464 5.05l-.707-.707a1 1 0 00-1.414 1.414l.707.707zM5 10a1 1 0 01-1 1H3a1 1 0 110-2h1a1 1 0 011 1zM8 16v-1h4v1a2 2 0 11-4 0zM12 14c.015-.34.208-.646.477-.859a4 4 0 10-4.954 0c.27.213.462.519.476.859h4.002z" />
            </svg>
            AI-generated tickets
          </div>
        )}
      </div>

      {/* Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-7 gap-4">
        {Object.entries(groupedTickets).map(([status, statusTickets]) => (
          <div key={status} className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">
                {statusLabels[status as keyof typeof statusLabels]}
              </h3>
              <span className="text-sm text-gray-500">
                {statusTickets.length}
              </span>
            </div>

            <div className="space-y-3">
              {statusTickets.map(ticket => (
                <div
                  key={ticket.id}
                  onClick={() => setSelectedTicket(ticket)}
                  className="bg-white rounded-lg p-3 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h4 className="font-medium text-sm text-gray-900 line-clamp-2">
                      {ticket.title}
                    </h4>
                    <span
                      className={`text-xs px-2 py-1 rounded-full whitespace-nowrap ${
                        priorityColors[ticket.priority]
                      }`}
                    >
                      {ticket.priority}
                    </span>
                  </div>
                  {ticket.description && (
                    <p className="text-xs text-gray-600 line-clamp-2 mb-2">
                      {ticket.description}
                    </p>
                  )}
                  <div className="flex items-center gap-2 text-xs flex-wrap">
                    {ticket.agent_status && (
                      <>
                        {ticket.agent_status === 'pending' && (
                          <span className="text-yellow-600">⏳ Agent pending</span>
                        )}
                        {ticket.agent_status === 'generating' && (
                          <span className="text-blue-600">🤖 Generating code</span>
                        )}
                        {ticket.agent_status === 'creating_pr' && (
                          <span className="text-purple-600">📝 Creating PR</span>
                        )}
                        {ticket.agent_status === 'completed' && (
                          <span className="text-green-600">✓ PR created</span>
                        )}
                        {ticket.agent_status === 'failed' && (
                          <span className="text-red-600">✗ Failed</span>
                        )}
                      </>
                    )}
                    {ticket.is_current_preview && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded font-medium">
                        ⭐ Current Preview
                      </span>
                    )}
                    {ticket.preview_url && !ticket.is_current_preview && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 rounded font-medium">
                        🚀 Has Preview
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {statusTickets.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-4">
                  No tickets
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Ticket Detail Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-2">
                    {selectedTicket.title}
                  </h3>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm px-3 py-1 rounded-full ${
                        priorityColors[selectedTicket.priority]
                      }`}
                    >
                      {selectedTicket.priority} priority
                    </span>
                    {selectedTicket.ai_generated && (
                      <span className="text-xs px-2 py-1 bg-purple-100 text-purple-800 rounded-full">
                        AI Generated
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedTicket(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {selectedTicket.description && (
                <div className="mb-6">
                  <h4 className="font-semibold text-gray-900 mb-2">Description</h4>
                  <div className="prose prose-sm max-w-none">
                    <p className="text-gray-700 whitespace-pre-wrap">
                      {selectedTicket.description}
                    </p>
                  </div>
                </div>
              )}

              <div className="mb-6">
                <h4 className="font-semibold text-gray-900 mb-2">Status</h4>
                <select
                  value={selectedTicket.status}
                  onChange={(e) => handleStatusChange(selectedTicket.id, e.target.value as Ticket['status'])}
                  disabled={isUpdating}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                >
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              {selectedTicket.agent_status && (
                <div className="mb-6">
                  <h4 className="font-semibold text-gray-900 mb-2">Agent Status</h4>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      {selectedTicket.agent_status === 'pending' && (
                        <span className="text-sm text-yellow-600">⏳ Agent is pending</span>
                      )}
                      {selectedTicket.agent_status === 'generating' && (
                        <span className="text-sm text-blue-600">🤖 Generating code...</span>
                      )}
                      {selectedTicket.agent_status === 'creating_pr' && (
                        <span className="text-sm text-purple-600">📝 Creating pull request...</span>
                      )}
                      {selectedTicket.agent_status === 'completed' && (
                        <span className="text-sm text-green-600">✓ Agent completed</span>
                      )}
                      {selectedTicket.agent_status === 'failed' && (
                        <span className="text-sm text-red-600">✗ Agent failed</span>
                      )}
                    </div>

                    {selectedTicket.agent_status === 'failed' && agentLogs.length > 0 && (
                      <div className="bg-red-50 border border-red-200 rounded-md p-3">
                        <p className="text-sm font-medium text-red-900 mb-1">Error Details:</p>
                        <p className="text-xs text-red-700 font-mono">
                          {agentLogs.find(log => log.action === 'failed')?.details?.error || 'Unknown error occurred'}
                        </p>
                        <p className="text-xs text-red-600 mt-2">
                          Failed at: {new Date(agentLogs.find(log => log.action === 'failed')?.created_at).toLocaleString()}
                        </p>
                      </div>
                    )}

                    {agentLogs.length > 0 && (
                      <button
                        onClick={() => setShowLogs(!showLogs)}
                        className="text-sm text-blue-600 hover:text-blue-800 underline"
                      >
                        {showLogs ? 'Hide' : 'Show'} Agent Logs ({agentLogs.length})
                      </button>
                    )}

                    {showLogs && (
                      <div className="bg-gray-50 border border-gray-200 rounded-md p-3 max-h-60 overflow-y-auto">
                        <div className="space-y-2">
                          {agentLogs.map((log, idx) => (
                            <div key={idx} className="text-xs border-b border-gray-200 pb-2 last:border-b-0">
                              <div className="flex items-center justify-between mb-1">
                                <span className={`font-semibold ${
                                  log.action === 'failed' ? 'text-red-600' :
                                  log.action === 'completed' || log.action === 'pr_created' ? 'text-green-600' :
                                  'text-blue-600'
                                }`}>
                                  {log.action}
                                </span>
                                <span className="text-gray-500">
                                  {new Date(log.created_at).toLocaleTimeString()}
                                </span>
                              </div>
                              {log.details && (
                                <pre className="text-xs text-gray-700 bg-white p-2 rounded overflow-x-auto">
                                  {JSON.stringify(log.details, null, 2)}
                                </pre>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {selectedTicket.preview_url && (
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-gray-900">Preview Deployment</h4>
                    {selectedTicket.is_current_preview && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-medium">
                        ⭐ Current Preview
                      </span>
                    )}
                  </div>
                  <a
                    href={selectedTicket.preview_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                    View Live Preview
                  </a>
                  <p className="text-xs text-gray-500 mt-2 font-mono">{selectedTicket.preview_url}</p>
                  {selectedTicket.preview_deployed_at && (
                    <p className="text-xs text-gray-500 mt-1">
                      Preview deployed: {new Date(selectedTicket.preview_deployed_at).toLocaleString()}
                    </p>
                  )}
                </div>
              )}

              {selectedTicket.deployed_at && (
                <div className="mb-6">
                  <h4 className="font-semibold text-gray-900 mb-2">Production Deployment</h4>
                  <div className="bg-green-50 border border-green-200 rounded-md p-3">
                    <p className="text-sm text-green-900 font-medium">
                      ✓ Deployed to production
                    </p>
                    <p className="text-xs text-green-700 mt-1">
                      Deployed at: {new Date(selectedTicket.deployed_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              )}

              {selectedTicket.github_pr_url && (
                <div className="mb-6">
                  <h4 className="font-semibold text-gray-900 mb-2">Pull Request</h4>
                  <a
                    href={selectedTicket.github_pr_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:text-blue-800 underline flex items-center gap-1"
                  >
                    View PR on GitHub
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                </div>
              )}

              <div className="flex justify-between items-center">
                <div className="flex gap-2">
                  {(selectedTicket.status === 'backlog' || selectedTicket.status === 'todo') && !selectedTicket.agent_status && (
                    <button
                      onClick={() => handleStartAgent(selectedTicket.id)}
                      disabled={startingAgent === selectedTicket.id}
                      className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {startingAgent === selectedTicket.id ? (
                        <>
                          <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Starting Agent...
                        </>
                      ) : (
                        <>
                          🤖 Start Agent
                        </>
                      )}
                    </button>
                  )}

                  {selectedTicket.agent_status === 'failed' && (
                    <>
                      <button
                        onClick={() => handleRetryAgent(selectedTicket.id)}
                        disabled={retryingAgent === selectedTicket.id}
                        className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        {retryingAgent === selectedTicket.id ? (
                          <>
                            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Retrying...
                          </>
                        ) : (
                          <>
                            🔄 Retry Agent
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => handleClearStatus(selectedTicket.id)}
                        disabled={clearingStatus === selectedTicket.id}
                        className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        {clearingStatus === selectedTicket.id ? (
                          <>
                            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Clearing...
                          </>
                        ) : (
                          <>
                            ✕ Clear Status
                          </>
                        )}
                      </button>
                    </>
                  )}
                </div>
                <button
                  onClick={() => setSelectedTicket(null)}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
