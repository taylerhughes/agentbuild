#!/usr/bin/env tsx
/**
 * Trigger provisioning for a project via Inngest
 */

import { config } from 'dotenv'
import { resolve } from 'path'

// Load environment variables from .env.local BEFORE anything else
const result = config({ path: resolve(process.cwd(), '.env.local') })

if (result.error) {
  console.error('Failed to load .env.local:', result.error)
  process.exit(1)
}

async function main() {
  const projectSlug = process.argv[2]

  if (!projectSlug) {
    console.error('❌ Please provide a project slug')
    console.error('Usage: tsx scripts/trigger-provision.ts <project-slug>')
    process.exit(1)
  }

  // Debug: Check if env vars are loaded
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('❌ Missing required environment variables:')
    console.error('   NEXT_PUBLIC_SUPABASE_URL:', process.env.NEXT_PUBLIC_SUPABASE_URL ? 'Found' : 'Missing')
    console.error('   SUPABASE_SERVICE_ROLE_KEY:', process.env.SUPABASE_SERVICE_ROLE_KEY ? 'Found' : 'Missing')
    process.exit(1)
  }

  // Import after env is loaded
  const { createClient } = await import('@supabase/supabase-js')
  const { inngest } = await import('../lib/inngest.js')

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  )

  console.log(`🔍 Looking for project: ${projectSlug}\n`)

  // Get project
  const { data: project, error } = await supabase
    .from('projects')
    .select('*')
    .eq('slug', projectSlug)
    .single()

  if (error || !project) {
    console.error(`❌ Project not found: ${projectSlug}`)
    console.error(error)
    process.exit(1)
  }

  console.log(`✅ Found project: ${project.name}`)
  console.log(`   ID: ${project.id}`)
  console.log(`   GitHub: ${project.github_repo_url}`)
  console.log(`   Status: ${project.status}`)
  console.log(`   ECR: ${project.ecr_repo_uri || 'Not provisioned'}`)
  console.log(`   Preview: ${project.preview_url || 'Not provisioned'}\n`)

  // Check if already provisioned
  if (project.ecr_repo_uri && project.ecs_service_arn && project.status === 'active') {
    console.log('✅ Project is already fully provisioned!')
    console.log(`   Preview URL: ${project.preview_url}`)
    process.exit(0)
  }

  console.log('🚀 Triggering background provisioning via Inngest...\n')

  // Trigger provisioning
  await inngest.send({
    name: 'project/provision.start',
    data: {
      projectId: project.id,
      userId: project.user_id,
    },
  })

  console.log('✅ Provisioning event sent!')
  console.log('\nNext steps:')
  console.log('  1. Open Inngest dev UI: http://localhost:8288')
  console.log('  2. Watch the "provision-project-background" function execute')
  console.log('  3. Wait ~10-15 minutes for completion')
  console.log('  4. Check project dashboard for preview URL\n')
  console.log('💡 The project status will update from "provisioning" to "active" when done.')
}

main()
