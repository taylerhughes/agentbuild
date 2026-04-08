'use client'

import { useState } from 'react'
import { createProject } from '@/app/actions/projects'

export function NewProjectForm() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [autoMergePRs, setAutoMergePRs] = useState(false)

  async function handleSubmit(formData: FormData) {
    setLoading(true)
    setError(null)

    // Add agent settings to form data
    formData.set('auto_merge_prs', String(autoMergePRs))

    const result = await createProject(formData)

    if (result?.error) {
      setError(result.error)
      setLoading(false)
    }
    // If successful, the action will redirect
  }

  return (
    <form action={handleSubmit} className="space-y-6 bg-white p-8 rounded-lg shadow">
      <div>
        <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
          Product name
        </label>
        <input
          type="text"
          name="name"
          id="name"
          required
          placeholder="e.g., TaskFlow"
          className="w-full rounded-md border border-gray-300 px-4 py-2 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-blue-500"
        />
        <p className="mt-1 text-sm text-gray-500">
          This will be used as your project slug and GitHub repository name
        </p>
      </div>

      <div>
        <label htmlFor="overview" className="block text-sm font-medium text-gray-700 mb-2">
          Product overview
        </label>
        <textarea
          name="overview"
          id="overview"
          rows={6}
          required
          placeholder="Describe what you're building. Who is it for, what problem does it solve, what are the key things it should do?"
          className="w-full rounded-md border border-gray-300 px-4 py-2 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-blue-500"
        />
        <p className="mt-1 text-sm text-gray-500">
          Be specific and detailed. This will help generate better requirements.
        </p>
      </div>

      <div className="border-t pt-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          Agent Settings
        </label>
        <div className="flex items-start">
          <div className="flex items-center h-5">
            <input
              id="auto_merge_prs"
              type="checkbox"
              checked={autoMergePRs}
              onChange={(e) => setAutoMergePRs(e.target.checked)}
              className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
          </div>
          <div className="ml-3">
            <label htmlFor="auto_merge_prs" className="font-medium text-gray-700">
              Auto-merge pull requests
            </label>
            <p className="text-sm text-gray-500">
              Let the AI agent automatically merge PRs after all checks pass. You can change this
              later in project settings.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-md bg-red-50 p-4">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? 'Creating project...' : 'Create project'}
      </button>
    </form>
  )
}
