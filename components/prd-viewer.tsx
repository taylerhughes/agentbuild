'use client'

import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface PrdViewerProps {
  prd: {
    id: string
    content: string
    status: string
    version: number
    created_at: string
    updated_at: string
  } | null
  projectSlug: string
  projectName: string
}

export default function PrdViewer({ prd, projectSlug, projectName }: PrdViewerProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [content, setContent] = useState(prd?.content || '')
  const [isSaving, setIsSaving] = useState(false)

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const response = await fetch(`/api/projects/${projectSlug}/prd`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })

      if (!response.ok) {
        throw new Error('Failed to save PRD')
      }

      setIsEditing(false)
      alert('PRD saved successfully')
    } catch (error) {
      console.error('Error saving PRD:', error)
      alert('Failed to save PRD. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    setContent(prd?.content || '')
    setIsEditing(false)
  }

  if (!prd) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 max-w-md text-center">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">No PRD Yet</h2>
          <p className="text-sm text-gray-600 mb-6">
            A Product Requirements Document will be generated after you complete the onboarding questionnaire.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 py-4 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{projectName}</h1>
            <p className="text-xs text-gray-600 mt-0.5">Product Requirements Document</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <span className={`
                px-2 py-1 rounded-md font-medium
                ${prd.status === 'approved' ? 'bg-green-100 text-green-700' :
                  prd.status === 'draft' ? 'bg-yellow-100 text-yellow-700' :
                  prd.status === 'generating' ? 'bg-blue-100 text-blue-700' :
                  'bg-gray-100 text-gray-700'}
              `}>
                {prd.status.charAt(0).toUpperCase() + prd.status.slice(1)}
              </span>
              <span>Version {prd.version}</span>
            </div>

            {isEditing ? (
              <>
                <button
                  onClick={handleCancel}
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsEditing(true)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Edit PRD
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-8 py-8">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          {isEditing ? (
            <div className="p-6">
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full h-[calc(100vh-300px)] px-4 py-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm resize-none"
                placeholder="Write your PRD in Markdown..."
              />
              <p className="text-xs text-gray-500 mt-2">
                You can use Markdown formatting for headings, lists, code blocks, etc.
              </p>
            </div>
          ) : (
            <div className="prose prose-sm max-w-none p-8">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {/* Metadata */}
        <div className="mt-4 text-xs text-gray-500 flex items-center gap-4">
          <span>Created: {new Date(prd.created_at).toLocaleDateString()}</span>
          <span>•</span>
          <span>Last updated: {new Date(prd.updated_at).toLocaleDateString()}</span>
        </div>
      </div>
    </div>
  )
}
