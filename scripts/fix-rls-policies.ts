#!/usr/bin/env tsx

/**
 * Quick fix script to add missing RLS policies for design systems
 * This fixes the "row violates row-level security policy" errors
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

async function fixPolicies() {
  console.log('\n🔧 Fixing RLS policies for design systems...\n')

  const policies = [
    // Design Systems
    `CREATE POLICY "Authenticated users can create design systems" ON public.design_systems FOR INSERT TO authenticated WITH CHECK (true);`,
    `CREATE POLICY "Authenticated users can update design systems" ON public.design_systems FOR UPDATE TO authenticated USING (true) WITH CHECK (true);`,
    `CREATE POLICY "Authenticated users can delete design systems" ON public.design_systems FOR DELETE TO authenticated USING (true);`,

    // Design Tokens
    `CREATE POLICY "Authenticated users can create design tokens" ON public.design_tokens FOR INSERT TO authenticated WITH CHECK (true);`,
    `CREATE POLICY "Authenticated users can update design tokens" ON public.design_tokens FOR UPDATE TO authenticated USING (true) WITH CHECK (true);`,
    `CREATE POLICY "Authenticated users can delete design tokens" ON public.design_tokens FOR DELETE TO authenticated USING (true);`,

    // Design System Components
    `CREATE POLICY "Authenticated users can create components" ON public.design_system_components FOR INSERT TO authenticated WITH CHECK (true);`,
    `CREATE POLICY "Authenticated users can update components" ON public.design_system_components FOR UPDATE TO authenticated USING (true) WITH CHECK (true);`,
    `CREATE POLICY "Authenticated users can delete components" ON public.design_system_components FOR DELETE TO authenticated USING (true);`,
  ]

  console.log('Applying policies via SQL...\n')
  console.log('Please run these SQL statements in your Supabase Dashboard SQL Editor:\n')
  console.log('=' .repeat(70))
  policies.forEach(policy => {
    console.log(policy)
  })
  console.log('=' .repeat(70))

  console.log('\nAlternatively, copy the migration file:')
  console.log('  File: supabase/migrations/009_design_system_insert_policies.sql')
  console.log('  Location: Supabase Dashboard → SQL Editor\n')
}

fixPolicies()
