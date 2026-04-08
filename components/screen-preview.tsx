'use client'

import { useState } from 'react'
import { GeneratedScreen } from '@/lib/types/database'

interface ScreenPreviewProps {
  projectSlug: string
  designSystemId: string
  existingScreens: GeneratedScreen[]
}

const SCREEN_TYPES = [
  { value: 'dashboard', label: 'Dashboard', description: 'Data-rich dashboard with charts and metrics', icon: '📊' },
  { value: 'landing', label: 'Landing Page', description: 'Hero section with features and CTA', icon: '🚀' },
  { value: 'form', label: 'Form', description: 'Form with various input fields', icon: '📝' },
  { value: 'profile', label: 'Profile', description: 'User profile with avatar and details', icon: '👤' },
  { value: 'settings', label: 'Settings', description: 'Settings page with configuration options', icon: '⚙️' },
  { value: 'list', label: 'List View', description: 'List/table with filtering', icon: '📋' },
  { value: 'detail', label: 'Detail Page', description: 'Detailed view of an item', icon: '🔍' },
  { value: 'onboarding', label: 'Onboarding', description: 'Step-by-step onboarding flow', icon: '👋' },
]

export default function ScreenPreview({
  projectSlug,
  designSystemId,
  existingScreens: initialScreens,
}: ScreenPreviewProps) {
  const [screens, setScreens] = useState<GeneratedScreen[]>(initialScreens)
  const [selectedScreenId, setSelectedScreenId] = useState<string | null>(
    initialScreens.length > 0 ? initialScreens[0].id : null
  )
  const [isGenerating, setIsGenerating] = useState(false)
  const [showGenerateModal, setShowGenerateModal] = useState(false)
  const [selectedType, setSelectedType] = useState<string>('dashboard')
  const [description, setDescription] = useState('')

  const selectedScreen = screens.find(s => s.id === selectedScreenId)

  const handleGenerate = async () => {
    setIsGenerating(true)

    try {
      const response = await fetch(`/api/projects/${projectSlug}/screens/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          screenType: selectedType,
          description: description.trim() || undefined,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to generate screen')
      }

      const { screen } = await response.json()
      setScreens([...screens, screen])
      setSelectedScreenId(screen.id)
      setShowGenerateModal(false)
      setDescription('')
    } catch (error) {
      console.error('Error generating screen:', error)
      alert('Failed to generate screen. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleDelete = async (screenId: string) => {
    if (!confirm('Are you sure you want to delete this screen?')) return

    try {
      const response = await fetch(`/api/projects/${projectSlug}/screens/${screenId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Failed to delete screen')
      }

      const updatedScreens = screens.filter(s => s.id !== screenId)
      setScreens(updatedScreens)
      if (selectedScreenId === screenId) {
        setSelectedScreenId(updatedScreens.length > 0 ? updatedScreens[0].id : null)
      }
    } catch (error) {
      console.error('Error deleting screen:', error)
      alert('Failed to delete screen. Please try again.')
    }
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 bg-white">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Preview Screens</h2>
            <p className="text-sm text-gray-600 mt-0.5">
              AI-generated example screens showcasing your design system
            </p>
          </div>
          <button
            onClick={() => setShowGenerateModal(true)}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Generate Screen
          </button>
        </div>
      </div>

      {/* Screen selector */}
      {screens.length > 0 && (
        <div className="px-6 py-3 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2 overflow-x-auto">
            {screens.map((screen) => {
              const screenTypeInfo = SCREEN_TYPES.find(t => t.value === screen.screen_type)
              return (
                <button
                  key={screen.id}
                  onClick={() => setSelectedScreenId(screen.id)}
                  className={`
                    flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors
                    ${selectedScreenId === screen.id
                      ? 'bg-blue-100 text-blue-700 border-2 border-blue-500'
                      : 'bg-white text-gray-700 border-2 border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  <span>{screenTypeInfo?.icon || '📄'}</span>
                  <span>{screenTypeInfo?.label || screen.screen_type}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDelete(screen.id)
                    }}
                    className="ml-1 p-0.5 text-gray-400 hover:text-red-600 rounded"
                  >
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Preview area */}
      <div className="flex-1 overflow-hidden bg-gray-100">
        {selectedScreen ? (
          <div className="h-full flex flex-col">
            {/* Screen info */}
            <div className="px-6 py-3 bg-white border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-medium text-gray-900">
                    {SCREEN_TYPES.find(t => t.value === selectedScreen.screen_type)?.label || selectedScreen.screen_type}
                  </h3>
                  {selectedScreen.description && (
                    <p className="text-xs text-gray-600 mt-0.5">{selectedScreen.description}</p>
                  )}
                </div>
                <div className="text-xs text-gray-500">
                  {new Date(selectedScreen.created_at).toLocaleDateString()}
                </div>
              </div>
            </div>

            {/* iframe preview */}
            <div className="flex-1 p-6 overflow-auto">
              <div className="bg-white rounded-lg shadow-xl border border-gray-300 overflow-hidden">
                <iframe
                  srcDoc={selectedScreen.html}
                  className="w-full h-[800px] border-0"
                  sandbox="allow-scripts"
                  title={`Preview: ${selectedScreen.screen_type}`}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="h-full flex items-center justify-center">
            <div className="text-center max-w-md">
              <div className="text-6xl mb-4">🎨</div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                No Preview Screens Yet
              </h3>
              <p className="text-sm text-gray-600 mb-6">
                Generate example screens to showcase your design system in action. These screens demonstrate how your tokens and components work together.
              </p>
              <button
                onClick={() => setShowGenerateModal(true)}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md"
              >
                Generate Your First Screen
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Generate modal */}
      {showGenerateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">Generate Example Screen</h3>
              <p className="text-sm text-gray-600 mt-1">
                Choose a screen type to showcase your design system
              </p>
            </div>

            <div className="px-6 py-4">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Screen Type
              </label>
              <div className="grid grid-cols-2 gap-3 mb-6">
                {SCREEN_TYPES.map((type) => (
                  <button
                    key={type.value}
                    onClick={() => setSelectedType(type.value)}
                    className={`
                      p-4 text-left rounded-lg border-2 transition-all
                      ${selectedType === type.value
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                      }
                    `}
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-2xl">{type.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-gray-900">{type.label}</div>
                        <div className="text-xs text-gray-600 mt-0.5">{type.description}</div>
                      </div>
                      {selectedType === type.value && (
                        <svg className="w-5 h-5 text-blue-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                      )}
                    </div>
                  </button>
                ))}
              </div>

              <label className="block text-sm font-medium text-gray-700 mb-2">
                Additional Requirements (Optional)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Include a chart showing monthly revenue, use the primary color for CTAs..."
                className="w-full h-24 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
              <p className="text-xs text-gray-500 mt-2">
                Provide specific requirements to customize the generated screen
              </p>
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowGenerateModal(false)
                  setDescription('')
                }}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                disabled={isGenerating}
              >
                Cancel
              </button>
              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className={`
                  px-4 py-2 text-sm font-medium text-white rounded-md
                  ${isGenerating
                    ? 'bg-gray-300 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700'
                  }
                `}
              >
                {isGenerating ? 'Generating...' : 'Generate Screen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
