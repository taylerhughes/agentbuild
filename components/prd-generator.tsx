'use client'

import { useState, useTransition } from 'react'
import { Project, PRD } from '@/lib/types/database'
import { generatePRD, updatePRDContent, approvePRD, commitPRDToGitHub } from '@/app/actions/prds'
import MarkdownEditor from './markdown-editor'

interface PRDGeneratorProps {
  project: Project
  existingPRDs: PRD[]
}

export default function PRDGenerator({ project, existingPRDs }: PRDGeneratorProps) {
  const [isPending, startTransition] = useTransition()
  const [prompt, setPrompt] = useState('')
  const [currentPRD, setCurrentPRD] = useState<PRD | null>(
    existingPRDs.length > 0 ? existingPRDs[0] : null
  )
  const [error, setError] = useState<string | null>(null)
  const [isCommitting, setIsCommitting] = useState(false)

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!prompt.trim()) {
      setError('Please enter requirements for the PRD')
      return
    }

    startTransition(async () => {
      const result = await generatePRD({
        projectId: project.id,
        prompt,
      })

      if (result.success && result.prd) {
        setCurrentPRD(result.prd)
        setPrompt('')
      } else {
        setError(result.error || 'Failed to generate PRD')
      }
    })
  }

  const handleContentUpdate = async (newContent: string) => {
    if (!currentPRD) return

    startTransition(async () => {
      const result = await updatePRDContent(currentPRD.id, newContent)
      if (result.success && result.prd) {
        setCurrentPRD(result.prd)
      }
    })
  }

  const handleApprove = async () => {
    if (!currentPRD) return

    startTransition(async () => {
      const result = await approvePRD(currentPRD.id)
      if (result.success && result.prd) {
        setCurrentPRD(result.prd)
      } else {
        setError(result.error || 'Failed to approve PRD')
      }
    })
  }

  const handleCommit = async () => {
    if (!currentPRD) return

    setIsCommitting(true)
    setError(null)

    try {
      const result = await commitPRDToGitHub(currentPRD.id)
      if (result.success) {
        setCurrentPRD({
          ...currentPRD,
          status: 'committed',
          github_commit_sha: result.commitSha || null,
        })
      } else {
        setError(result.error || 'Failed to commit PRD')
      }
    } finally {
      setIsCommitting(false)
    }
  }

  const canApprove = currentPRD?.status === 'draft'
  const canCommit = currentPRD?.status === 'approved'
  const isCommitted = currentPRD?.status === 'committed'

  return (
    <div className="space-y-6">
      {/* Generation Form */}
      {!currentPRD && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Generate PRD</h2>
          <form onSubmit={handleGenerate} className="space-y-4">
            <div>
              <label htmlFor="prompt" className="block text-sm font-medium text-gray-700 mb-2">
                Product Requirements
              </label>
              <textarea
                id="prompt"
                rows={8}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Describe the features, user stories, technical requirements, and any other details for your product..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={isPending}
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPending ? 'Generating PRD...' : 'Generate PRD with Claude'}
            </button>
          </form>
        </div>
      )}

      {/* PRD Editor */}
      {currentPRD && (
        <div className="space-y-4">
          {/* Status Badge and Actions */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-4">
                <h2 className="text-xl font-semibold">PRD v{currentPRD.version}</h2>
                <span
                  className={`px-3 py-1 rounded-full text-sm font-medium ${
                    currentPRD.status === 'generating'
                      ? 'bg-yellow-100 text-yellow-800'
                      : currentPRD.status === 'draft'
                      ? 'bg-gray-100 text-gray-800'
                      : currentPRD.status === 'approved'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {currentPRD.status}
                </span>
              </div>

              <div className="flex gap-2">
                {canApprove && (
                  <button
                    onClick={handleApprove}
                    disabled={isPending}
                    className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
                  >
                    Approve PRD
                  </button>
                )}

                {canCommit && (
                  <button
                    onClick={handleCommit}
                    disabled={isCommitting}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    {isCommitting ? 'Committing...' : 'Commit to GitHub'}
                  </button>
                )}

                {isCommitted && currentPRD.github_commit_sha && (
                  <a
                    href={`${project.github_repo_url}/commit/${currentPRD.github_commit_sha}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
                  >
                    View on GitHub
                  </a>
                )}
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            )}
          </div>

          {/* Markdown Editor */}
          <MarkdownEditor
            content={currentPRD.content}
            onContentChange={handleContentUpdate}
            readOnly={isCommitted}
          />
        </div>
      )}

      {/* Previous Versions */}
      {existingPRDs.length > 1 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Previous Versions</h3>
          <div className="space-y-2">
            {existingPRDs.slice(1).map((prd) => (
              <button
                key={prd.id}
                onClick={() => setCurrentPRD(prd)}
                className="w-full text-left px-4 py-3 border border-gray-200 rounded-md hover:bg-gray-50"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">Version {prd.version}</span>
                  <span className="text-sm text-gray-500">
                    {new Date(prd.created_at).toLocaleDateString()}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
