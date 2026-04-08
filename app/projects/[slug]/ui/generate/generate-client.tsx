'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { UiConceptDirection } from '@/lib/types/database'

interface ConceptGenerationClientProps {
  projectSlug: string
  projectName: string
  projectId: string
}

export default function ConceptGenerationClient({
  projectSlug,
  projectName,
  projectId,
}: ConceptGenerationClientProps) {
  const router = useRouter()
  const [direction, setDirection] = useState<UiConceptDirection | null>(null)
  const [brief, setBrief] = useState('')
  const [conceptId, setConceptId] = useState<string | null>(null)
  const [html, setHtml] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [isIterating, setIsIterating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Load direction and brief from session storage
  useEffect(() => {
    const savedDirection = sessionStorage.getItem('ui-direction') as UiConceptDirection | null
    const savedBrief = sessionStorage.getItem('ui-brief')

    if (!savedDirection || !savedBrief) {
      router.push(`/projects/${projectSlug}/ui/direction`)
      return
    }

    setDirection(savedDirection)
    setBrief(savedBrief)

    // Auto-generate on mount
    generateConcept(savedDirection, savedBrief)
  }, [])

  const generateConcept = async (dir: UiConceptDirection, brif: string) => {
    setIsGenerating(true)
    setError(null)

    try {
      const response = await fetch(`/api/projects/${projectSlug}/ui-concepts/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief: brif,
          direction: dir,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to generate concept')
      }

      const data = await response.json()
      setHtml(data.html)
      setConceptId(data.id)
    } catch (err) {
      console.error('Error generating concept:', err)
      setError('Failed to generate concept. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleIterate = async () => {
    if (!feedback.trim() || !conceptId) return

    setIsIterating(true)
    setError(null)

    try {
      const response = await fetch(`/api/projects/${projectSlug}/ui-concepts/iterate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conceptId,
          feedback: feedback.trim(),
          brief,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to iterate concept')
      }

      const data = await response.json()
      setHtml(data.html)
      setFeedback('')
    } catch (err) {
      console.error('Error iterating concept:', err)
      setError('Failed to iterate concept. Please try again.')
    } finally {
      setIsIterating(false)
    }
  }

  const handleApprove = async () => {
    if (!conceptId) return

    setIsGenerating(true)
    setError(null)

    try {
      // Mark concept as selected
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
      const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

      const response = await fetch(`${supabaseUrl}/rest/v1/ui_concepts?id=eq.${conceptId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseKey!,
          'Authorization': `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({ selected: true }),
      })

      if (!response.ok) {
        throw new Error('Failed to save selection')
      }

      // Trigger design system extraction
      const extractResponse = await fetch(`/api/projects/${projectSlug}/design-system/extract`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conceptId }),
      })

      if (!extractResponse.ok) {
        throw new Error('Failed to extract design system')
      }

      // Navigate to storybook
      router.push(`/projects/${projectSlug}/ui/storybook`)
    } catch (err) {
      console.error('Error approving concept:', err)
      setError('Failed to approve concept. Please try again.')
      setIsGenerating(false)
    }
  }

  if (!direction) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-8 py-6">
          <h1 className="text-2xl font-bold text-gray-900">{projectName}</h1>
          <p className="text-sm text-gray-600 mt-1">
            Generating {direction} concept
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-8 py-8">
        {/* Step indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-center gap-2 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-green-500 text-white flex items-center justify-center font-medium">
                ✓
              </div>
              <span className="text-gray-500">Direction</span>
            </div>
            <div className="w-16 h-0.5 bg-green-500" />
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-medium">
                2
              </div>
              <span className="font-medium text-gray-900">Generate</span>
            </div>
            <div className="w-16 h-0.5 bg-gray-200" />
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gray-200 text-gray-500 flex items-center justify-center font-medium">
                3
              </div>
              <span className="text-gray-500">Design System</span>
            </div>
            <div className="w-16 h-0.5 bg-gray-200" />
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gray-200 text-gray-500 flex items-center justify-center font-medium">
                4
              </div>
              <span className="text-gray-500">Storybook</span>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            {/* Iteration panel */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">
                Refine Your Design
              </h3>
              <p className="text-xs text-gray-600 mb-4">
                Provide feedback to improve the generated concept
              </p>
              <textarea
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="e.g., Make the header larger, use more vibrant colors..."
                className="w-full h-32 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm mb-3"
                disabled={isGenerating || isIterating}
              />
              <button
                onClick={handleIterate}
                disabled={!feedback.trim() || isGenerating || isIterating}
                className={`
                  w-full px-4 py-2 text-sm font-medium text-white rounded-md
                  ${!feedback.trim() || isGenerating || isIterating
                    ? 'bg-gray-300 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700'
                  }
                `}
              >
                {isIterating ? 'Regenerating...' : 'Regenerate with Feedback'}
              </button>
            </div>

            {/* Actions */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">
                Next Steps
              </h3>
              <p className="text-xs text-gray-600 mb-4">
                When you're happy with the concept, approve it to extract the design system
              </p>
              <div className="space-y-2">
                <button
                  onClick={handleApprove}
                  disabled={!html || isGenerating}
                  className={`
                    w-full px-4 py-2 text-sm font-medium text-white rounded-md
                    ${!html || isGenerating
                      ? 'bg-gray-300 cursor-not-allowed'
                      : 'bg-green-600 hover:bg-green-700'
                    }
                  `}
                >
                  {isGenerating && conceptId ? 'Extracting Design System...' : 'Approve & Continue'}
                </button>
                <button
                  onClick={() => router.push(`/projects/${projectSlug}/ui/direction`)}
                  className="w-full px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                  disabled={isGenerating}
                >
                  Back to Direction
                </button>
              </div>
            </div>
          </div>

          {/* Preview */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">
                Concept Preview
              </h3>
              <div className="bg-gray-100 rounded-lg border-2 border-gray-300 overflow-hidden">
                {isGenerating && !html ? (
                  <div className="aspect-[16/10] flex items-center justify-center">
                    <div className="text-center">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
                      <p className="text-gray-600">Generating your {direction} concept...</p>
                      <p className="text-xs text-gray-500 mt-2">This may take 30-60 seconds</p>
                    </div>
                  </div>
                ) : html ? (
                  <iframe
                    srcDoc={html}
                    className="w-full aspect-[16/10] bg-white"
                    sandbox="allow-scripts"
                    title="UI Concept Preview"
                  />
                ) : (
                  <div className="aspect-[16/10] flex items-center justify-center">
                    <p className="text-gray-500">No concept generated yet</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
