#!/usr/bin/env tsx

/**
 * Verification script for migration 008
 * Run this after applying the migration to verify everything worked
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase credentials')
  console.error('Please set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function verifyMigration() {
  console.log('\n🔍 Verifying Migration 008: Ticket Deployment Status')
  console.log('='.repeat(60))

  let allGood = true

  // Test 1: Check if new columns exist
  console.log('\n1️⃣  Checking new columns on tickets table...')
  try {
    const { data, error } = await supabase
      .from('tickets')
      .select('is_current_preview, deployed_at, preview_deployed_at')
      .limit(1)

    if (error) {
      console.error('   ❌ Failed:', error.message)
      allGood = false
    } else {
      console.log('   ✅ New columns exist: is_current_preview, deployed_at, preview_deployed_at')
    }
  } catch (err: any) {
    console.error('   ❌ Error:', err.message)
    allGood = false
  }

  // Test 2: Try to insert a ticket with new status
  console.log('\n2️⃣  Testing new ticket statuses...')
  try {
    // Get a test project (just use any existing one)
    const { data: projects } = await supabase
      .from('projects')
      .select('id')
      .limit(1)
      .single()

    if (projects) {
      // Try to create a test ticket with new status
      const { data: ticket, error } = await supabase
        .from('tickets')
        .insert({
          project_id: projects.id,
          title: '[TEST] Migration 008 Verification',
          status: 'in_preview',
          priority: 'low',
          is_current_preview: true,
          preview_deployed_at: new Date().toISOString(),
        })
        .select()
        .single()

      if (error) {
        console.error('   ❌ Failed to create test ticket:', error.message)
        allGood = false
      } else {
        console.log('   ✅ Successfully created ticket with "in_preview" status')

        // Clean up test ticket
        await supabase.from('tickets').delete().eq('id', ticket.id)
        console.log('   ✅ Test ticket cleaned up')
      }
    } else {
      console.log('   ⚠️  No projects found to test with (skipping test)')
    }
  } catch (err: any) {
    console.error('   ❌ Error:', err.message)
    allGood = false
  }

  // Test 3: Try deployed status
  console.log('\n3️⃣  Testing "deployed" status...')
  try {
    const { data: projects } = await supabase
      .from('projects')
      .select('id')
      .limit(1)
      .single()

    if (projects) {
      const { data: ticket, error } = await supabase
        .from('tickets')
        .insert({
          project_id: projects.id,
          title: '[TEST] Deployed Status Test',
          status: 'deployed',
          priority: 'low',
          deployed_at: new Date().toISOString(),
        })
        .select()
        .single()

      if (error) {
        console.error('   ❌ Failed to create ticket with deployed status:', error.message)
        allGood = false
      } else {
        console.log('   ✅ Successfully created ticket with "deployed" status')

        // Clean up
        await supabase.from('tickets').delete().eq('id', ticket.id)
        console.log('   ✅ Test ticket cleaned up')
      }
    }
  } catch (err: any) {
    console.error('   ❌ Error:', err.message)
    allGood = false
  }

  // Test 4: Test single preview constraint (trigger)
  console.log('\n4️⃣  Testing single preview per project trigger...')
  try {
    const { data: projects } = await supabase
      .from('projects')
      .select('id')
      .limit(1)
      .single()

    if (projects) {
      // Create two tickets
      const { data: ticket1 } = await supabase
        .from('tickets')
        .insert({
          project_id: projects.id,
          title: '[TEST] Preview 1',
          status: 'in_preview',
          priority: 'low',
          is_current_preview: true,
        })
        .select()
        .single()

      const { data: ticket2 } = await supabase
        .from('tickets')
        .insert({
          project_id: projects.id,
          title: '[TEST] Preview 2',
          status: 'in_preview',
          priority: 'low',
          is_current_preview: true,
        })
        .select()
        .single()

      // Check that only ticket2 has is_current_preview = true
      const { data: tickets } = await supabase
        .from('tickets')
        .select('id, is_current_preview')
        .in('id', [ticket1!.id, ticket2!.id])

      const previewTickets = tickets?.filter(t => t.is_current_preview)

      if (previewTickets && previewTickets.length === 1 && previewTickets[0].id === ticket2!.id) {
        console.log('   ✅ Trigger working: Only latest ticket has is_current_preview = true')
      } else {
        console.error('   ❌ Trigger not working correctly')
        console.error('   Expected 1 ticket with is_current_preview, got:', previewTickets?.length)
        allGood = false
      }

      // Clean up
      await supabase.from('tickets').delete().in('id', [ticket1!.id, ticket2!.id])
      console.log('   ✅ Test tickets cleaned up')
    }
  } catch (err: any) {
    console.error('   ❌ Error:', err.message)
    allGood = false
  }

  // Summary
  console.log('\n' + '='.repeat(60))
  if (allGood) {
    console.log('✨ All checks passed! Migration 008 is working correctly.')
    console.log('\nYour ticket system now supports:')
    console.log('  ✓ "deployed" status for production deployments')
    console.log('  ✓ "in_preview" status for branch previews')
    console.log('  ✓ Tracking current preview per project')
    console.log('  ✓ Deployment timestamps')
  } else {
    console.log('⚠️  Some checks failed. Please review the errors above.')
    console.log('\nYou may need to:')
    console.log('  1. Apply the migration manually via Supabase Dashboard')
    console.log('  2. Check for any database errors')
    console.log('  3. Verify your database permissions')
  }
  console.log('='.repeat(60) + '\n')

  process.exit(allGood ? 0 : 1)
}

verifyMigration()
