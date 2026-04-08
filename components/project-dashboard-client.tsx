'use client'

import { useState, useEffect } from 'react'
import ProjectPreview from './project-preview'
import BranchSelector, { BranchDeployment } from './branch-selector'
import DeploymentList from './deployment-list'
import BuildStatusCard from './build-status-card'
import { refreshDeploymentStatus } from '@/app/actions/builds'

interface ProjectDashboardClientProps {
  projectSlug: string
  projectStatus: string
  initialDeployments: BranchDeployment[]
  initialBuilds: any[]
}

export default function ProjectDashboardClient({
  projectSlug,
  projectStatus,
  initialDeployments,
  initialBuilds
}: ProjectDashboardClientProps) {
  const [deployments, setDeployments] = useState<BranchDeployment[]>(initialDeployments)
  const [builds, setBuilds] = useState(initialBuilds)
  const [currentBranch, setCurrentBranch] = useState<string>('main')
  const [isRefreshing, setIsRefreshing] = useState(false)

  const currentDeployment = deployments.find(d => d.slug === currentBranch) || deployments.find(d => d.isMain)

  // Poll for updates every 10 seconds if there are active builds
  useEffect(() => {
    const hasActiveBuilds = builds.some((b: any) => b.status === 'IN_PROGRESS')

    if (!hasActiveBuilds) return

    const interval = setInterval(async () => {
      try {
        const data = await refreshDeploymentStatus(projectSlug)
        setDeployments(data.deployments)
        setBuilds(data.builds)
      } catch (error) {
        console.error('Error refreshing deployment status:', error)
      }
    }, 10000) // 10 seconds

    return () => clearInterval(interval)
  }, [projectSlug, builds])

  const handleSelectBranch = (deployment: BranchDeployment) => {
    setCurrentBranch(deployment.slug)
  }

  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      const data = await refreshDeploymentStatus(projectSlug)
      setDeployments(data.deployments)
      setBuilds(data.builds)
    } catch (error) {
      console.error('Error refreshing:', error)
    } finally {
      setIsRefreshing(false)
    }
  }

  // Show provisioning status
  if (projectStatus === 'provisioning') {
    return (
      <div className="bg-white rounded-lg shadow-sm border p-12">
        <div className="text-center">
          <svg className="animate-spin h-16 w-16 text-blue-500 mx-auto mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Setting Up Infrastructure</h3>
          <p className="text-sm text-gray-600 mb-4 max-w-md mx-auto">
            We're provisioning AWS infrastructure for your project. This takes about 10-15 minutes.
          </p>
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm">
            <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>Creating ECR, ECS, ALB, and CodeBuild resources...</span>
          </div>
          <p className="text-xs text-gray-500 mt-4">
            Feel free to continue working - we'll notify you when it's ready!
          </p>
        </div>
      </div>
    )
  }

  if (projectStatus === 'provisioning_failed') {
    return (
      <div className="bg-white rounded-lg shadow-sm border p-12">
        <div className="text-center">
          <svg className="w-16 h-16 mx-auto mb-4 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Provisioning Failed</h3>
          <p className="text-sm text-gray-600 mb-6 max-w-md mx-auto">
            There was an error setting up AWS infrastructure. Please check your AWS credentials and try again.
          </p>
          <button
            onClick={handleRefresh}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Retry Provisioning
          </button>
        </div>
      </div>
    )
  }

  if (deployments.length === 0 && projectStatus !== 'active') {
    return (
      <div className="bg-white rounded-lg shadow-sm border p-12">
        <div className="text-center">
          <svg className="w-16 h-16 mx-auto mb-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Deployments Yet</h3>
          <p className="text-sm text-gray-600 mb-6 max-w-md mx-auto">
            Infrastructure setup is in progress. Once complete, deployments will appear here automatically.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main preview area - takes 2 columns on large screens */}
      <div className="lg:col-span-2 space-y-4">
        {/* Branch selector and controls */}
        <div className="flex items-center justify-between">
          <BranchSelector
            currentBranch={currentBranch}
            deployments={deployments}
            onSelectBranch={handleSelectBranch}
          />
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
          >
            {isRefreshing ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Refreshing...
              </span>
            ) : (
              'Refresh'
            )}
          </button>
        </div>

        {/* Preview iframe */}
        {currentDeployment ? (
          <div className="h-[600px]">
            <ProjectPreview
              previewUrl={currentDeployment.previewUrl}
              branchName={currentDeployment.name}
              onRefresh={handleRefresh}
            />
          </div>
        ) : (
          <div className="h-[600px] bg-white rounded-lg shadow-md flex items-center justify-center">
            <p className="text-gray-500">No deployment selected</p>
          </div>
        )}
      </div>

      {/* Sidebar - builds and deployments */}
      <div className="space-y-6">
        {/* Build status */}
        <BuildStatusCard builds={builds} />

        {/* Deployments list */}
        <DeploymentList
          deployments={deployments}
          onSelectDeployment={handleSelectBranch}
        />
      </div>
    </div>
  )
}
