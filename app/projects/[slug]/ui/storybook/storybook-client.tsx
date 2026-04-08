'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  DesignSystem,
  DesignToken,
  DesignSystemComponent,
  ComponentPreview as ComponentPreviewType,
  GeneratedScreen,
} from '@/lib/types/database'
import DesignTokenPanel from '@/components/design-token-panel'
import ComponentPreview from '@/components/component-preview'
import StorybookSidebar from '@/components/storybook-sidebar'
import DesignTokenEditor from '@/components/design-token-editor'
import ScreenPreview from '@/components/screen-preview'

interface StorybookClientProps {
  projectSlug: string
  projectName: string
  designSystem: DesignSystem | null
  tokens: DesignToken[]
  components: DesignSystemComponent[]
  previews: ComponentPreviewType[]
  screens: GeneratedScreen[]
}

export default function StorybookClient({
  projectSlug,
  projectName,
  designSystem,
  tokens: initialTokens,
  components,
  previews,
  screens: initialScreens,
}: StorybookClientProps) {
  const router = useRouter()
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(
    components.length > 0 ? components[0].id : null
  )
  const [showGenerateModal, setShowGenerateModal] = useState(false)
  const [componentDescription, setComponentDescription] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [view, setView] = useState<'components' | 'tokens' | 'preview'>('components')
  const [showTokenEditor, setShowTokenEditor] = useState(false)
  const [tokens, setTokens] = useState<DesignToken[]>(initialTokens)

  const selectedComponent = components.find(c => c.id === selectedComponentId)
  const selectedPreviews = previews.filter(p => p.design_system_component_id === selectedComponentId)

  const handleTokenUpdate = async (tokenId: string, newValue: string) => {
    try {
      const response = await fetch(`/api/projects/${projectSlug}/design-tokens/update`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tokenId,
          value: newValue,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to update token')
      }

      const { token } = await response.json()

      // Update local state for real-time preview
      setTokens(prevTokens =>
        prevTokens.map(t => t.id === tokenId ? { ...t, value: newValue } : t)
      )

      // Optionally refresh to update component previews
      router.refresh()
    } catch (error) {
      console.error('Error updating token:', error)
      throw error
    }
  }

  const handleGenerateComponent = async () => {
    if (!componentDescription.trim()) return

    setIsGenerating(true)

    try {
      const response = await fetch(`/api/projects/${projectSlug}/components/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: componentDescription.trim(),
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to generate component')
      }

      // Refresh the page to show new component
      router.refresh()
      setShowGenerateModal(false)
      setComponentDescription('')
    } catch (error) {
      console.error('Error generating component:', error)
      alert('Failed to generate component. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleRegeneratePreviews = async () => {
    if (!confirm('Regenerate missing previews for all components?')) return

    try {
      const response = await fetch(`/api/projects/${projectSlug}/design-system/regenerate-previews`, {
        method: 'POST',
      })

      if (!response.ok) {
        throw new Error('Failed to regenerate previews')
      }

      const result = await response.json()
      alert(result.message || 'Previews regenerated successfully')
      router.refresh()
    } catch (error) {
      console.error('Error regenerating previews:', error)
      alert('Failed to regenerate previews. Please try again.')
    }
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{projectName}</h1>
            <p className="text-xs text-gray-600 mt-0.5">
              {designSystem?.name || 'Design System'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* View toggle */}
            <div className="flex bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setView('components')}
                className={`
                  px-3 py-1.5 text-xs font-medium rounded-md transition-colors
                  ${view === 'components'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                  }
                `}
              >
                Components
              </button>
              <button
                onClick={() => setView('tokens')}
                className={`
                  px-3 py-1.5 text-xs font-medium rounded-md transition-colors
                  ${view === 'tokens'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                  }
                `}
              >
                Design Tokens
              </button>
              <button
                onClick={() => setView('preview')}
                className={`
                  px-3 py-1.5 text-xs font-medium rounded-md transition-colors
                  ${view === 'preview'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                  }
                `}
              >
                Preview
              </button>
            </div>

            <button
              onClick={handleRegeneratePreviews}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Regenerate Previews
            </button>

            <button
              onClick={() => router.push(`/projects/${projectSlug}`)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Back to Project
            </button>
          </div>
        </div>

        {/* Step indicator */}
        <div className="mt-4">
          <div className="flex items-center gap-2 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-green-500 text-white flex items-center justify-center font-medium text-xs">
                ✓
              </div>
              <span className="text-gray-500">Direction</span>
            </div>
            <div className="w-12 h-0.5 bg-green-500" />
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-green-500 text-white flex items-center justify-center font-medium text-xs">
                ✓
              </div>
              <span className="text-gray-500">Generate</span>
            </div>
            <div className="w-12 h-0.5 bg-green-500" />
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-green-500 text-white flex items-center justify-center font-medium text-xs">
                ✓
              </div>
              <span className="text-gray-500">Design System</span>
            </div>
            <div className="w-12 h-0.5 bg-green-500" />
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-blue-500 text-white flex items-center justify-center font-medium text-xs">
                4
              </div>
              <span className="font-medium text-gray-900">Storybook</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {view === 'components' ? (
          <>
            {/* Sidebar */}
            <StorybookSidebar
              components={components}
              selectedComponentId={selectedComponentId}
              onSelectComponent={setSelectedComponentId}
              onGenerateComponent={() => setShowGenerateModal(true)}
            />

            {/* Main area */}
            <div className="flex-1 overflow-y-auto p-8">
              {selectedComponent ? (
                <ComponentPreview
                  component={selectedComponent}
                  previews={selectedPreviews}
                  tokens={tokens}
                  projectSlug={projectSlug}
                />
              ) : (
                <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
                  <div className="max-w-md mx-auto">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      No Components Yet
                    </h3>
                    <p className="text-sm text-gray-600 mb-6">
                      Generate your first component to get started building your design system.
                    </p>
                    <button
                      onClick={() => setShowGenerateModal(true)}
                      className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md"
                    >
                      Generate Component
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : view === 'tokens' ? (
          <div className="flex-1 overflow-y-auto p-8">
            <div className="max-w-4xl mx-auto">
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-bold text-gray-900">Design Tokens</h2>
                  <button
                    onClick={() => setShowTokenEditor(true)}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Edit Tokens
                  </button>
                </div>

                <DesignTokenPanel tokens={tokens} category="colors" title="Colors" />
                <DesignTokenPanel tokens={tokens} category="typography" title="Typography" />
                <DesignTokenPanel tokens={tokens} category="spacing" title="Spacing" />
                <DesignTokenPanel tokens={tokens} category="shadows" title="Shadows" />
                <DesignTokenPanel tokens={tokens} category="borders" title="Borders" />

                {tokens.length === 0 && (
                  <div className="text-center py-12 text-gray-500">
                    <p className="text-sm">No design tokens found</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-hidden">
            <ScreenPreview
              projectSlug={projectSlug}
              designSystemId={designSystem?.id || ''}
              existingScreens={initialScreens}
            />
          </div>
        )}
      </div>

      {/* Generate component modal */}
      {showGenerateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full mx-4">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">Generate Component</h3>
            </div>
            <div className="px-6 py-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Component Description
              </label>
              <textarea
                value={componentDescription}
                onChange={(e) => setComponentDescription(e.target.value)}
                placeholder="e.g., A primary button with hover and disabled states, using the design system colors"
                className="w-full h-32 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                disabled={isGenerating}
              />
              <p className="text-xs text-gray-500 mt-2">
                Describe the component you want to generate. It will match your design system automatically.
              </p>
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowGenerateModal(false)
                  setComponentDescription('')
                }}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                disabled={isGenerating}
              >
                Cancel
              </button>
              <button
                onClick={handleGenerateComponent}
                disabled={!componentDescription.trim() || isGenerating}
                className={`
                  px-4 py-2 text-sm font-medium text-white rounded-md
                  ${!componentDescription.trim() || isGenerating
                    ? 'bg-gray-300 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700'
                  }
                `}
              >
                {isGenerating ? 'Generating...' : 'Generate'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Token Editor Modal */}
      {showTokenEditor && (
        <DesignTokenEditor
          tokens={tokens}
          onTokenUpdate={handleTokenUpdate}
          onClose={() => setShowTokenEditor(false)}
        />
      )}
    </div>
  )
}
