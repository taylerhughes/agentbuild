#!/usr/bin/env node
/**
 * Direct provisioning trigger for task-management project via HTTP
 */

async function main() {
  const projectId = 'b69d26ac-b6cf-4b79-a24f-5afd512ca3a5'
  const userId = '4e95c640-087d-4774-9e75-7f827d9830ca'

  console.log('🚀 Triggering provisioning for task-management project...\n')

  // Send event to local Inngest dev server
  const response = await fetch('http://127.0.0.1:8288/e/forge-app', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: 'project/provision.start',
      data: {
        projectId,
        userId,
      },
      ts: Date.now(),
    }),
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Failed to send event: ${response.status} ${text}`)
  }

  const result = await response.json()
  console.log('✅ Provisioning event sent!', result)
  console.log('\nNext steps:')
  console.log('  1. Open Inngest dev UI: http://localhost:8288')
  console.log('  2. Watch the "provision-project-background" function execute')
  console.log('  3. Wait ~10-15 minutes for completion')
  console.log('  4. Check project dashboard for preview URL\n')
  console.log('💡 The project status will update from "onboarding" to "active" when done.')
}

main().catch(console.error)
