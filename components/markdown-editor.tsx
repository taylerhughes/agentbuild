'use client'

import { useState, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'

interface MarkdownEditorProps {
  content: string
  onContentChange: (content: string) => void
  readOnly?: boolean
}

export default function MarkdownEditor({
  content,
  onContentChange,
  readOnly = false,
}: MarkdownEditorProps) {
  const [localContent, setLocalContent] = useState(content)
  const [showPreview, setShowPreview] = useState(true)

  useEffect(() => {
    setLocalContent(content)
  }, [content])

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newContent = e.target.value
    setLocalContent(newContent)
  }

  const handleBlur = () => {
    if (localContent !== content) {
      onContentChange(localContent)
    }
  }

  return (
    <div className="bg-white rounded-lg shadow">
      {/* Tabs */}
      <div className="border-b border-gray-200">
        <div className="flex gap-4 px-6 pt-4">
          <button
            onClick={() => setShowPreview(false)}
            className={`pb-2 px-1 border-b-2 font-medium text-sm ${
              !showPreview
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Edit
          </button>
          <button
            onClick={() => setShowPreview(true)}
            className={`pb-2 px-1 border-b-2 font-medium text-sm ${
              showPreview
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Preview
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {!showPreview ? (
          <textarea
            value={localContent}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={readOnly}
            className="w-full h-[600px] p-4 font-mono text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50"
            placeholder="Write your PRD in markdown..."
          />
        ) : (
          <div className="prose prose-sm max-w-none h-[600px] overflow-y-auto">
            <ReactMarkdown>{localContent}</ReactMarkdown>
          </div>
        )}
      </div>

      {readOnly && (
        <div className="px-6 pb-4">
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
            <p className="text-sm text-blue-700">
              This PRD has been committed to GitHub and is now read-only.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
