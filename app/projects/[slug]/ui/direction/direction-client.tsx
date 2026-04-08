'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import DirectionCard from '@/components/direction-card'
import { UiConceptDirection } from '@/lib/types/database'

interface DirectionSelectionClientProps {
  projectSlug: string
  projectName: string
  initialBrief: string
}

const DIRECTIONS: UiConceptDirection[] = ['minimal', 'bold', 'functional', 'playful']

export default function DirectionSelectionClient({
  projectSlug,
  projectName,
  initialBrief,
}: DirectionSelectionClientProps) {
  const router = useRouter()
  const [selectedDirection, setSelectedDirection] = useState<UiConceptDirection | null>(null)
  const [brief, setBrief] = useState(initialBrief)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleContinue = async () => {
    if (!selectedDirection) return

    setIsSubmitting(true)

    try {
      // Store direction and brief in session storage for the next step
      sessionStorage.setItem('ui-direction', selectedDirection)
      sessionStorage.setItem('ui-brief', brief)

      // Navigate to generation page
      router.push(`/projects/${projectSlug}/ui/generate`)
    } catch (error) {
      console.error('Error continuing:', error)
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-8 py-6">
          <h1 className="text-2xl font-bold text-gray-900">{projectName}</h1>
          <p className="text-sm text-gray-600 mt-1">Choose a design direction</p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-8 py-8">
        {/* Brief editor */}
        <div className="mb-8 bg-white rounded-lg border border-gray-200 p-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Product Brief
          </label>
          <p className="text-xs text-gray-500 mb-3">
            This brief will be used to generate your UI concept. You can edit it to refine the output.
          </p>
          <textarea
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            className="w-full h-32 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-mono"
            placeholder="Describe your product..."
          />
        </div>

        {/* Step indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-center gap-2 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-medium">
                1
              </div>
              <span className="font-medium text-gray-900">Direction</span>
            </div>
            <div className="w-16 h-0.5 bg-gray-200" />
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gray-200 text-gray-500 flex items-center justify-center font-medium">
                2
              </div>
              <span className="text-gray-500">Generate</span>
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

        {/* Instructions */}
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">
            Select a Design Direction
          </h2>
          <p className="text-sm text-gray-600">
            Choose the visual style that best fits your product. We'll generate a concept based on your selection.
          </p>
        </div>

        {/* Direction cards grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {DIRECTIONS.map((direction) => (
            <DirectionCard
              key={direction}
              direction={direction}
              selected={selectedDirection === direction}
              onSelect={setSelectedDirection}
            />
          ))}
        </div>

        {/* Action buttons */}
        <div className="flex justify-end gap-3">
          <button
            onClick={() => router.back()}
            className="px-6 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            disabled={isSubmitting}
          >
            Back
          </button>
          <button
            onClick={handleContinue}
            disabled={!selectedDirection || isSubmitting}
            className={`
              px-6 py-2 text-sm font-medium text-white rounded-md
              ${!selectedDirection || isSubmitting
                ? 'bg-gray-300 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700'
              }
            `}
          >
            {isSubmitting ? 'Loading...' : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  )
}
