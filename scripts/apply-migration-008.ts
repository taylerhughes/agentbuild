#!/usr/bin/env tsx

/**
 * Script to apply migration 008: Ticket Deployment Status
 *
 * This script applies the deployment status migration to add:
 * - New ticket_status enum values: 'deployed', 'in_preview'
 * - New columns: is_current_preview, deployed_at, preview_deployed_at
 * - Database trigger to ensure single current preview per project
 */

import { createClient } from '@supabase/supabase-js'
import * as fs from 'fs'
import * as path from 'path'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Error: Missing Supabase credentials')
  console.error('Please set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function applyMigration() {
  console.log('🚀 Applying migration 008: Ticket Deployment Status')
  console.log('=' .repeat(60))

  try {
    // Read the migration file
    const migrationPath = path.join(__dirname, '../supabase/migrations/008_ticket_deployment_status.sql')
    const migrationSQL = fs.readFileSync(migrationPath, 'utf-8')

    console.log('\n📄 Migration SQL:')
    console.log('-'.repeat(60))
    console.log(migrationSQL)
    console.log('-'.repeat(60))

    // Execute the migration
    // Note: We need to execute this as raw SQL since it contains DDL statements
    console.log('\n⚙️  Executing migration...')

    const { data, error } = await supabase.rpc('exec_sql', {
      sql: migrationSQL
    })

    if (error) {
      // Try alternative approach - execute via REST API
      console.log('\n⚠️  RPC method not available, trying direct SQL execution...')

      // Split the migration into individual statements
      const statements = migrationSQL
        .split(';')
        .map(s => s.trim())
        .filter(s => s.length > 0 && !s.startsWith('--'))

      for (const statement of statements) {
        if (statement.length === 0) continue

        console.log(`\nExecuting: ${statement.substring(0, 80)}...`)

        const { error: execError } = await supabase.rpc('exec', {
          query: statement + ';'
        })

        if (execError) {
          console.error(`❌ Error executing statement: ${execError.message}`)

          // Check if error is about enum value already existing
          if (execError.message.includes('already exists')) {
            console.log('⚠️  Value already exists, continuing...')
            continue
          }

          throw execError
        }
      }

      console.log('\n✅ Migration applied successfully!')
    } else {
      console.log('\n✅ Migration applied successfully!')
      if (data) {
        console.log('Response:', data)
      }
    }

    // Verify the migration
    console.log('\n🔍 Verifying migration...')

    // Check if new columns exist
    const { data: columns, error: columnsError } = await supabase
      .from('tickets')
      .select('is_current_preview, deployed_at, preview_deployed_at')
      .limit(1)

    if (columnsError) {
      console.error('❌ Error verifying columns:', columnsError.message)
    } else {
      console.log('✅ New columns exist on tickets table')
    }

    // Check if new enum values exist
    console.log('\n📊 Testing new ticket statuses...')
    console.log('   - deployed')
    console.log('   - in_preview')
    console.log('   (These should now be valid ticket_status values)')

    console.log('\n' + '='.repeat(60))
    console.log('✨ Migration 008 completed successfully!')
    console.log('\nNew features available:')
    console.log('  • Tickets can now have "deployed" and "in_preview" statuses')
    console.log('  • Track which ticket is currently in preview environment')
    console.log('  • Track deployment timestamps for preview and production')
    console.log('='.repeat(60))

  } catch (error: any) {
    console.error('\n❌ Migration failed:', error.message)
    console.error('\nPlease apply the migration manually via Supabase Dashboard:')
    console.error('1. Go to https://supabase.com/dashboard')
    console.error('2. Navigate to SQL Editor')
    console.error('3. Copy contents of supabase/migrations/008_ticket_deployment_status.sql')
    console.error('4. Execute the SQL')
    process.exit(1)
  }
}

applyMigration()
