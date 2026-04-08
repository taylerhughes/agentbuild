'use client'

import { useState } from 'react'

export interface ConceptNode {
  id: string
  direction: 'minimal' | 'bold' | 'functional' | 'playful'
  html: string | null
  x: number
  y: number
  parent_id?: string
  iteration_index: number
  loading?: boolean
}

interface CanvasUiConceptNodeProps {
  node: ConceptNode
  projectSlug: string
  initialBrief: string
  onIterate: (nodeId: string, feedback: string) => void
  onSelect: (nodeId: string) => void
  onGenerate: (nodeId: string) => void
  isSelected?: boolean
  parentNode?: ConceptNode
}

const directionLabels = {
  minimal: 'Minimal & Clean',
  bold: 'Bold & Expressive',
  functional: 'Functional & Data-Dense',
  playful: 'Playful & Modern',
}

const directionColors = {
  minimal: 'from-blue-500 to-cyan-500',
  bold: 'from-purple-500 to-pink-500',
  functional: 'from-green-500 to-emerald-500',
  playful: 'from-orange-500 to-yellow-500',
}

export default function CanvasUiConceptNode({
  node,
  projectSlug,
  initialBrief,
  onIterate,
  onSelect,
  onGenerate,
  isSelected = false,
  parentNode,
}: CanvasUiConceptNodeProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [isIterating, setIsIterating] = useState(false)

  const handleIterate = async () => {
    if (!feedback.trim() || !node.html) return

    setIsIterating(true)
    try {
      await onIterate(node.id, feedback)
      setFeedback('')
    } finally {
      setIsIterating(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && feedback.trim()) {
      e.preventDefault()
      handleIterate()
    }
  }

  return (
    <>
      {/* Connection line to parent */}
      {parentNode && (
        <svg
          className="absolute pointer-events-none"
          style={{
            left: `${parentNode.x + 1920}px`,
            top: `${parentNode.y + 600}px`,
            width: `${node.x - parentNode.x - 1920}px`,
            height: '2px',
            zIndex: 0,
          }}
        >
          <defs>
            <marker
              id={`arrow-${node.id}`}
              markerWidth="10"
              markerHeight="10"
              refX="9"
              refY="3"
              orient="auto"
              markerUnits="strokeWidth"
            >
              <path d="M0,0 L0,6 L9,3 z" fill="#6B7280" />
            </marker>
          </defs>
          <line
            x1="0"
            y1="1"
            x2={node.x - parentNode.x - 1920}
            y2="1"
            stroke="#6B7280"
            strokeWidth="2"
            strokeDasharray="8 4"
            markerEnd={`url(#arrow-${node.id})`}
          />
        </svg>
      )}

      {/* Main card */}
      <div
        className="absolute transition-shadow duration-200"
        style={{
          left: `${node.x}px`,
          top: `${node.y}px`,
          width: '1920px',
          zIndex: isHovered ? 20 : 10,
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div className={`rounded-2xl overflow-hidden bg-white border ${isSelected ? 'border-green-500 border-2' : 'border-[#e4e4e4]'} ${isHovered ? 'shadow-xl' : 'shadow-md'} transition-all duration-200`}>
          {/* Header with minimal style */}
          <div className="px-6 py-4 border-b border-[#e4e4e4] bg-white flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium text-black">
                {directionLabels[node.direction]}
              </h3>
              {node.iteration_index > 0 && (
                <p className="text-xs text-gray-600 mt-0.5">
                  Iteration {node.iteration_index}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              {isSelected && (
                <div className="flex items-center gap-2 bg-green-50 px-3 py-1 rounded-full">
                  <svg className="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span className="text-green-700 text-xs font-medium">Approved</span>
                </div>
              )}
              {node.html && !node.loading && !isSelected && (
                <button
                  onClick={() => onSelect(node.id)}
                  className="px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors"
                >
                  Approve
                </button>
              )}
            </div>
          </div>

          {/* Design Preview */}
          <div className="bg-white relative" style={{ height: '1080px' }}>
            {node.loading && (
              <div className="w-full h-full flex items-center justify-center bg-gray-100">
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
                  <span className="text-lg">Generating design...</span>
                </div>
              </div>
            )}
            {node.html && !node.loading && (
              <iframe
                srcDoc={node.html}
                sandbox="allow-same-origin"
                className="w-full h-full border-0"
                title={`${node.direction} concept ${node.iteration_index}`}
              />
            )}
            {!node.html && !node.loading && (
              <div className="w-full h-full flex items-center justify-center bg-gray-50">
                <button
                  onClick={() => onGenerate(node.id)}
                  className="px-8 py-4 bg-blue-600 text-white text-lg font-semibold rounded-lg hover:bg-blue-700 transition-colors shadow-lg"
                >
                  Generate {directionLabels[node.direction]} Design
                </button>
              </div>
            )}
          </div>

          {/* Iteration panel - appears on hover */}
          {node.html && (
            <div
              className={`bg-white border-t border-[#e4e4e4] overflow-hidden transition-all duration-300 ease-in-out ${
                isHovered ? 'max-h-32 opacity-100' : 'max-h-0 opacity-0'
              }`}
            >
              <div className="px-6 py-4 space-y-3">
                <div className="flex items-center gap-2">
                  <label htmlFor={`feedback-${node.id}`} className="text-sm font-medium text-gray-700 whitespace-nowrap">
                    Iterate on this design:
                  </label>
                  <input
                    id={`feedback-${node.id}`}
                    type="text"
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Describe what you'd like to change..."
                    disabled={isIterating}
                    className="flex-1 px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-900 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                  />
                  <button
                    onClick={handleIterate}
                    disabled={isIterating || !feedback.trim()}
                    className="px-6 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    {isIterating ? 'Creating...' : 'Create Iteration'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
