'use client'

import { BranchDeployment } from './branch-selector'

interface DeploymentListProps {
  deployments: BranchDeployment[]
  onSelectDeployment: (deployment: BranchDeployment) => void
}

export default function DeploymentList({
  deployments,
  onSelectDeployment
}: DeploymentListProps) {
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'running':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded">
            <span className="w-2 h-2 bg-green-500 rounded-full"></span>
            Running
          </span>
        )
      case 'building':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 text-xs font-medium rounded">
            <svg className="animate-spin w-3 h-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Building
          </span>
        )
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 text-xs font-medium rounded">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            Failed
          </span>
        )
      case 'stopped':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-600 text-xs font-medium rounded">
            <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
            Stopped
          </span>
        )
      default:
        return null
    }
  }

  const mainDeployment = deployments.find(d => d.isMain)
  const branchDeployments = deployments.filter(d => !d.isMain)

  if (deployments.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <div className="text-center text-gray-500">
          <svg className="w-12 h-12 mx-auto mb-3 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
          <p className="text-sm font-medium">No deployments yet</p>
          <p className="text-xs text-gray-400 mt-1">Create a ticket and start the agent to deploy</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Main deployment */}
      {mainDeployment && (
        <div className="bg-white rounded-lg shadow-sm border">
          <div className="px-4 py-3 border-b bg-gray-50">
            <h3 className="text-sm font-semibold text-gray-700">Production Deployment</h3>
          </div>
          <div className="p-4">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  <h4 className="font-medium text-gray-900">{mainDeployment.name}</h4>
                  {getStatusBadge(mainDeployment.status)}
                </div>
                <p className="text-xs text-gray-500 font-mono truncate">
                  {mainDeployment.previewUrl}
                </p>
              </div>
              <button
                onClick={() => onSelectDeployment(mainDeployment)}
                className="ml-4 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              >
                View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Branch deployments */}
      {branchDeployments.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border">
          <div className="px-4 py-3 border-b bg-gray-50">
            <h3 className="text-sm font-semibold text-gray-700">
              Branch Previews ({branchDeployments.length})
            </h3>
          </div>
          <div className="divide-y">
            {branchDeployments.map((deployment) => (
              <div key={deployment.slug} className="p-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-medium text-gray-900 text-sm">{deployment.name}</h4>
                      {getStatusBadge(deployment.status)}
                    </div>
                    {deployment.ticketTitle && (
                      <p className="text-xs text-gray-600 mb-1">{deployment.ticketTitle}</p>
                    )}
                    <p className="text-xs text-gray-400 font-mono truncate">
                      {deployment.previewUrl}
                    </p>
                  </div>
                  <button
                    onClick={() => onSelectDeployment(deployment)}
                    className="ml-4 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded-lg transition-colors flex-shrink-0"
                  >
                    Preview
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
