import { inngest } from '@/lib/inngest'
import { createClient } from '@supabase/supabase-js'
import Anthropic from '@anthropic-ai/sdk'
import {
  createGithubClient,
  createBranch,
  createOrUpdateFile,
  createPullRequest,
  mergePullRequest,
  getRepositoryStructure,
} from '@/lib/github'
import { deployBranch, waitForBuild } from '@/lib/infra'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
})

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export const autonomousTicketAgent = inngest.createFunction(
  {
    id: 'autonomous-ticket-agent',
    name: 'Autonomous Ticket Agent',
    triggers: [{ event: 'ticket/agent.start' }],
  },
  async ({ event, step }) => {
    const { ticketId, projectId, userId } = event.data

    try {
      // Step 1: Fetch all context
    const context = await step.run('fetch-context', async () => {
      // Get ticket
      const { data: ticket } = await supabase
        .from('tickets')
        .select('*')
        .eq('id', ticketId)
        .single()

      if (!ticket) throw new Error('Ticket not found')

      // Get project
      const { data: project } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .single()

      if (!project) throw new Error('Project not found')

      // Get user's GitHub token
      const { data: user } = await supabase
        .from('users')
        .select('github_access_token')
        .eq('id', userId)
        .single()

      if (!user?.github_access_token) throw new Error('GitHub not connected')

      // Get design system if exists
      let designSystem = null
      let designComponents = []
      let designTokens = []

      if (project.design_system_id) {
        const { data: ds } = await supabase
          .from('design_systems')
          .select('*')
          .eq('id', project.design_system_id)
          .single()

        designSystem = ds

        if (ds) {
          const { data: components } = await supabase
            .from('design_system_components')
            .select('*')
            .eq('design_system_id', ds.id)

          const { data: tokens } = await supabase
            .from('design_tokens')
            .select('*')
            .eq('design_system_id', ds.id)

          designComponents = components || []
          designTokens = tokens || []
        }
      }

      // Get latest PRD
      const { data: prd } = await supabase
        .from('prds')
        .select('*')
        .eq('project_id', projectId)
        .order('version', { ascending: false })
        .limit(1)
        .single()

      return {
        ticket,
        project,
        githubToken: user.github_access_token,
        designSystem,
        designComponents,
        designTokens,
        prd,
      }
    })

    // Log start
    await step.run('log-start', async () => {
      await supabase.from('agent_logs').insert({
        project_id: projectId,
        ticket_id: ticketId,
        action: 'started',
        details: { ticket_title: context.ticket.title },
      })

      await supabase
        .from('tickets')
        .update({ agent_status: 'generating' })
        .eq('id', ticketId)
    })

    // Step 2: Analyze codebase
    const codebaseStructure = await step.run('analyze-codebase', async () => {
      const repoUrl = context.project.github_repo_url
      if (!repoUrl) throw new Error('No GitHub repository')

      const urlParts = repoUrl.split('/')
      const owner = urlParts[urlParts.length - 2]
      const repo = urlParts[urlParts.length - 1].replace(/\.git$/, '')

      const octokit = createGithubClient(context.githubToken)

      // Get repository structure
      const { data: rootFiles } = await getRepositoryStructure(octokit, owner, repo, '')

      return {
        owner,
        repo,
        rootFiles: rootFiles || [],
      }
    })

    // Step 3: Generate code with Claude
    const generatedCode = await step.run('generate-code', async () => {
      // Build context for Claude
      let designSystemContext = ''
      if (context.designSystem) {
        const componentsList = context.designComponents.map((c: any) =>
          `- ${c.component_name} (${c.category})\n  Code: ${c.code_template}\n  Usage: ${c.usage_example || 'No example'}`
        ).join('\n\n')

        const tokensByCategory = context.designTokens.reduce((acc: any, t: any) => {
          if (!acc[t.category]) acc[t.category] = []
          acc[t.category].push(`${t.name}: ${t.value}`)
          return acc
        }, {})

        designSystemContext = `
DESIGN SYSTEM: ${context.designSystem.name}
Framework: ${context.designSystem.framework}
${context.designSystem.npm_packages?.length ? `Required Packages: ${context.designSystem.npm_packages.join(', ')}` : ''}

AVAILABLE COMPONENTS (YOU MUST USE THESE WHEN BUILDING UI):
${componentsList || 'No components available yet'}

DESIGN TOKENS:
${Object.entries(tokensByCategory).map(([category, tokens]) =>
  `${category.toUpperCase()}:\n  ${(tokens as string[]).join('\n  ')}`
).join('\n\n')}

CRITICAL: When implementing UI features, you MUST use the components listed above from the design system.
Import them from the components directory and use them as shown in the usage examples.
This ensures consistency across the application.
`
      }

      const systemPrompt = `You are an expert software engineer tasked with implementing a feature based on a ticket.

You will receive:
1. A ticket with title and description
2. Project context including PRD
3. Design system information (if available)
4. Current codebase structure

Your job is to generate the complete code needed to implement this ticket.

Use this EXACT format for your response (this makes parsing reliable):

SUMMARY:
[Brief summary of what was implemented]

FILE: path/to/file1.ts
ACTION: create
---CONTENT---
[full file content here]
---END---

FILE: path/to/file2.tsx
ACTION: update
---CONTENT---
[full file content here]
---END---

Important guidelines:
- Follow Next.js 14 App Router conventions
- Use TypeScript with proper typing
- **CRITICAL**: When building UI, you MUST use components from the design system. Import them and use them exactly as shown in the usage examples. DO NOT create new UI components if a design system component exists.
- Use design tokens for styling when not using design system components
- Follow existing code patterns from the codebase
- Make sure code is production-ready
- Include proper error handling
- DO NOT include tests (tests will be added separately)
- DO NOT create GitHub Actions workflow files (.github/workflows/*) - these must be created manually due to GitHub security restrictions
- Use the EXACT format above - do not add markdown code blocks or extra formatting
`

      const userPrompt = `
Ticket: ${context.ticket.title}
Description: ${context.ticket.description || 'No description provided'}

Project: ${context.project.name}
Project Overview: ${context.project.overview}

${context.prd ? `PRD Content:\n${context.prd.content.substring(0, 2000)}...\n` : ''}

${designSystemContext}

Current codebase structure:
${JSON.stringify(codebaseStructure.rootFiles, null, 2)}

Please generate the complete code to implement this ticket. Return ONLY the JSON response with files and summary.
`

      const message = await anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 16000,
        messages: [{
          role: 'user',
          content: userPrompt,
        }],
        system: systemPrompt,
      })

      // Extract text from response
      const content = message.content
        .filter(block => block.type === 'text')
        .map(block => (block as Anthropic.TextBlock).text)
        .join('\n')

      // Parse the custom format
      const summaryMatch = content.match(/SUMMARY:\s*([\s\S]*?)(?=\n\nFILE:|$)/g)
      const summary = summaryMatch ? summaryMatch[0].replace('SUMMARY:', '').trim() : 'No summary provided'

      const files = []
      const fileRegex = /FILE:\s*(.*?)\nACTION:\s*(create|update)\s*\n---CONTENT---\s*([\s\S]*?)---END---/g
      let match

      while ((match = fileRegex.exec(content)) !== null) {
        files.push({
          path: match[1].trim(),
          action: match[2].trim(),
          content: match[3].trim()
        })
      }

      if (files.length === 0) {
        throw new Error(`Failed to parse Claude response. No files found in response. Content: ${content.substring(0, 1000)}`)
      }

      return {
        summary,
        files
      }
    })

    // Log code generation
    await step.run('log-code-generated', async () => {
      await supabase.from('agent_logs').insert({
        project_id: projectId,
        ticket_id: ticketId,
        action: 'code_generated',
        details: {
          files_count: generatedCode.files.length,
          summary: generatedCode.summary,
        },
      })
    })

    // Step 4: Create feature branch
    const branchName = await step.run('create-branch', async () => {
      const octokit = createGithubClient(context.githubToken)
      const { owner, repo } = codebaseStructure

      const branch = `agent/ticket-${ticketId.substring(0, 8)}-${context.ticket.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').substring(0, 30)}`

      const { error } = await createBranch(octokit, owner, repo, branch)
      if (error) throw new Error(`Failed to create branch: ${error}`)

      // Give GitHub a moment to make the branch fully available
      await new Promise(resolve => setTimeout(resolve, 1500))

      await supabase
        .from('tickets')
        .update({ agent_status: 'creating_pr' })
        .eq('id', ticketId)

      return branch
    })

    // Step 5: Commit files to branch
    await step.run('commit-files', async () => {
      const octokit = createGithubClient(context.githubToken)
      const { owner, repo } = codebaseStructure

      // Verify repository access before committing
      try {
        await octokit.rest.repos.get({ owner, repo })
      } catch (error: any) {
        throw new Error(`Cannot access repository ${owner}/${repo}. Please ensure the repository exists and your GitHub token has write access. Error: ${error.message}`)
      }

      // Verify branch exists
      try {
        await octokit.rest.git.getRef({
          owner,
          repo,
          ref: `heads/${branchName}`
        })
      } catch (error: any) {
        throw new Error(`Branch ${branchName} not found in ${owner}/${repo}. Error: ${error.message}`)
      }

      // Check for workflow files that require special permissions
      const workflowFiles = generatedCode.files.filter(f => f.path.startsWith('.github/workflows/'))
      const filesToCommit = generatedCode.files.filter(f => !f.path.startsWith('.github/workflows/'))

      if (workflowFiles.length > 0) {
        await supabase.from('agent_logs').insert({
          project_id: projectId,
          ticket_id: ticketId,
          action: 'workflow_files_skipped',
          details: {
            skipped_files: workflowFiles.map(f => f.path),
            reason: 'GitHub token lacks "workflows" write permission',
            solution: 'Grant "workflows" permission to the GitHub OAuth app or create these files manually',
          },
        })
      }

      // Log what we're about to do
      await supabase.from('agent_logs').insert({
        project_id: projectId,
        ticket_id: ticketId,
        action: 'committing_files',
        details: {
          owner: owner,
          repo: repo,
          branch: branchName,
          file_count: filesToCommit.length,
          files: filesToCommit.map(f => f.path),
          skipped_count: workflowFiles.length,
        },
      })

      for (const file of filesToCommit) {
        const { error } = await createOrUpdateFile(
          octokit,
          owner,
          repo,
          file.path,
          file.content,
          `feat: ${context.ticket.title} - ${file.action} ${file.path}`,
          branchName,
          false  // Check for existing files to get SHA when updating
        )

        if (error) {
          // Log which file failed with full GitHub error details
          await supabase.from('agent_logs').insert({
            project_id: projectId,
            ticket_id: ticketId,
            action: 'file_commit_failed',
            details: error,
          })
          throw new Error(`Failed to commit file ${file.path}: ${JSON.stringify(error)}`)
        }
      }
    })

    // Step 6: Deploy branch preview
    const deployment = await step.run('deploy-branch-preview', async () => {
      // Only deploy if project has been provisioned
      if (!context.project.ecr_repo_uri) {
        await supabase.from('agent_logs').insert({
          project_id: projectId,
          ticket_id: ticketId,
          action: 'deployment_skipped',
          details: {
            reason: 'Project not yet provisioned with AWS infrastructure',
            note: 'Run provisionProject() first to enable branch deployments',
          },
        })
        return null
      }

      await supabase
        .from('tickets')
        .update({ agent_status: 'building' })
        .eq('id', ticketId)

      try {
        const result = await deployBranch({
          projectSlug: context.project.slug,
          branchName: branchName,
          githubToken: context.githubToken,
          envVars: {
            NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
            NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
            NODE_ENV: 'production',
          },
        })

        await supabase.from('agent_logs').insert({
          project_id: projectId,
          ticket_id: ticketId,
          action: 'deployment_started',
          details: {
            build_id: result.buildId,
            task_arn: result.taskArn,
            preview_url: result.previewUrl,
          },
        })

        return result
      } catch (error: any) {
        await supabase.from('agent_logs').insert({
          project_id: projectId,
          ticket_id: ticketId,
          action: 'deployment_failed',
          details: {
            error: error.message,
            stack: error.stack,
          },
        })
        // Don't fail the whole job if deployment fails
        return null
      }
    })

    // Step 6b: Wait for build to complete
    if (deployment) {
      await step.run('wait-for-build', async () => {
        try {
          await supabase
            .from('tickets')
            .update({ agent_status: 'deploying' })
            .eq('id', ticketId)

          const buildStatus = await waitForBuild(deployment.buildId, 15 * 60 * 1000) // 15 min timeout

          if (buildStatus.status === 'SUCCEEDED') {
            await supabase.from('agent_logs').insert({
              project_id: projectId,
              ticket_id: ticketId,
              action: 'build_succeeded',
              details: {
                build_id: deployment.buildId,
                duration_seconds: buildStatus.duration,
              },
            })

            // Update ticket with preview URL and build ID
            await supabase
              .from('tickets')
              .update({
                preview_url: deployment.previewUrl,
                build_id: deployment.buildId,
                agent_status: 'creating_pr',
                status: 'in_preview',
                preview_deployed_at: new Date().toISOString(),
                is_current_preview: true,
              })
              .eq('id', ticketId)
          } else {
            await supabase.from('agent_logs').insert({
              project_id: projectId,
              ticket_id: ticketId,
              action: 'build_failed',
              details: {
                build_id: deployment.buildId,
                status: buildStatus.status,
                error: buildStatus.errorMessage,
              },
            })

            // Still continue with PR creation even if build fails
            await supabase
              .from('tickets')
              .update({ agent_status: 'creating_pr' })
              .eq('id', ticketId)
          }
        } catch (error: any) {
          await supabase.from('agent_logs').insert({
            project_id: projectId,
            ticket_id: ticketId,
            action: 'build_wait_failed',
            details: {
              error: error.message,
            },
          })
          // Continue with PR creation
        }
      })
    }

    // Step 7: Create pull request
    const pr = await step.run('create-pr', async () => {
      const octokit = createGithubClient(context.githubToken)
      const { owner, repo } = codebaseStructure

      const prBody = `## Summary
${generatedCode.summary}

${deployment ? `## 🌐 Preview Deployment

Preview URL: [${deployment.previewUrl}](${deployment.previewUrl})

The branch has been deployed and is ready for testing!
` : ''}

## Ticket
Closes #${context.ticket.id.substring(0, 8)}

**Title:** ${context.ticket.title}
${context.ticket.description ? `\n**Description:**\n${context.ticket.description}` : ''}

## Files Changed
${generatedCode.files.map((f: any) => `- ${f.action} \`${f.path}\``).join('\n')}

---
🤖 This PR was automatically generated by the Forge AI Agent.
`

      const { data, error } = await createPullRequest(
        octokit,
        owner,
        repo,
        context.ticket.title,
        branchName,
        'main',
        prBody
      )

      if (error || !data) {
        throw new Error(`Failed to create PR: ${error}`)
      }

      return data
    })

    // Step 8: Update ticket with PR URL
    await step.run('update-ticket-pr', async () => {
      await supabase
        .from('tickets')
        .update({
          github_pr_url: pr.html_url,
          status: 'in_review',
          agent_status: 'completed',
        })
        .eq('id', ticketId)

      await supabase.from('agent_logs').insert({
        project_id: projectId,
        ticket_id: ticketId,
        action: 'pr_created',
        details: {
          pr_url: pr.html_url,
          pr_number: pr.number,
        },
      })
    })

      // Step 9: Auto-merge if enabled
      if (context.project.agent_settings?.auto_merge_prs) {
        await step.run('auto-merge-pr', async () => {
          // Wait a bit for CI to potentially run
          await new Promise(resolve => setTimeout(resolve, 5000))

          const octokit = createGithubClient(context.githubToken)
          const { owner, repo } = codebaseStructure

          const { error } = await mergePullRequest(octokit, owner, repo, pr.number)

          if (!error) {
            await supabase
              .from('tickets')
              .update({
                status: 'deployed',
                deployed_at: new Date().toISOString(),
                is_current_preview: false,
              })
              .eq('id', ticketId)

            await supabase.from('agent_logs').insert({
              project_id: projectId,
              ticket_id: ticketId,
              action: 'pr_merged',
              details: { pr_number: pr.number },
            })
          }
        })
      }

      return {
        success: true,
        pr_url: pr.html_url,
        summary: generatedCode.summary,
      }
    } catch (error: any) {
      // Log the failure - use step.run with error handling to ensure we can always log
      try {
        await step.run('log-failure', async () => {
          // Insert log
          const { error: logError } = await supabase.from('agent_logs').insert({
            project_id: projectId,
            ticket_id: ticketId,
            action: 'failed',
            details: {
              error: error.message,
              stack: error.stack,
              timestamp: new Date().toISOString(),
            },
          })

          if (logError) {
            console.error('Failed to insert agent log:', logError)
          }

          // Update ticket status
          const { error: updateError } = await supabase
            .from('tickets')
            .update({ agent_status: 'failed' })
            .eq('id', ticketId)

          if (updateError) {
            console.error('Failed to update ticket status:', updateError)
          }
        })
      } catch (logFailure) {
        console.error('Critical: Failed to log agent failure:', logFailure)
      }

      // Re-throw so Inngest can handle retry logic
      throw error
    }
  }
)
