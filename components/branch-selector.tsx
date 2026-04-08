'use client'

import { useState, useRef, useEffect } from 'react'

export interface BranchDeployment {
  slug: string
  name: string
  previewUrl: string
  status: 'building' | 'running' | 'failed' | 'stopped'
  isMain?: boolean
  ticketId?: string
  ticketTitle?: string
}

interface BranchSelectorProps {
  currentBranch: string
  deployments: BranchDeployment[]
  onSelectBranch: (deployment: BranchDeployment) => void
}

export default function BranchSelector({
  currentBranch,
  deployments,
  onSelectBranch
}: BranchSelectorProps) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const currentDeployment = deployments.find(d => d.slug === currentBranch) || deployments.find(d => d.isMain)

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running':
        return 'text-green-600'
      case 'building':
        return 'text-blue-600'
      case 'failed':
        return 'text-red-600'
      case 'stopped':
        return 'text-gray-400'
      default:
        return 'text-gray-600'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'running':
        return '●'
      case 'building':
        return '🔨'
      case 'failed':
        return '❌'
      case 'stopped':
        return '○'
      default:
        return '○'
    }
  }

  const mainDeployment = deployments.find(d => d.isMain)
  const branchDeployments = deployments.filter(d => !d.isMain)

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium text-gray-700"
      >
        <span className={getStatusColor(currentDeployment?.status || 'stopped')}>
          {getStatusIcon(currentDeployment?.status || 'stopped')}
        </span>
        <span>{currentDeployment?.name || 'Select branch'}</span>
        <svg
          className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-10 max-h-96 overflow-y-auto">
          {/* Main deployment */}
          {mainDeployment && (
            <>
              <button
                onClick={() => {
                  onSelectBranch(mainDeployment)
                  setIsOpen(false)
                }}
                className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors border-b ${
                  currentBranch === mainDeployment.slug ? 'bg-blue-50' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={getStatusColor(mainDeployment.status)}>
                      {getStatusIcon(mainDeployment.status)}
                    </span>
                    <span className="font-medium text-gray-900">{mainDeployment.name}</span>
                    <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded">
                      production
                    </span>
                  </div>
                  {currentBranch === mainDeployment.slug && (
                    <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  )}
                </div>
              </button>
            </>
          )}

          {/* Branch deployments */}
          {branchDeployments.length > 0 && (
            <>
              <div className="px-4 py-2 bg-gray-50 border-b">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  Branch Previews ({branchDeployments.length})
                </span>
              </div>
              {branchDeployments.map((deployment) => (
                <button
                  key={deployment.slug}
                  onClick={() => {
                    onSelectBranch(deployment)
                    setIsOpen(false)
                  }}
                  className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors border-b last:border-b-0 ${
                    currentBranch === deployment.slug ? 'bg-blue-50' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className={getStatusColor(deployment.status)}>
                        {getStatusIcon(deployment.status)}
                      </span>
                      <span className="font-medium text-gray-900 text-sm">{deployment.name}</span>
                    </div>
                    {currentBranch === deployment.slug && (
                      <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  {deployment.ticketTitle && (
                    <div className="text-xs text-gray-500 ml-6 truncate">
                      {deployment.ticketTitle}
                    </div>
                  )}
                </button>
              ))}
            </>
          )}

          {deployments.length === 0 && (
            <div className="px-4 py-6 text-center text-gray-500 text-sm">
              No deployments available
            </div>
          )}
        </div>
      )}
    </div>
  )
}
