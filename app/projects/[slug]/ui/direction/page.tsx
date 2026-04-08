import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import DirectionCanvasClient from './direction-canvas-client'

export default async function DirectionSelectionPage({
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
    .select('id, name, overview')
    .eq('slug', params.slug)
    .eq('user_id', user.id)
    .single()

  if (!project) {
    redirect('/projects')
  }

  // Get latest PRD for brief
  const { data: latestPrd } = await supabase
    .from('prds')
    .select('content')
    .eq('project_id', project.id)
    .order('version', { ascending: false })
    .limit(1)
    .single()

  const brief = latestPrd?.content
    ? latestPrd.content.slice(0, 500)
    : project.overview.slice(0, 500)

  return (
    <DirectionCanvasClient
      projectSlug={params.slug}
      initialBrief={brief}
    />
  )
}
