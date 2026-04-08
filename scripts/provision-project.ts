#!/usr/bin/env tsx
/**
 * Provision a project with AWS infrastructure
 *
 * This script provisions the base AWS infrastructure for a Forge project:
 * - ECR repository
 * - Secrets Manager secret
 * - CodeBuild project
 * - ECS task definition and service
 * - ALB target group and listener rule
 *
 * Usage:
 *   tsx scripts/provision-project.ts <project-slug>
 */

import { createClient } from '@supabase/supabase-js'
import { provisionProject } from '../lib/infra'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function main() {
  const projectSlug = process.argv[2]

  if (!projectSlug) {
    console.error('❌ Please provide a project slug')
    console.error('Usage: tsx scripts/provision-project.ts <project-slug>')
    process.exit(1)
  }

  console.log(`🔍 Looking for project: ${projectSlug}\n`)

  // Get project
  const { data: project, error } = await supabase
    .from('projects')
    .select('*')
    .eq('slug', projectSlug)
    .single()

  if (error || !project) {
    console.error(`❌ Project not found: ${projectSlug}`)
    process.exit(1)
  }

  console.log(`✅ Found project: ${project.name}`)
  console.log(`   GitHub: ${project.github_repo_url}`)
  console.log(`   Status: ${project.status}\n`)

  // Check if already provisioned
  if (project.ecr_repo_uri) {
    console.log('⚠️  Project already provisioned!')
    console.log(`   ECR: ${project.ecr_repo_uri}`)
    console.log(`   ECS Service: ${project.ecs_service_arn}`)
    console.log(`   Preview URL: ${project.preview_url}\n`)

    const answer = await promptYesNo('Do you want to re-provision? (This may cause issues)')
    if (!answer) {
      console.log('Exiting...')
      process.exit(0)
    }
  }

  // Get GitHub token
  const { data: user } = await supabase
    .from('users')
    .select('github_access_token')
    .eq('id', project.user_id)
    .single()

  if (!user?.github_access_token) {
    console.error('❌ GitHub token not found for project owner')
    process.exit(1)
  }

  console.log('🚀 Starting provisioning...\n')
  console.log('This will:')
  console.log('  1. Create ECR repository')
  console.log('  2. Store environment variables in Secrets Manager')
  console.log('  3. Create CodeBuild project')
  console.log('  4. Trigger initial build (~10 minutes)')
  console.log('  5. Create ECS task definition and service')
  console.log('  6. Create ALB target group and listener rule')
  console.log('  7. Return preview URL\n')

  const shouldContinue = await promptYesNo('Continue?')
  if (!shouldContinue) {
    console.log('Exiting...')
    process.exit(0)
  }

  try {
    const result = await provisionProject({
      projectSlug: project.slug,
      repoUrl: project.github_repo_url!,
      githubToken: user.github_access_token,
      envVars: {
        NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
        NODE_ENV: 'production',
      },
    })

    console.log('\n✅ Provisioning complete!\n')
    console.log(`   ECR Repository: ${result.ecrRepoUri}`)
    console.log(`   ECS Service: ${result.ecsServiceArn}`)
    console.log(`   Preview URL: ${result.previewUrl}\n`)

    // Update project in database
    await supabase
      .from('projects')
      .update({
        ecr_repo_uri: result.ecrRepoUri,
        ecs_service_arn: result.ecsServiceArn,
        preview_url: result.previewUrl,
        codebuild_project_name: `forge-build-${project.slug}`,
      })
      .eq('id', project.id)

    console.log('✅ Project updated in database\n')
    console.log(`🌐 Visit your project: ${result.previewUrl}`)
    console.log('\n💡 Now when you run the agent on tickets, they will be deployed automatically!')

  } catch (error: any) {
    console.error('\n❌ Provisioning failed:', error.message)
    console.error('\nError details:', error)
    process.exit(1)
  }
}

function promptYesNo(question: string): Promise<boolean> {
  return new Promise((resolve) => {
    const readline = require('readline').createInterface({
      input: process.stdin,
      output: process.stdout
    })

    readline.question(`${question} (y/n): `, (answer: string) => {
      readline.close()
      resolve(answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes')
    })
  })
}

main()
