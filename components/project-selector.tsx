'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

interface Project {
  id: string
  name: string
  slug: string
  status: string
}

interface ProjectSelectorProps {
  currentProjectSlug: string
  currentProjectName: string
  isCollapsed: boolean
}

export default function ProjectSelector({
  currentProjectSlug,
  currentProjectName,
  isCollapsed
}: ProjectSelectorProps) {
  const [projects, setProjects] = useState<Project[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  // Load user's projects
  useEffect(() => {
    const loadProjects = async () => {
      setLoading(true)
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      if (user) {
        const { data } = await supabase
          .from('projects')
          .select('id, name, slug, status')
          .eq('user_id', user.id)
          .order('updated_at', { ascending: false })

        if (data) {
          setProjects(data)
        }
      }
      setLoading(false)
    }

    loadProjects()
  }, [])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  const handleSelectProject = (slug: string) => {
    setIsOpen(false)
    router.push(`/projects/${slug}/backlog`)
  }

  const handleCreateNewProject = () => {
    setIsOpen(false)
    router.push('/new')
  }

  const getProjectIcon = (name: string) => {
    return name.charAt(0).toUpperCase()
  }

  if (isCollapsed) {
    return (
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center hover:bg-blue-700 transition-colors"
          title={currentProjectName}
        >
          <span className="text-white font-semibold text-sm">
            {getProjectIcon(currentProjectName)}
          </span>
        </button>

        {isOpen && (
          <div className="absolute left-0 top-full mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
            <div className="px-3 py-2 border-b border-gray-200">
              <p className="text-xs font-medium text-gray-500">Switch Project</p>
            </div>
            <div className="max-h-64 overflow-y-auto">
              {loading ? (
                <div className="px-3 py-4 text-center text-sm text-gray-500">
                  Loading projects...
                </div>
              ) : projects.length === 0 ? (
                <div className="px-3 py-4 text-center text-sm text-gray-500">
                  No projects found
                </div>
              ) : (
                projects.map((project) => (
                  <button
                    key={project.id}
                    onClick={() => handleSelectProject(project.slug)}
                    className={`w-full px-3 py-2 flex items-center gap-3 hover:bg-gray-50 transition-colors ${
                      project.slug === currentProjectSlug ? 'bg-blue-50' : ''
                    }`}
                  >
                    <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                      <span className="text-white font-semibold text-sm">
                        {getProjectIcon(project.name)}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0 text-left">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {project.name}
                      </p>
                      <p className="text-xs text-gray-500 capitalize">{project.status}</p>
                    </div>
                    {project.slug === currentProjectSlug && (
                      <svg className="w-4 h-4 text-blue-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>
                ))
              )}
            </div>
            <div className="border-t border-gray-200 mt-2 pt-2 px-3">
              <button
                onClick={handleCreateNewProject}
                className="w-full px-3 py-2 flex items-center gap-3 hover:bg-blue-50 rounded-lg transition-colors text-blue-600"
              >
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <span className="text-sm font-medium">Create New Project</span>
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center gap-3 p-2 hover:bg-gray-50 rounded-lg transition-colors"
      >
        <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <span className="text-white font-semibold text-sm">
            {getProjectIcon(currentProjectName)}
          </span>
        </div>
        <div className="flex-1 min-w-0 text-left">
          <h2 className="text-sm font-semibold text-gray-900 truncate">
            {currentProjectName}
          </h2>
        </div>
        <svg
          className={`w-4 h-4 text-gray-500 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-2 w-full bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
          <div className="px-3 py-2 border-b border-gray-200">
            <p className="text-xs font-medium text-gray-500">Switch Project</p>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {loading ? (
              <div className="px-3 py-4 text-center text-sm text-gray-500">
                Loading projects...
              </div>
            ) : projects.length === 0 ? (
              <div className="px-3 py-4 text-center text-sm text-gray-500">
                No projects found
              </div>
            ) : (
              projects.map((project) => (
                <button
                  key={project.id}
                  onClick={() => handleSelectProject(project.slug)}
                  className={`w-full px-3 py-2 flex items-center gap-3 hover:bg-gray-50 transition-colors ${
                    project.slug === currentProjectSlug ? 'bg-blue-50' : ''
                  }`}
                >
                  <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-semibold text-sm">
                      {getProjectIcon(project.name)}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {project.name}
                    </p>
                    <p className="text-xs text-gray-500 capitalize">{project.status}</p>
                  </div>
                  {project.slug === currentProjectSlug && (
                    <svg className="w-4 h-4 text-blue-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  )}
                </button>
              ))
            )}
          </div>
          <div className="border-t border-gray-200 mt-2 pt-2 px-3">
            <button
              onClick={handleCreateNewProject}
              className="w-full px-3 py-2 flex items-center gap-3 hover:bg-blue-50 rounded-lg transition-colors text-blue-600"
            >
              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <span className="text-sm font-medium">Create New Project</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
