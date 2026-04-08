import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ConceptGenerationClient from './generate-client'

export default async function ConceptGenerationPage({
  params,
}: {
  params: { slug: string }
}) {
  const supabase = await createClient()

  // Get authenticated user
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Get project
  const { data: project } = await supabase
    .from('projects')
    .select('id, name')
    .eq('slug', params.slug)
    .eq('user_id', user.id)
    .single()

  if (!project) {
    redirect('/projects')
  }

  return (
    <ConceptGenerationClient
      projectSlug={params.slug}
      projectName={project.name}
      projectId={project.id}
    />
  )
}
