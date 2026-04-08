import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ProjectDashboardClient from '@/components/project-dashboard-client'
import { getProjectDeployments } from '@/app/actions/builds'

interface PreviewPageProps {
  params: {
    slug: string
  }
}

export default async function PreviewPage({ params }: PreviewPageProps) {
  const supabase = await createClient()

  // Check if user is authenticated
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  // Get the project
  const { data: project, error } = await supabase
    .from('projects')
    .select('*')
    .eq('slug', params.slug)
    .eq('user_id', user.id)
    .single()

  if (error || !project) {
    redirect('/projects')
  }

  // Get deployments and builds
  const { deployments, builds } = await getProjectDeployments(params.slug)

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <ProjectDashboardClient
          projectSlug={params.slug}
          projectStatus={project.status}
          initialDeployments={deployments}
          initialBuilds={builds}
        />
      </div>
    </div>
  )
}
