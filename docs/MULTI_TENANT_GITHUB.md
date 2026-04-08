# Multi-Tenant GitHub Integration

## Problem

The current GitHub authentication approach doesn't work for multi-tenant production:

### Current Setup Issues

1. **CodeStar Connections**
   - ❌ One connection per AWS account = single GitHub account
   - ❌ All users share same GitHub authentication
   - ❌ Can't access user-specific private repos

2. **GitHub Personal Access Tokens**
   - ❌ Broad scope (access to entire GitHub account)
   - ❌ Tokens expire and need manual refresh
   - ❌ Stored in Secrets Manager per project (security risk)
   - ❌ Users must manually generate and provide tokens

3. **Multi-Tenant Requirements**
   - ✅ Each user must authenticate with their own GitHub account
   - ✅ Each user can only deploy their own repositories
   - ✅ Tokens must refresh automatically
   - ✅ Fine-grained permissions per repository
   - ✅ Revokable access without changing code

## Solution: GitHub Apps

### Overview

**GitHub Apps** are the recommended way to integrate with GitHub in multi-tenant applications:

- OAuth-based authentication per user
- Fine-grained repository permissions
- Installation tokens that auto-refresh
- Proper access control and audit trail
- Revokable by users without code changes

### Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│ User Journey                                                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│ 1. User signs up → "Connect GitHub"                             │
│                                                                  │
│ 2. OAuth flow → Install "Forge" GitHub App                      │
│    - User selects which repos to grant access                   │
│    - Forge receives installation_id + access token              │
│                                                                  │
│ 3. Forge stores in database:                                    │
│    - users.github_installation_id                               │
│    - users.github_access_token (refreshable)                    │
│                                                                  │
│ 4. User creates project → Selects repo from their account       │
│                                                                  │
│ 5. Provisioning starts:                                         │
│    - Fetch user's GitHub installation token                     │
│    - Store in Secrets Manager for this project                  │
│    - CodeBuild clones using user's token                        │
│                                                                  │
│ 6. Builds use user's credentials:                               │
│    - User can only build repos they own                         │
│    - Token auto-refreshes via GitHub App                        │
│    - Access revokable in GitHub settings                        │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Implementation Steps

### Step 1: Create GitHub App

1. **Go to GitHub** → Settings → Developer settings → GitHub Apps → New GitHub App

2. **App Configuration:**
   ```
   Name: Forge (or your app name)
   Homepage URL: https://apt.build
   Callback URL: https://apt.build/api/auth/github/callback
   Setup URL: https://apt.build/connect-github
   Webhook URL: https://apt.build/api/webhooks/github (optional)

   Permissions:
   - Repository contents: Read
   - Repository metadata: Read
   - Commit statuses: Read & write (for build status)

   Where can this app be installed?
   - Any account (for multi-tenant)
   ```

3. **Save the credentials:**
   ```
   App ID: 123456
   Client ID: Iv1.abc123def456
   Client Secret: [generate and save]
   Private Key: [download .pem file]
   ```

### Step 2: Update Database Schema

Add GitHub App fields to users table:

```sql
-- Migration: add_github_app_fields

ALTER TABLE users
  ADD COLUMN github_installation_id TEXT,
  ADD COLUMN github_app_token TEXT,
  ADD COLUMN github_app_token_expires_at TIMESTAMPTZ;

-- Index for token refresh queries
CREATE INDEX idx_users_github_token_expiry
  ON users(github_app_token_expires_at)
  WHERE github_app_token_expires_at IS NOT NULL;
```

### Step 3: Implement OAuth Flow

**`app/api/auth/github/route.ts`** (OAuth initiation):
```typescript
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const userId = searchParams.get('user_id') // or from session

  // Store user_id in session/state for callback
  const state = Buffer.from(JSON.stringify({ userId })).toString('base64')

  const githubAppClientId = process.env.GITHUB_APP_CLIENT_ID!
  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/github/callback`

  const authUrl = new URL('https://github.com/apps/YOUR-APP-NAME/installations/new')
  authUrl.searchParams.set('state', state)

  return NextResponse.redirect(authUrl.toString())
}
```

**`app/api/auth/github/callback/route.ts`** (OAuth callback):
```typescript
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Octokit } from '@octokit/rest'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get('code')
  const installation_id = searchParams.get('installation_id')
  const state = searchParams.get('state')

  if (!code || !installation_id) {
    return NextResponse.redirect('/error?msg=github_auth_failed')
  }

  // Decode state to get user_id
  const { userId } = JSON.parse(Buffer.from(state!, 'base64').toString())

  // Exchange code for access token
  const response = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: process.env.GITHUB_APP_CLIENT_ID,
      client_secret: process.env.GITHUB_APP_CLIENT_SECRET,
      code,
    }),
  })

  const { access_token } = await response.json()

  // Store in database
  await supabase
    .from('users')
    .update({
      github_installation_id: installation_id,
      github_access_token: access_token,
      github_app_token_expires_at: new Date(Date.now() + 8 * 60 * 60 * 1000), // 8 hours
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)

  return NextResponse.redirect('/dashboard?github_connected=true')
}
```

### Step 4: Token Refresh Service

**`lib/github/tokens.ts`**:
```typescript
import { createClient } from '@supabase/supabase-js'
import { App } from '@octokit/app'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const app = new App({
  appId: process.env.GITHUB_APP_ID!,
  privateKey: process.env.GITHUB_APP_PRIVATE_KEY!,
})

export async function getValidGitHubToken(userId: string): Promise<string> {
  // Fetch user's GitHub credentials
  const { data: user } = await supabase
    .from('users')
    .select('github_installation_id, github_access_token, github_app_token_expires_at')
    .eq('id', userId)
    .single()

  if (!user?.github_installation_id) {
    throw new Error('User has not connected GitHub')
  }

  // Check if token is expired or about to expire (within 10 minutes)
  const expiresAt = new Date(user.github_app_token_expires_at)
  const expiresIn = expiresAt.getTime() - Date.now()

  if (expiresIn > 10 * 60 * 1000) {
    // Token still valid
    return user.github_access_token
  }

  // Token expired - generate new installation token
  const octokit = await app.getInstallationOctokit(
    parseInt(user.github_installation_id)
  )

  const { data: installation } = await octokit.rest.apps.createInstallationAccessToken({
    installation_id: parseInt(user.github_installation_id),
  })

  // Update database with new token
  await supabase
    .from('users')
    .update({
      github_access_token: installation.token,
      github_app_token_expires_at: new Date(installation.expires_at),
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)

  return installation.token
}

// Background job to refresh expiring tokens
export async function refreshExpiringTokens() {
  const tenMinutesFromNow = new Date(Date.now() + 10 * 60 * 1000)

  const { data: users } = await supabase
    .from('users')
    .select('id, github_installation_id')
    .lt('github_app_token_expires_at', tenMinutesFromNow.toISOString())
    .not('github_installation_id', 'is', null)

  for (const user of users || []) {
    try {
      await getValidGitHubToken(user.id)
      console.log(`Refreshed token for user ${user.id}`)
    } catch (error) {
      console.error(`Failed to refresh token for user ${user.id}:`, error)
    }
  }
}
```

### Step 5: Update Provisioning

**`lib/infra/aws.ts`** (update to use user's token):
```typescript
export async function provisionProject(params: {
  projectSlug: string
  repoUrl: string
  userId: string  // Add userId
  envVars: Record<string, string>
}) {
  const { projectSlug, repoUrl, userId, envVars } = params

  // Fetch user's GitHub token (refreshed if needed)
  const githubToken = await getValidGitHubToken(userId)

  // Rest of provisioning remains the same...
  // The token is now user-specific and auto-refreshed
}
```

**`inngest/functions/provision-project.ts`** (pass userId):
```typescript
const result = await step.run('provision-infrastructure', async () => {
  return await provisionProject({
    projectSlug: context.project.slug,
    repoUrl: context.project.github_repo_url!,
    userId: context.project.user_id,  // Pass user ID
    envVars: {
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      NODE_ENV: 'production',
    },
  })
})
```

### Step 6: Environment Variables

Add to `.env.local`:
```bash
# GitHub App credentials
GITHUB_APP_ID=123456
GITHUB_APP_CLIENT_ID=Iv1.abc123def456
GITHUB_APP_CLIENT_SECRET=your-client-secret
GITHUB_APP_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----"
```

### Step 7: Install Required Packages

```bash
npm install @octokit/app @octokit/rest
```

## Security Benefits

### Before (Current):
```
┌─────────────────────────────────────┐
│ Security Issues                     │
├─────────────────────────────────────┤
│ ❌ All users share GitHub auth      │
│ ❌ Broad token scope                │
│ ❌ Manual token refresh             │
│ ❌ Tokens in Secrets Manager        │
│ ❌ No per-repo permissions          │
└─────────────────────────────────────┘
```

### After (GitHub App):
```
┌─────────────────────────────────────┐
│ Security Improvements               │
├─────────────────────────────────────┤
│ ✅ Each user has own GitHub auth    │
│ ✅ Fine-grained repo permissions    │
│ ✅ Auto token refresh               │
│ ✅ Tokens in database (encrypted)   │
│ ✅ Per-repo access control          │
│ ✅ Revokable by user                │
│ ✅ Audit trail in GitHub            │
└─────────────────────────────────────┘
```

## Migration Plan

### Phase 1: Keep Current System (Development)
- Current token-based auth works for single-user dev
- Good for testing and MVP

### Phase 2: Implement GitHub App (Pre-Launch)
- Create GitHub App
- Implement OAuth flow
- Add token refresh service
- Test with multiple users

### Phase 3: Migrate Existing Users (Post-Launch)
- Show banner: "Connect GitHub for better security"
- Gradually migrate users to GitHub App
- Deprecate personal access token flow

### Phase 4: Enforce GitHub App (Production)
- Remove PAT fallback
- All new users must use GitHub App
- Existing users required to reconnect

## Testing

### Local Testing
1. Create a test GitHub App in your personal account
2. Set "Any account" for installation
3. Use ngrok for webhook URLs:
   ```bash
   ngrok http 3000
   # Use ngrok URL for callback: https://abc123.ngrok.io/api/auth/github/callback
   ```

### Multi-User Testing
1. Create 2+ test GitHub accounts
2. Each installs your GitHub App
3. Each creates a project with their own repo
4. Verify builds use correct credentials
5. Test token refresh (manually expire token)
6. Test revoking access (uninstall app)

## Monitoring

### Key Metrics
- GitHub API rate limits per installation
- Token refresh success rate
- OAuth flow completion rate
- Build failures due to auth issues

### Alerts
- Token refresh failures
- GitHub API rate limit approaching
- Installations with expired tokens
- Webhook delivery failures

## References

- [GitHub Apps Documentation](https://docs.github.com/en/apps)
- [GitHub OAuth Apps vs GitHub Apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/differences-between-github-apps-and-oauth-apps)
- [Octokit.js Documentation](https://github.com/octokit/octokit.js)
- [GitHub App Installation Flow](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app)
