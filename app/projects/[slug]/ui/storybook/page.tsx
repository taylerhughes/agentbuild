import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import StorybookClient from './storybook-client'

export default async function StorybookPage({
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

  // Get project with design system
  const { data: project } = await supabase
    .from('projects')
    .select('id, name, design_system_id')
    .eq('slug', params.slug)
    .eq('user_id', user.id)
    .single()

  if (!project) {
    redirect('/projects')
  }

  if (!project.design_system_id) {
    // No design system yet, redirect to direction
    redirect(`/projects/${params.slug}/ui/direction`)
  }

  // Get design system with tokens and components
  const { data: designSystem } = await supabase
    .from('design_systems')
    .select('*')
    .eq('id', project.design_system_id)
    .single()

  const { data: tokens } = await supabase
    .from('design_tokens')
    .select('*')
    .eq('design_system_id', project.design_system_id)
    .order('category')
    .order('name')

  const { data: components } = await supabase
    .from('design_system_components')
    .select('*')
    .eq('design_system_id', project.design_system_id)
    .order('category')
    .order('component_name')

  const { data: previews } = await supabase
    .from('component_previews')
    .select('*')
    .in('design_system_component_id', (components || []).map(c => c.id))

  const { data: screens } = await supabase
    .from('generated_screens')
    .select('*')
    .eq('design_system_id', project.design_system_id)
    .order('created_at', { ascending: false })

  return (
    <StorybookClient
      projectSlug={params.slug}
      projectName={project.name}
      designSystem={designSystem}
      tokens={tokens || []}
      components={components || []}
      previews={previews || []}
      screens={screens || []}
    />
  )
}
