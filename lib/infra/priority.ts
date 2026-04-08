// ALB listener rule priority management
// ALB requires unique integer priorities per listener
// We manage these in Supabase to avoid conflicts

import { createClient } from '@/lib/supabase/server'

const PRIORITY_START = 100 // Reserve 1-99 for manual/reserved rules

export async function getNextPriority(): Promise<number> {
  const supabase = await createClient()

  // Get the maximum priority
  const { data, error } = await supabase
    .from('alb_rule_priorities')
    .select('priority')
    .order('priority', { ascending: false })
    .limit(1)
    .single()

  if (error && error.code !== 'PGRST116') {
    // PGRST116 = no rows returned
    throw new Error(`Failed to get next priority: ${error.message}`)
  }

  // If no priorities exist, start at PRIORITY_START
  if (!data) {
    return PRIORITY_START
  }

  return data.priority + 1
}

export async function reservePriority(params: {
  ruleArn: string
  priority: number
  projectSlug: string
  type: 'main' | 'branch' | 'custom_domain'
}): Promise<void> {
  const supabase = await createClient()

  const { error } = await supabase.from('alb_rule_priorities').insert({
    rule_arn: params.ruleArn,
    priority: params.priority,
    project_slug: params.projectSlug,
    type: params.type,
  })

  if (error) {
    throw new Error(`Failed to reserve priority: ${error.message}`)
  }
}

export async function releasePriority(ruleArn: string): Promise<void> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('alb_rule_priorities')
    .delete()
    .eq('rule_arn', ruleArn)

  if (error) {
    throw new Error(`Failed to release priority: ${error.message}`)
  }
}

export async function getPriorityByRuleArn(ruleArn: string): Promise<number | null> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('alb_rule_priorities')
    .select('priority')
    .eq('rule_arn', ruleArn)
    .single()

  if (error && error.code !== 'PGRST116') {
    throw new Error(`Failed to get priority: ${error.message}`)
  }

  return data?.priority ?? null
}
