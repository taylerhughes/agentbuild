'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import { createProject } from '@/app/actions/projects'

interface NewProjectClientProps {
  userName: string
}

export default function NewProjectClient({ userName }: NewProjectClientProps) {
  const [description, setDescription] = useState('')
  const [projectName, setProjectName] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Auto-generate title in background when user types
  useEffect(() => {
    if (!description.trim()) {
      setProjectName('')
      return
    }

    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/projects/generate-title', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ description }),
        })

        if (response.ok) {
          const data = await response.json()
          setProjectName(data.title)
        }
      } catch (err) {
        console.error('Error generating title:', err)
        // Fallback to a simple descriptive name if generation fails
        setProjectName('Project')
      }
    }, 1000) // Debounce for 1 second

    return () => clearTimeout(timer)
  }, [description])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsCreating(true)
    setError(null)

    // If project name hasn't been generated yet, wait for it or use a fallback
    let finalProjectName = projectName
    if (!finalProjectName) {
      try {
        const response = await fetch('/api/projects/generate-title', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ description }),
        })

        if (response.ok) {
          const data = await response.json()
          finalProjectName = data.title
        } else {
          // Fallback to generic name
          finalProjectName = 'Project'
        }
      } catch (err) {
        console.error('Error generating title:', err)
        finalProjectName = 'Project'
      }
    }

    const formData = new FormData()
    formData.set('name', finalProjectName)
    formData.set('overview', description)
    formData.set('auto_merge_prs', 'false') // Default to false, can be changed in settings

    const result = await createProject(formData)

    if (result?.error) {
      setError(result.error)
      setIsCreating(false)
    }
    // If successful, the action will redirect
  }

  return (
    <div className="min-h-screen bg-[#f9f9f9] relative flex flex-col">
      {/* Logo */}
      <div className="absolute left-7 top-6 w-6 h-8">
        <Image
          src="/canvas-icons/logo-new.svg"
          alt="Logo"
          width={24}
          height={31}
          className="w-full h-full"
        />
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col items-center justify-center px-4">
        {/* Greeting */}
        <h1 className="text-[32px] font-normal text-black mb-12">
          Hi {userName}, what do you want to make?
        </h1>

        {/* Form card */}
        <form onSubmit={handleSubmit} className="w-full max-w-[934px]">
          <div className="bg-white border border-[#e4e4e4] rounded-2xl p-8 space-y-6">
            {/* Description textarea */}
            <div>
              <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                What do you want to build?
              </label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={6}
                required
                placeholder="Describe your project idea in detail. What problem does it solve? Who is it for? What are the key features?"
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Error message */}
            {error && (
              <div className="rounded-md bg-red-50 p-4">
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            {/* Submit button */}
            <button
              type="submit"
              disabled={isCreating || !description.trim()}
              className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-base font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isCreating ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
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
                  Creating project...
                </>
              ) : (
                'Create project'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
