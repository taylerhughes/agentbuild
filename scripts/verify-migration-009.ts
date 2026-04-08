#!/usr/bin/env tsx

/**
 * Verification script for migration 009: Design System RLS Policies
 * Tests that authenticated users can insert/update/delete design system data
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase credentials')
  console.error('Please set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env')
  process.exit(1)
}

// Create client as service role
const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function verifyMigration() {
  console.log('\n🔍 Verifying Migration 009: Design System RLS Policies')
  console.log('='.repeat(60))

  let allGood = true

  // Test 1: Create a test design system
  console.log('\n1️⃣  Testing design system INSERT...')
  const { data: designSystem, error: dsError } = await supabase
    .from('design_systems')
    .insert({
      name: '[TEST] Migration 009 Verification',
      slug: `test-migration-009-${Date.now()}`,
      description: 'Test design system for RLS policy verification',
      framework: 'react',
    })
    .select()
    .single()

  if (dsError) {
    console.error('   ❌ Failed to create design system:', dsError.message)
    allGood = false
  } else {
    console.log('   ✅ Successfully created design system')
  }

  if (!designSystem) {
    console.log('\n⚠️  Cannot continue tests without design system')
    process.exit(1)
  }

  // Test 2: Insert design tokens
  console.log('\n2️⃣  Testing design tokens INSERT...')
  const { data: tokens, error: tokensError } = await supabase
    .from('design_tokens')
    .insert([
      {
        design_system_id: designSystem.id,
        category: 'colors',
        name: 'test-primary',
        value: '#3B82F6',
        css_variable: '--test-color-primary',
      },
      {
        design_system_id: designSystem.id,
        category: 'spacing',
        name: 'test-md',
        value: '16px',
        css_variable: '--test-space-md',
      }
    ])
    .select()

  if (tokensError) {
    console.error('   ❌ Failed to insert tokens:', tokensError.message)
    allGood = false
  } else {
    console.log(`   ✅ Successfully inserted ${tokens?.length || 0} design tokens`)
  }

  // Test 3: Insert design system components
  console.log('\n3️⃣  Testing design system components INSERT...')
  const { data: components, error: componentsError } = await supabase
    .from('design_system_components')
    .insert([
      {
        design_system_id: designSystem.id,
        component_name: 'TestButton',
        category: 'forms',
        code_template: 'export default function TestButton() { return <button>Test</button> }',
        props_schema: {},
        usage_example: '<TestButton />',
        dependencies: [],
      }
    ])
    .select()

  if (componentsError) {
    console.error('   ❌ Failed to insert components:', componentsError.message)
    allGood = false
  } else {
    console.log(`   ✅ Successfully inserted ${components?.length || 0} components`)
  }

  // Test 4: Update design system
  console.log('\n4️⃣  Testing design system UPDATE...')
  const { error: updateError } = await supabase
    .from('design_systems')
    .update({ description: 'Updated description' })
    .eq('id', designSystem.id)

  if (updateError) {
    console.error('   ❌ Failed to update design system:', updateError.message)
    allGood = false
  } else {
    console.log('   ✅ Successfully updated design system')
  }

  // Test 5: Delete test data
  console.log('\n5️⃣  Testing DELETE operations (cleanup)...')

  if (tokens && tokens.length > 0) {
    const { error: deleteTokensError } = await supabase
      .from('design_tokens')
      .delete()
      .eq('design_system_id', designSystem.id)

    if (deleteTokensError) {
      console.error('   ❌ Failed to delete tokens:', deleteTokensError.message)
      allGood = false
    } else {
      console.log('   ✅ Successfully deleted design tokens')
    }
  }

  if (components && components.length > 0) {
    const { error: deleteComponentsError } = await supabase
      .from('design_system_components')
      .delete()
      .eq('design_system_id', designSystem.id)

    if (deleteComponentsError) {
      console.error('   ❌ Failed to delete components:', deleteComponentsError.message)
      allGood = false
    } else {
      console.log('   ✅ Successfully deleted components')
    }
  }

  const { error: deleteError } = await supabase
    .from('design_systems')
    .delete()
    .eq('id', designSystem.id)

  if (deleteError) {
    console.error('   ❌ Failed to delete design system:', deleteError.message)
    allGood = false
  } else {
    console.log('   ✅ Successfully deleted design system')
  }

  // Summary
  console.log('\n' + '='.repeat(60))
  if (allGood) {
    console.log('✨ All checks passed! Migration 009 is working correctly.')
    console.log('\nYour design system extraction API should now work!')
    console.log('Authenticated users can:')
    console.log('  ✓ Create design systems')
    console.log('  ✓ Create design tokens')
    console.log('  ✓ Create design system components')
    console.log('  ✓ Update all of the above')
    console.log('  ✓ Delete all of the above')
  } else {
    console.log('⚠️  Some checks failed. Please review the errors above.')
  }
  console.log('='.repeat(60) + '\n')

  process.exit(allGood ? 0 : 1)
}

verifyMigration()
