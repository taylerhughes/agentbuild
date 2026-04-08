#!/usr/bin/env tsx

/**
 * Script to apply migration 009: Design System Insert Policies
 *
 * This adds RLS policies to allow authenticated users to insert/update
 * design systems, tokens, and components.
 */

import { createClient } from '@supabase/supabase-js'
import * as fs from 'fs'
import * as path from 'path'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase credentials')
  console.error('Please set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function applyMigration() {
  console.log('\n🚀 Applying migration 009: Design System Insert Policies')
  console.log('='.repeat(60))

  try {
    // Read the migration file
    const migrationPath = path.join(__dirname, '../supabase/migrations/009_design_system_insert_policies.sql')
    const migrationSQL = fs.readFileSync(migrationPath, 'utf-8')

    console.log('\n📄 Migration will add INSERT/UPDATE/DELETE policies for:')
    console.log('  • design_systems')
    console.log('  • design_tokens')
    console.log('  • design_system_components')

    // Note: We can't execute raw SQL through the JS client easily
    // User needs to apply via dashboard
    console.log('\n⚠️  Please apply this migration manually via Supabase Dashboard:')
    console.log('\n1. Go to: https://supabase.com/dashboard')
    console.log('2. Navigate to: SQL Editor')
    console.log('3. Copy and paste the migration SQL below:')
    console.log('\n' + '='.repeat(60))
    console.log(migrationSQL)
    console.log('='.repeat(60))

    console.log('\n✅ After applying, your design system extraction will work!')
    console.log('\nThe following operations will be allowed for authenticated users:')
    console.log('  ✓ Create design systems')
    console.log('  ✓ Create design tokens')
    console.log('  ✓ Create design system components')
    console.log('  ✓ Update any of the above')
    console.log('  ✓ Delete any of the above')

  } catch (error: any) {
    console.error('\n❌ Error:', error.message)
    process.exit(1)
  }
}

applyMigration()
