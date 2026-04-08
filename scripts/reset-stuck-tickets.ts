/**
 * One-off script to reset stuck agent tickets
 * Run with: npx tsx scripts/reset-stuck-tickets.ts
 */

import { config } from 'dotenv'
import { createClient } from '@supabase/supabase-js'

// Load environment variables
config({ path: '.env.local' })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function resetStuckTickets() {
  console.log('🔍 Finding stuck tickets...')

  // Find all tickets with agent_status in intermediate states
  const { data: stuckTickets, error: fetchError } = await supabase
    .from('tickets')
    .select('id, title, agent_status, status')
    .in('agent_status', ['pending', 'generating', 'creating_pr'])

  if (fetchError) {
    console.error('❌ Error fetching tickets:', fetchError)
    process.exit(1)
  }

  if (!stuckTickets || stuckTickets.length === 0) {
    console.log('✅ No stuck tickets found!')
    process.exit(0)
  }

  console.log(`\n📋 Found ${stuckTickets.length} stuck tickets:`)
  stuckTickets.forEach(ticket => {
    console.log(`  - ${ticket.title} (${ticket.agent_status})`)
  })

  console.log('\n🔧 Resetting agent_status to null...')

  // Reset all stuck tickets
  const { error: updateError } = await supabase
    .from('tickets')
    .update({ agent_status: null })
    .in('agent_status', ['pending', 'generating', 'creating_pr'])

  if (updateError) {
    console.error('❌ Error resetting tickets:', updateError)
    process.exit(1)
  }

  console.log(`✅ Successfully reset ${stuckTickets.length} tickets!`)
  console.log('\n💡 These tickets can now be manually retried using the "Start Agent" button.')
}

resetStuckTickets()
