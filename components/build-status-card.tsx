'use client'

interface BuildInfo {
  buildId: string
  ticketId?: string
  ticketTitle: string
  branchName: string
  status: 'IN_PROGRESS' | 'SUCCEEDED' | 'FAILED' | 'STOPPED'
  startTime?: Date
  duration?: number
}

interface BuildStatusCardProps {
  builds: BuildInfo[]
}

export default function BuildStatusCard({ builds }: BuildStatusCardProps) {
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'IN_PROGRESS':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 text-xs font-medium rounded">
            <svg className="animate-spin w-3 h-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Building
          </span>
        )
      case 'SUCCEEDED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            Success
          </span>
        )
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 text-xs font-medium rounded">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            Failed
          </span>
        )
      case 'STOPPED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-600 text-xs font-medium rounded">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 001 1h4a1 1 0 001-1V8a1 1 0 00-1-1H8z" clipRule="evenodd" />
            </svg>
            Stopped
          </span>
        )
      default:
        return null
    }
  }

  const formatDuration = (seconds?: number) => {
    if (!seconds) return null
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes}m ${secs}s`
  }

  const formatTime = (date?: Date) => {
    if (!date) return null
    const now = new Date()
    const diff = Math.floor((now.getTime() - date.getTime()) / 1000)

    if (diff < 60) return `${diff}s ago`
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
    return `${Math.floor(diff / 86400)}d ago`
  }

  if (builds.length === 0) {
    return null
  }

  const activeBuilds = builds.filter(b => b.status === 'IN_PROGRESS')
  const recentBuilds = builds.filter(b => b.status !== 'IN_PROGRESS').slice(0, 3)

  return (
    <div className="space-y-4">
      {/* Active builds */}
      {activeBuilds.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border">
          <div className="px-4 py-3 border-b bg-gray-50">
            <h3 className="text-sm font-semibold text-gray-700">
              Active Builds ({activeBuilds.length})
            </h3>
          </div>
          <div className="divide-y">
            {activeBuilds.map((build) => (
              <div key={build.buildId} className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-medium text-gray-900 text-sm truncate">
                        {build.ticketTitle}
                      </h4>
                      {getStatusBadge(build.status)}
                    </div>
                    <p className="text-xs text-gray-500 mb-1">
                      Branch: <span className="font-mono">{build.branchName}</span>
                    </p>
                    {build.startTime && (
                      <p className="text-xs text-gray-400">
                        Started {formatTime(build.startTime)}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent builds */}
      {recentBuilds.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border">
          <div className="px-4 py-3 border-b bg-gray-50">
            <h3 className="text-sm font-semibold text-gray-700">Recent Builds</h3>
          </div>
          <div className="divide-y">
            {recentBuilds.map((build) => (
              <div key={build.buildId} className="p-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-medium text-gray-900 text-sm truncate">
                        {build.ticketTitle}
                      </h4>
                      {getStatusBadge(build.status)}
                    </div>
                    <p className="text-xs text-gray-500 mb-1">
                      Branch: <span className="font-mono">{build.branchName}</span>
                    </p>
                    <div className="flex items-center gap-3 text-xs text-gray-400">
                      {build.duration && <span>{formatDuration(build.duration)}</span>}
                      {build.startTime && <span>{formatTime(build.startTime)}</span>}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
