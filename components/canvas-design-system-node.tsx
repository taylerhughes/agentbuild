'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

interface DesignSystemNodeProps {
  designSystemId: string
  projectSlug: string
  x: number
  y: number
  isLoading?: boolean
}

interface DesignSystemData {
  id: string
  name: string
  description: string
  componentsCount: number
  tokensCount: number
}

export default function CanvasDesignSystemNode({
  designSystemId,
  projectSlug,
  x,
  y,
  isLoading = false,
}: DesignSystemNodeProps) {
  const router = useRouter()
  const [isHovered, setIsHovered] = useState(false)
  const [data, setData] = useState<DesignSystemData | null>(null)

  useEffect(() => {
    const fetchDesignSystemData = async () => {
      try {
        const response = await fetch(`/api/projects/${projectSlug}/design-system/${designSystemId}`)
        if (response.ok) {
          const systemData = await response.json()
          setData(systemData)
        }
      } catch (error) {
        console.error('Error fetching design system data:', error)
      }
    }

    if (designSystemId && !isLoading) {
      fetchDesignSystemData()
    }
  }, [designSystemId, isLoading, projectSlug])

  const handleViewDesignSystem = () => {
    router.push(`/projects/${projectSlug}/ui/storybook`)
  }

  return (
    <div
      className="absolute transition-shadow duration-200"
      style={{
        left: `${x}px`,
        top: `${y}px`,
        width: '960px',
        zIndex: isHovered ? 20 : 10,
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className={`rounded-2xl overflow-hidden bg-white border border-[#e4e4e4] ${isHovered ? 'shadow-xl' : 'shadow-md'} transition-all duration-200`}>
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#e4e4e4] bg-gradient-to-r from-purple-50 to-blue-50">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium text-black">Design System</h3>
              {data && (
                <p className="text-xs text-gray-600 mt-0.5">{data.name}</p>
              )}
            </div>
            <div className="flex items-center gap-2 bg-green-50 px-3 py-1 rounded-full">
              <svg className="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="text-green-700 text-xs font-medium">Generated</span>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="bg-white p-8" style={{ height: '608px' }}>
          {isLoading && (
            <div className="w-full h-full flex items-center justify-center">
              <div className="flex flex-col items-center gap-4 text-gray-600">
                <svg className="animate-spin h-12 w-12" fill="none" viewBox="0 0 24 24">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                <span className="text-lg">Extracting design system...</span>
              </div>
            </div>
          )}

          {!isLoading && data && (
            <div className="flex flex-col items-center justify-center h-full gap-6">
              <div className="w-24 h-24 bg-gradient-to-br from-purple-500 to-blue-500 rounded-2xl flex items-center justify-center">
                <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                </svg>
              </div>

              <div className="text-center">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">{data.name}</h2>
                <p className="text-gray-600 mb-6">{data.description}</p>

                <div className="flex gap-8 justify-center mb-8">
                  <div className="text-center">
                    <div className="text-3xl font-bold text-purple-600">{data.componentsCount}</div>
                    <div className="text-sm text-gray-600">Components</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-blue-600">{data.tokensCount}</div>
                    <div className="text-sm text-gray-600">Design Tokens</div>
                  </div>
                </div>

                <button
                  onClick={handleViewDesignSystem}
                  className="px-8 py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm font-medium rounded-lg hover:from-purple-700 hover:to-blue-700 transition-all shadow-lg"
                >
                  View Design System
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
