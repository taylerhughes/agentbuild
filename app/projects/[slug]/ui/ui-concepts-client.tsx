'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import InfiniteCanvas from '@/components/infinite-canvas'
import CanvasUiConceptNode from '@/components/canvas-ui-concept-node'
import { createClient } from '@/lib/supabase/client'

interface UiConceptsClientProps {
  projectId: string
  projectSlug: string
  projectName: string
  defaultBrief: string
}

export default function UiConceptsClient({
  projectId,
  projectSlug,
  projectName,
  defaultBrief,
}: UiConceptsClientProps) {
  const router = useRouter()
  const [brief, setBrief] = useState(defaultBrief)
  const [conceptsGenerated, setConceptsGenerated] = useState(false)
  const [selecting, setSelecting] = useState(false)

  const handleSelect = async (direction: string, html: string) => {
    setSelecting(true)
    try {
      const supabase = createClient()

      // Set all concepts for this project to selected = false
      await supabase
        .from('ui_concepts')
        .update({ selected: false })
        .eq('project_id', projectId)

      // Set the selected concept to selected = true
      await supabase
        .from('ui_concepts')
        .update({ selected: true })
        .eq('project_id', projectId)
        .eq('direction', direction)

      // Navigate to project overview
      router.push(`/projects/${projectSlug}`)
    } catch (error) {
      console.error('Error selecting concept:', error)
      setSelecting(false)
    }
  }

  return (
    <div className="flex h-screen">
      {/* Fixed Sidebar */}
      <div className="w-80 bg-gray-900 border-r border-gray-800 flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-800">
          <button
            onClick={() => router.push(`/projects/${projectSlug}`)}
            className="text-gray-400 hover:text-white text-sm mb-3 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Project
          </button>
          <h1 className="text-xl font-bold text-white mb-1">{projectName}</h1>
          <p className="text-sm text-gray-400">UI Concept Generator</p>
        </div>

        {/* Brief Section */}
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-white mb-2">Product Brief</h2>
            <p className="text-sm text-gray-400 mb-4">
              Edit the brief to guide the AI in generating design concepts that match your vision.
            </p>
            <textarea
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              disabled={conceptsGenerated}
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 min-h-[200px] text-sm"
              placeholder="Describe your product..."
            />
          </div>

          {!conceptsGenerated && (
            <button
              onClick={() => setConceptsGenerated(true)}
              disabled={!brief.trim()}
              className="w-full px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Generate 4 Concepts
            </button>
          )}

          {conceptsGenerated && (
            <div className="space-y-4">
              <div className="p-4 bg-gray-800 rounded-lg">
                <h3 className="text-sm font-semibold text-white mb-2">4 Design Directions</h3>
                <ul className="space-y-2 text-sm text-gray-300">
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                    Minimal & Clean
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
                    Bold & Expressive
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                    Functional & Data-Dense
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-orange-500 rounded-full"></span>
                    Playful & Modern
                  </li>
                </ul>
              </div>

              <div className="p-4 bg-gray-800 rounded-lg">
                <h3 className="text-sm font-semibold text-white mb-2">Instructions</h3>
                <ul className="space-y-1 text-xs text-gray-400">
                  <li>• Click generate on each design</li>
                  <li>• Pan and zoom to explore</li>
                  <li>• Add feedback to iterate</li>
                  <li>• Select your favorite design</li>
                </ul>
              </div>
            </div>
          )}

          {selecting && (
            <div className="mt-4 p-4 bg-green-900 bg-opacity-30 border border-green-700 rounded-lg">
              <p className="text-sm text-green-400">Saving your selection...</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-800">
          <button
            onClick={() => router.push(`/projects/${projectSlug}`)}
            className="w-full px-4 py-2 text-gray-400 hover:text-white text-sm transition-colors"
          >
            Skip to Project Overview
          </button>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="flex-1">
        {conceptsGenerated ? (
          <InfiniteCanvas>
            {/* 2x2 Grid Layout */}
            {/* Top-left: Minimal */}
            <CanvasUiConceptNode
              direction="minimal"
              projectSlug={projectSlug}
              initialBrief={brief}
              position={{ x: 0, y: 0 }}
              onSelect={handleSelect}
            />

            {/* Top-right: Bold */}
            <CanvasUiConceptNode
              direction="bold"
              projectSlug={projectSlug}
              initialBrief={brief}
              position={{ x: 2100, y: 0 }}
              onSelect={handleSelect}
            />

            {/* Bottom-left: Functional */}
            <CanvasUiConceptNode
              direction="functional"
              projectSlug={projectSlug}
              initialBrief={brief}
              position={{ x: 0, y: 1300 }}
              onSelect={handleSelect}
            />

            {/* Bottom-right: Playful */}
            <CanvasUiConceptNode
              direction="playful"
              projectSlug={projectSlug}
              initialBrief={brief}
              position={{ x: 2100, y: 1300 }}
              onSelect={handleSelect}
            />
          </InfiniteCanvas>
        ) : (
          <div className="w-full h-full bg-gray-950 flex items-center justify-center">
            <div className="text-center">
              <svg
                className="w-24 h-24 text-gray-700 mx-auto mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01"
                />
              </svg>
              <p className="text-gray-500 text-lg">
                Edit your brief and click "Generate 4 Concepts" to begin
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
