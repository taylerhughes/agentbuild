import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ConditionalProjectLayout from '@/components/conditional-project-layout'

interface ProjectLayoutProps {
  children: React.ReactNode
  params: {
    slug: string
  }
}

export default async function ProjectLayout({ children, params }: ProjectLayoutProps) {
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

  return (
    <ConditionalProjectLayout
      projectSlug={project.slug}
      projectName={project.name}
      projectId={project.id}
    >
      {children}
    </ConditionalProjectLayout>
  )
}
