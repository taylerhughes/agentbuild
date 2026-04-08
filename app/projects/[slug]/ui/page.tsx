import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function UiConceptsPage({ params }: { params: { slug: string } }) {
  const supabase = await createClient()

  // Get user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  // Get project
  const { data: project } = await supabase
    .from('projects')
    .select('*')
    .eq('slug', params.slug)
    .eq('user_id', user.id)
    .single()

  if (!project) {
    redirect('/dashboard')
  }

  // Check if project has a design system already
  if (project.design_system_id) {
    // Already completed the flow, go to storybook
    redirect(`/projects/${params.slug}/ui/storybook`)
  }

  // Check if there's a selected UI concept
  const { data: selectedConcept } = await supabase
    .from('ui_concepts')
    .select('*')
    .eq('project_id', project.id)
    .eq('selected', true)
    .single()

  if (selectedConcept) {
    // Has selected concept but no design system, might be in progress
    // Go to generation page
    redirect(`/projects/${params.slug}/ui/generate`)
  }

  // No concept selected yet, start at direction selection
  redirect(`/projects/${params.slug}/ui/direction`)
}
