import { inngest } from '@/lib/inngest'
import { createClient } from '@supabase/supabase-js'
import { provisionProject } from '@/lib/infra'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export const provisionProjectBackground = inngest.createFunction(
  {
    id: 'provision-project-background',
    name: 'Provision Project Infrastructure',
    triggers: [{ event: 'project/provision.start' }],
  },
  async ({ event, step }) => {
    const { projectId, userId } = event.data

    try {
      // Step 1: Fetch project and user data
      const context = await step.run('fetch-context', async () => {
        const { data: project } = await supabase
          .from('projects')
          .select('*')
          .eq('id', projectId)
          .single()

        if (!project) throw new Error('Project not found')

        // Check if already provisioned
        if (project.ecr_repo_uri && project.ecs_service_arn && project.status === 'active') {
          throw new Error('Project is already provisioned. Skipping.')
        }

        const { data: user } = await supabase
          .from('users')
          .select('github_access_token')
          .eq('id', userId)
          .single()

        if (!user?.github_access_token) throw new Error('GitHub not connected')

        return { project, githubToken: user.github_access_token }
      })

      // Step 2: Update status to provisioning
      await step.run('update-status-provisioning', async () => {
        await supabase
          .from('projects')
          .update({
            status: 'provisioning',
            updated_at: new Date().toISOString()
          })
          .eq('id', projectId)
      })

      // Step 3: Provision AWS infrastructure
      const result = await step.run('provision-infrastructure', async () => {
        return await provisionProject({
          projectSlug: context.project.slug,
          repoUrl: context.project.github_repo_url!,
          githubToken: context.githubToken,
          envVars: {
            NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
            NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
            NODE_ENV: 'production',
          },
        })
      })

      // Step 4: Update project with infrastructure details
      await step.run('update-project-infrastructure', async () => {
        await supabase
          .from('projects')
          .update({
            ecr_repo_uri: result.ecrRepoUri,
            ecs_service_arn: result.ecsServiceArn,
            preview_url: result.previewUrl,
            codebuild_project_name: `forge-build-${context.project.slug}`,
            status: 'active',
            updated_at: new Date().toISOString()
          })
          .eq('id', projectId)
      })

      return {
        success: true,
        previewUrl: result.previewUrl,
        ecrRepoUri: result.ecrRepoUri,
      }
    } catch (error: any) {
      // Step 5: Handle failure
      await step.run('handle-failure', async () => {
        await supabase
          .from('projects')
          .update({
            status: 'provisioning_failed',
            updated_at: new Date().toISOString()
          })
          .eq('id', projectId)
      })

      throw error
    }
  }
)
