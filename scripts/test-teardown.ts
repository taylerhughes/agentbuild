#!/usr/bin/env tsx
/**
 * Clean up test resources created by test-provision.ts
 */

import { Octokit } from 'octokit'
import { teardownProject } from '../lib/infra'
import { readFile, unlink } from 'fs/promises'

async function main() {
  console.log('🧹 Cleaning up test resources...\n')

  try {
    // Read the test project info
    const testProjectData = await readFile('.test-project.json', 'utf-8')
    const testProject = JSON.parse(testProjectData)

    // Get GitHub token
    const githubToken = process.env.GITHUB_TOKEN
    if (!githubToken) {
      console.error('❌ GITHUB_TOKEN not set')
      process.exit(1)
    }

    const octokit = new Octokit({ auth: githubToken })

    // Step 1: Teardown AWS infrastructure
    console.log('☁️  Tearing down AWS infrastructure...')
    await teardownProject({
      projectSlug: testProject.slug,
    })
    console.log('✅ AWS resources deleted\n')

    // Step 2: Delete GitHub repository
    console.log('📦 Deleting GitHub repository...')
    await octokit.rest.repos.delete({
      owner: testProject.githubUsername,
      repo: testProject.slug,
    })
    console.log('✅ GitHub repository deleted\n')

    // Step 3: Remove test project file
    await unlink('.test-project.json')

    console.log('✨ Cleanup complete!')

  } catch (error) {
    console.error('❌ Cleanup failed:', error)
    console.error('\nYou may need to manually delete:')
    console.error('  - GitHub repository: forge-test-project')
    console.error('  - AWS ECR repository: forge-builds/forge-test-project')
    console.error('  - AWS ECS service and task definitions')
    console.error('  - AWS ALB target group and listener rule')
    console.error('  - AWS Secrets Manager secret')
    console.error('  - AWS CodeBuild project')
    process.exit(1)
  }
}

main()
