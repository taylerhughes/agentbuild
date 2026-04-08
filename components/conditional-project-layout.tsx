'use client'

import { ReactNode } from 'react'
import ProjectNavSidebar from '@/components/project-nav-sidebar'
import ActivitySidebar from '@/components/activity-sidebar'

interface ConditionalProjectLayoutProps {
  children: ReactNode
  projectSlug: string
  projectName: string
  projectId: string
}

export default function ConditionalProjectLayout({
  children,
  projectSlug,
  projectName,
  projectId,
}: ConditionalProjectLayoutProps) {
  return (
    <>
      <style jsx global>{`
        body:not(.questionnaire-active) .project-layout-sidebars {
          display: block;
        }
        body.questionnaire-active .project-layout-sidebars {
          display: none;
        }
        body:not(.questionnaire-active) .project-layout-content {
          margin-left: 4rem;
          margin-right: 0;
        }
        @media (min-width: 1024px) {
          body:not(.questionnaire-active) .project-layout-content {
            margin-right: 20rem;
          }
        }
        body.questionnaire-active .project-layout-content {
          margin-left: 0;
          margin-right: 0;
        }
      `}</style>

      <div className="min-h-screen bg-gray-100">
        {/* Left Navigation Sidebar */}
        <div className="project-layout-sidebars">
          <ProjectNavSidebar projectSlug={projectSlug} projectName={projectName} />
        </div>

        {/* Main Content Area */}
        <div className="project-layout-content transition-all duration-300">
          <div className="min-h-screen">{children}</div>
        </div>

        {/* Right Activity Sidebar */}
        <div className="project-layout-sidebars">
          <ActivitySidebar projectId={projectId} />
        </div>
      </div>
    </>
  )
}
