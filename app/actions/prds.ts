'use server'

import { createClient } from '@/lib/supabase/server'
import { PRD } from '@/lib/types/database'
import Anthropic from '@anthropic-ai/sdk'
import { createGithubClient, createOrUpdateFile } from '@/lib/github'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
})

interface GeneratePRDInput {
  projectId: string
  prompt: string
}

interface GeneratePRDResult {
  success: boolean
  prd?: PRD
  error?: string
}

export async function generatePRD(input: GeneratePRDInput): Promise<GeneratePRDResult> {
  try {
    const supabase = await createClient()

    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return { success: false, error: 'Not authenticated' }
    }

    // Get the project to ensure user owns it and get context
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', input.projectId)
      .eq('user_id', user.id)
      .single()

    if (projectError || !project) {
      return { success: false, error: 'Project not found' }
    }

    // Get the latest version number for this project
    const { data: latestPRD } = await supabase
      .from('prds')
      .select('version')
      .eq('project_id', input.projectId)
      .order('version', { ascending: false })
      .limit(1)
      .single()

    const nextVersion = latestPRD ? latestPRD.version + 1 : 1

    // Create a placeholder PRD with "generating" status
    const { data: prd, error: insertError } = await supabase
      .from('prds')
      .insert({
        project_id: input.projectId,
        version: nextVersion,
        content: 'Generating...',
        status: 'generating',
        generation_prompt: input.prompt,
      })
      .select()
      .single()

    if (insertError || !prd) {
      return { success: false, error: 'Failed to create PRD record' }
    }

    // Generate PRD content using Claude
    const systemPrompt = `You are an expert product manager and technical writer. Generate a comprehensive Product Requirements Document (PRD) in markdown format.

The PRD should include:
1. Product Overview
2. Goals and Objectives
3. User Stories
4. Functional Requirements
5. Non-Functional Requirements
6. Technical Architecture
7. Data Models
8. API Specifications
9. UI/UX Requirements
10. Success Metrics

Make it detailed, actionable, and ready for a development team to implement.`

    const userPrompt = `Generate a PRD for the following project:

Project Name: ${project.name}
Project Overview: ${project.overview}

Additional Requirements:
${input.prompt}

Please generate a comprehensive PRD in markdown format.`

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 8000,
      messages: [{
        role: 'user',
        content: userPrompt,
      }],
      system: systemPrompt,
    })

    // Extract the generated content
    const generatedContent = message.content
      .filter(block => block.type === 'text')
      .map(block => (block as Anthropic.TextBlock).text)
      .join('\n')

    // Update the PRD with generated content and set status to draft
    const { data: updatedPRD, error: updateError } = await supabase
      .from('prds')
      .update({
        content: generatedContent,
        status: 'draft',
      })
      .eq('id', prd.id)
      .select()
      .single()

    if (updateError || !updatedPRD) {
      return { success: false, error: 'Failed to update PRD with generated content' }
    }

    return { success: true, prd: updatedPRD as PRD }
  } catch (error) {
    console.error('Error generating PRD:', error)
    return { success: false, error: 'Failed to generate PRD' }
  }
}

export async function getPRD(prdId: string): Promise<PRD | null> {
  try {
    const supabase = await createClient()

    const { data: prd, error } = await supabase
      .from('prds')
      .select('*')
      .eq('id', prdId)
      .single()

    if (error || !prd) {
      return null
    }

    return prd as PRD
  } catch (error) {
    console.error('Error getting PRD:', error)
    return null
  }
}

export async function getProjectPRDs(projectId: string): Promise<PRD[]> {
  try {
    const supabase = await createClient()

    const { data: prds, error } = await supabase
      .from('prds')
      .select('*')
      .eq('project_id', projectId)
      .order('version', { ascending: false })

    if (error || !prds) {
      return []
    }

    return prds as PRD[]
  } catch (error) {
    console.error('Error getting project PRDs:', error)
    return []
  }
}

export async function updatePRDContent(prdId: string, content: string): Promise<GeneratePRDResult> {
  try {
    const supabase = await createClient()

    const { data: prd, error } = await supabase
      .from('prds')
      .update({ content })
      .eq('id', prdId)
      .select()
      .single()

    if (error || !prd) {
      return { success: false, error: 'Failed to update PRD' }
    }

    return { success: true, prd: prd as PRD }
  } catch (error) {
    console.error('Error updating PRD:', error)
    return { success: false, error: 'Failed to update PRD' }
  }
}

export async function approvePRD(prdId: string): Promise<GeneratePRDResult> {
  try {
    const supabase = await createClient()

    const { data: prd, error } = await supabase
      .from('prds')
      .update({ status: 'approved' })
      .eq('id', prdId)
      .select()
      .single()

    if (error || !prd) {
      return { success: false, error: 'Failed to approve PRD' }
    }

    return { success: true, prd: prd as PRD }
  } catch (error) {
    console.error('Error approving PRD:', error)
    return { success: false, error: 'Failed to approve PRD' }
  }
}

interface CommitPRDResult {
  success: boolean
  commitSha?: string
  error?: string
}

export async function commitPRDToGitHub(prdId: string): Promise<CommitPRDResult> {
  try {
    const supabase = await createClient()

    // Get the current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return { success: false, error: 'Not authenticated' }
    }

    // Get user's GitHub token
    const { data: userData, error: userDataError } = await supabase
      .from('users')
      .select('github_access_token')
      .eq('id', user.id)
      .single()

    if (userDataError || !userData || !userData.github_access_token) {
      return { success: false, error: 'GitHub not connected' }
    }

    // Get the PRD
    const { data: prd, error: prdError } = await supabase
      .from('prds')
      .select('*, projects(*)')
      .eq('id', prdId)
      .single()

    if (prdError || !prd) {
      return { success: false, error: 'PRD not found' }
    }

    const project = (prd as any).projects

    if (!project || !project.github_repo_url) {
      return { success: false, error: 'Project has no GitHub repository' }
    }

    // Parse GitHub repo URL to get owner and repo name
    const repoUrlParts = project.github_repo_url.split('/')
    const owner = repoUrlParts[repoUrlParts.length - 2]
    const repo = repoUrlParts[repoUrlParts.length - 1]

    // Create GitHub client
    const octokit = createGithubClient(userData.github_access_token)

    // Commit the PRD to GitHub
    const filePath = prd.github_file_path || 'docs/PRD.md'
    const commitMessage = `Add PRD v${prd.version}`

    const { error: githubError } = await createOrUpdateFile(
      octokit,
      owner,
      repo,
      filePath,
      prd.content,
      commitMessage
    )

    if (githubError) {
      return { success: false, error: `Failed to commit to GitHub: ${githubError}` }
    }

    // Get the latest commit SHA
    const { data: refData } = await octokit.rest.git.getRef({
      owner,
      repo,
      ref: 'heads/main',
    })

    const commitSha = refData.object.sha

    // Update PRD status to committed and save the commit SHA
    const { error: updateError } = await supabase
      .from('prds')
      .update({
        status: 'committed',
        github_commit_sha: commitSha,
        github_file_path: filePath,
      })
      .eq('id', prdId)

    if (updateError) {
      return { success: false, error: 'Failed to update PRD status' }
    }

    return { success: true, commitSha }
  } catch (error) {
    console.error('Error committing PRD to GitHub:', error)
    return { success: false, error: 'Failed to commit PRD to GitHub' }
  }
}
