'use client'

import { useState, useEffect } from 'react'
import { Project, Ticket } from '@/lib/types/database'
import RequirementsQuestionnaire from './requirements-questionnaire'
import ProjectBacklog from './project-backlog'
import { useRouter } from 'next/navigation'

interface ProjectBacklogWrapperProps {
  project: Project
  initialTickets: Ticket[]
}

export default function ProjectBacklogWrapper({
  project,
  initialTickets,
}: ProjectBacklogWrapperProps) {
  const router = useRouter()
  const [showQuestionnaire, setShowQuestionnaire] = useState(initialTickets.length === 0)

  // Update body class to hide layout elements during questionnaire
  useEffect(() => {
    if (showQuestionnaire) {
      document.body.classList.add('questionnaire-active')
    } else {
      document.body.classList.remove('questionnaire-active')
    }

    return () => {
      document.body.classList.remove('questionnaire-active')
    }
  }, [showQuestionnaire])

  const handleQuestionnaireComplete = () => {
    setShowQuestionnaire(false)
    router.refresh()
  }

  if (showQuestionnaire) {
    return (
      <RequirementsQuestionnaire
        projectId={project.id}
        projectSlug={project.slug}
        onComplete={handleQuestionnaireComplete}
      />
    )
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <ProjectBacklog tickets={initialTickets} />
      </div>
    </div>
  )
}
