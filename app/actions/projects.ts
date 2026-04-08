'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createGithubClient, createRepository, initializeNextJsProject } from '@/lib/github'
import { inngest } from '@/lib/inngest'

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export async function createProject(formData: FormData) {
  const supabase = await createClient()

  // Get authenticated user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Not authenticated' }
  }

  // Get user's GitHub access token
  const { data: profile } = await supabase
    .from('users')
    .select('github_access_token')
    .eq('id', user.id)
    .single()

  if (!profile?.github_access_token) {
    return { error: 'GitHub not connected' }
  }

  const name = formData.get('name') as string
  const overview = formData.get('overview') as string
  const designSystemId = formData.get('design_system_id') as string
  const autoMergePRs = formData.get('auto_merge_prs') === 'true'

  if (!name || !overview) {
    return { error: 'Name and overview are required' }
  }

  const slug = slugify(name)

  // Check if slug already exists
  const { data: existingProject } = await supabase
    .from('projects')
    .select('id')
    .eq('slug', slug)
    .single()

  if (existingProject) {
    return { error: 'A project with this name already exists' }
  }

  // Create GitHub repository
  const octokit = createGithubClient(profile.github_access_token)
  const { data: repo, error: repoError } = await createRepository(
    octokit,
    slug,
    name
  )

  if (repoError || !repo) {
    return { error: `Failed to create GitHub repository: ${repoError}` }
  }

  // Get GitHub username from the repo owner
  const githubUsername = repo.owner.login

  // Initialize Next.js project in the repository
  const initResult = await initializeNextJsProject(
    octokit,
    githubUsername,
    slug,
    name
  )

  if (!initResult.success) {
    console.error('Failed to initialize Next.js project:', initResult.error)
    // Don't fail the entire project creation, just log the error
  }

  // Create project in database
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .insert({
      user_id: user.id,
      name,
      slug,
      overview,
      status: 'onboarding',
      github_repo_url: repo.html_url,
      design_system_id: designSystemId || null,
      agent_settings: {
        auto_merge_prs: autoMergePRs,
        enabled: true,
      },
    })
    .select()
    .single()

  if (projectError) {
    return { error: `Failed to create project: ${projectError.message}` }
  }

  // Trigger background provisioning
  await inngest.send({
    name: 'project/provision.start',
    data: {
      projectId: project.id,
      userId: user.id,
    },
  })

  revalidatePath('/', 'layout')
  // Redirect to main project page, which will show questionnaire if no tickets exist
  redirect(`/projects/${slug}`)
}
