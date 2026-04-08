import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { ConnectGithubButton } from '@/components/connect-github-button'

export default async function ConnectGithubPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Check if user already has GitHub connected
  const { data: profile } = await supabase
    .from('users')
    .select('github_access_token')
    .eq('id', user.id)
    .single()

  if (profile?.github_access_token) {
    redirect('/new')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8 p-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-gray-900">
            Connect GitHub
          </h2>
          <p className="mt-4 text-gray-600">
            Forge needs access to your GitHub account to create repositories and manage your projects.
          </p>
        </div>

        <div className="mt-8 space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="text-sm font-medium text-blue-900 mb-2">
              What we'll use GitHub for:
            </h3>
            <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
              <li>Create private repositories for your projects</li>
              <li>Commit code changes made by AI agents</li>
              <li>Create pull requests for your review</li>
              <li>Manage branches and deployments</li>
            </ul>
          </div>

          <ConnectGithubButton />

          <p className="text-xs text-center text-gray-500">
            You can disconnect GitHub at any time from your settings
          </p>
        </div>
      </div>
    </div>
  )
}
