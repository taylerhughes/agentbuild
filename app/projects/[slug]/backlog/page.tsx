import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getProjectTickets } from '@/app/actions/tickets'
import ProjectBacklogWrapper from '@/components/project-backlog-wrapper'

interface BacklogPageProps {
  params: {
    slug: string
  }
}

export default async function BacklogPage({ params }: BacklogPageProps) {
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

  // Get existing tickets for this project
  const tickets = await getProjectTickets(project.id)

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <ProjectBacklogWrapper project={project} initialTickets={tickets} />
      </div>
    </div>
  )
}
