import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import PrdViewer from '@/components/prd-viewer'

interface PrdPageProps {
  params: {
    slug: string
  }
}

export default async function PrdPage({ params }: PrdPageProps) {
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
    redirect('/')
  }

  // Get the latest PRD for this project
  const { data: prd } = await supabase
    .from('prds')
    .select('*')
    .eq('project_id', project.id)
    .order('version', { ascending: false })
    .limit(1)
    .single()

  return (
    <PrdViewer
      prd={prd}
      projectSlug={params.slug}
      projectName={project.name}
    />
  )
}
