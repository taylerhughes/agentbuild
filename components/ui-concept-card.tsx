'use client'

import { useState } from 'react'

interface UiConceptCardProps {
  direction: 'minimal' | 'bold' | 'functional' | 'playful'
  projectSlug: string
  initialBrief: string
  onSelect: (direction: string, html: string) => void
}

const directionLabels = {
  minimal: 'Minimal & Clean',
  bold: 'Bold & Expressive',
  functional: 'Functional & Data-Dense',
  playful: 'Playful & Modern',
}

export default function UiConceptCard({
  direction,
  projectSlug,
  initialBrief,
  onSelect,
}: UiConceptCardProps) {
  const [html, setHtml] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [history, setHistory] = useState<Array<{ html: string; feedback: string }>>([])
  const [conceptId, setConceptId] = useState<string | null>(null)

  const generate = async (isIteration = false) => {
    setLoading(true)
    try {
      const response = await fetch(`/api/projects/${projectSlug}/ui-concepts/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief: initialBrief,
          direction,
          history: isIteration ? history : [],
        }),
      })

      if (!response.ok) throw new Error('Failed to generate concept')

      const data = await response.json()
      setHtml(data.html)
      setConceptId(data.id)

      if (isIteration && html) {
        setHistory([...history, { html, feedback }])
        setFeedback('')
      }
    } catch (error) {
      console.error('Error generating concept:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleIterate = async () => {
    if (!feedback.trim() || !html) return
    await generate(true)
  }

  const handleSelect = () => {
    if (html) {
      onSelect(direction, html)
    }
  }

  return (
    <div className="bg-gray-800 rounded-lg p-6 flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white">
          {directionLabels[direction]}
        </h3>
        {!html && !loading && (
          <button
            onClick={() => generate(false)}
            className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Generate
          </button>
        )}
      </div>

      <div className="flex-1 bg-gray-900 rounded-lg overflow-hidden mb-4 min-h-[400px] relative">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex items-center gap-2 text-gray-400">
              <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>Generating...</span>
            </div>
          </div>
        )}
        {html && !loading && (
          <iframe
            srcDoc={html}
            sandbox="allow-same-origin"
            className="w-full h-full border-0"
            title={`${direction} concept`}
          />
        )}
        {!html && !loading && (
          <div className="absolute inset-0 flex items-center justify-center text-gray-500">
            Click Generate to create this concept
          </div>
        )}
      </div>

      {html && (
        <div className="space-y-3">
          <div>
            <input
              type="text"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Add feedback to iterate..."
              disabled={loading}
              className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !loading && feedback.trim()) {
                  handleIterate()
                }
              }}
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleIterate}
              disabled={loading || !feedback.trim()}
              className="flex-1 px-4 py-2 bg-gray-700 text-white rounded hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Iterate
            </button>
            <button
              onClick={handleSelect}
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Use this concept
            </button>
          </div>

          {history.length > 0 && (
            <p className="text-xs text-gray-400">
              {history.length} iteration{history.length !== 1 ? 's' : ''} applied
            </p>
          )}
        </div>
      )}
    </div>
  )
}
