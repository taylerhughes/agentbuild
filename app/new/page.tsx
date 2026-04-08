import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import NewProjectClient from './new-project-client'

export default async function NewProjectPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Check if user has GitHub connected
  const { data: profile } = await supabase
    .from('users')
    .select('github_access_token')
    .eq('id', user.id)
    .single()

  if (!profile?.github_access_token) {
    redirect('/connect-github')
  }

  return <NewProjectClient userName={user.user_metadata?.name || user.email?.split('@')[0] || 'there'} />
}
