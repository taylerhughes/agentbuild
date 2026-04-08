import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const next = requestUrl.searchParams.get('next') ?? '/new'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      // Get the user to check if they have GitHub connected
      const { data: { user } } = await supabase.auth.getUser()

      if (user) {
        // Get the provider token (GitHub access token)
        const { data: { session } } = await supabase.auth.getSession()

        if (session?.provider_token) {
          // Store GitHub access token in users table
          await supabase
            .from('users')
            .upsert({
              id: user.id,
              email: user.email!,
              github_access_token: session.provider_token,
            })
        }
      }

      return NextResponse.redirect(new URL(next, requestUrl.origin))
    }
  }

  // Return the user to an error page with some instructions
  return NextResponse.redirect(new URL('/login?error=auth_failed', requestUrl.origin))
}
