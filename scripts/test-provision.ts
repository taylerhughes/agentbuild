#!/usr/bin/env tsx
/**
 * Test script to provision a test project through AWS CodeBuild
 *
 * This script tests the complete flow:
 * 1. Create a test GitHub repository with Next.js template files
 * 2. Call provisionProject() to set up AWS infrastructure
 * 3. Wait for the build to complete
 * 4. Verify the deployment is successful
 * 5. Clean up test resources
 */

import { Octokit } from 'octokit'
import { provisionProject, teardownProject } from '../lib/infra'
import { createRepository, initializeNextJsProject } from '../lib/github'

const TEST_PROJECT_NAME = 'forge-test-project'
const TEST_PROJECT_SLUG = 'forge-test-project'

async function main() {
  // Get required environment variables
  const githubToken = process.env.GITHUB_TOKEN
  const githubUsername = process.env.GITHUB_USERNAME

  if (!githubToken || !githubUsername) {
    console.error('❌ Required environment variables not set:')
    console.error('   GITHUB_TOKEN - Your GitHub personal access token')
    console.error('   GITHUB_USERNAME - Your GitHub username')
    process.exit(1)
  }

  const octokit = new Octokit({ auth: githubToken })

  console.log('🚀 Starting provisioning test...\n')

  try {
    // Step 1: Create GitHub repository
    console.log('📦 Creating test GitHub repository...')
    const { data: repo, error: repoError } = await createRepository(
      octokit,
      TEST_PROJECT_SLUG,
      TEST_PROJECT_NAME
    )

    if (repoError || !repo) {
      throw new Error(`Failed to create repository: ${repoError}`)
    }

    console.log(`✅ Repository created: ${repo.html_url}\n`)

    // Step 2: Initialize Next.js project files
    console.log('📝 Initializing Next.js project files...')
    const initResult = await initializeNextJsProject(
      octokit,
      githubUsername,
      TEST_PROJECT_SLUG,
      TEST_PROJECT_NAME
    )

    if (!initResult.success) {
      throw new Error(`Failed to initialize project: ${initResult.error}`)
    }

    console.log('✅ Next.js project files initialized\n')

    // Step 3: Provision AWS infrastructure
    console.log('☁️  Provisioning AWS infrastructure...')
    console.log('   This will create:')
    console.log('   - ECR repository')
    console.log('   - Secrets Manager secret')
    console.log('   - CodeBuild project')
    console.log('   - ECS task definition')
    console.log('   - ECS service')
    console.log('   - ALB target group')
    console.log('   - ALB listener rule\n')

    const result = await provisionProject({
      projectSlug: TEST_PROJECT_SLUG,
      repoUrl: repo.html_url,
      githubToken: githubToken,
      envVars: {
        NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
        NODE_ENV: 'production',
      },
    })

    console.log('\n✅ Provisioning complete!')
    console.log(`   ECR Repository: ${result.ecrRepoUri}`)
    console.log(`   ECS Service: ${result.ecsServiceArn}`)
    console.log(`   Preview URL: ${result.previewUrl}\n`)

    console.log('🌐 Testing deployment...')
    console.log(`   Waiting for service to be ready at ${result.previewUrl}`)

    // Wait a bit for the service to stabilize
    await new Promise(resolve => setTimeout(resolve, 30000))

    // Test the URL
    try {
      const response = await fetch(result.previewUrl, {
        headers: { 'Host': `${TEST_PROJECT_SLUG}.apt.build` }
      })

      if (response.ok) {
        console.log('✅ Deployment is live and responding!\n')
      } else {
        console.log(`⚠️  Deployment responded with status ${response.status}\n`)
      }
    } catch (error) {
      console.log('⚠️  Could not reach deployment yet (this is normal for new services)\n')
    }

    // Prompt user
    console.log('🧪 Test complete!')
    console.log('\nYou can now:')
    console.log(`   1. Visit ${result.previewUrl} to see your deployment`)
    console.log(`   2. Check the CodeBuild logs in AWS console`)
    console.log(`   3. Verify the ECS service is running`)
    console.log(`   4. Check the ALB target health\n`)

    console.log('💡 To clean up test resources, run:')
    console.log(`   npm run test:teardown\n`)

    // Save the test project info for cleanup
    const fs = await import('fs/promises')
    await fs.writeFile(
      '.test-project.json',
      JSON.stringify({
        slug: TEST_PROJECT_SLUG,
        repoUrl: repo.html_url,
        githubUsername: githubUsername,
        result,
      }, null, 2)
    )

  } catch (error) {
    console.error('\n❌ Test failed:', error)
    console.error('\n🧹 Attempting cleanup...')

    try {
      await teardownProject({
        projectSlug: TEST_PROJECT_SLUG,
      })
      console.log('✅ AWS resources cleaned up')
    } catch (cleanupError) {
      console.error('❌ Cleanup failed:', cleanupError)
    }

    // Try to delete the GitHub repository
    try {
      await octokit.rest.repos.delete({
        owner: githubUsername!,
        repo: TEST_PROJECT_SLUG,
      })
      console.log('✅ GitHub repository deleted')
    } catch (repoError) {
      console.error('❌ Could not delete GitHub repository:', repoError)
    }

    process.exit(1)
  }
}

main()
