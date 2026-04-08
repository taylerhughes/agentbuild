# Forge

Agentic product building platform that lets you build software using AI agents.

## Setup

### Prerequisites

- Node.js 18+
- npm
- Supabase account
- GitHub OAuth App
- Anthropic API key

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

Required environment variables:
- `NEXT_PUBLIC_SUPABASE_URL` - Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Your Supabase anon/public key
- `SUPABASE_SERVICE_ROLE_KEY` - Your Supabase service role key
- `ANTHROPIC_API_KEY` - Your Anthropic API key
- `NEXT_PUBLIC_APP_URL` - Your app URL (http://localhost:3000 for local dev)

### 3. Set Up Supabase

1. Go to your Supabase project dashboard
2. Navigate to the SQL Editor
3. Run the migration files:
   - `supabase/migrations/001_phase_1_schema.sql`
   - `supabase/migrations/002_phase_2_prd_schema.sql`

### 4. Configure GitHub OAuth

1. Go to GitHub Settings > Developer settings > OAuth Apps
2. Create a new OAuth App with:
   - Homepage URL: `http://localhost:3000`
   - Authorization callback URL: `http://localhost:3000/auth/callback`
3. Copy the Client ID and Client Secret
4. In Supabase Dashboard:
   - Go to Authentication > Providers
   - Enable GitHub
   - Add your GitHub Client ID and Client Secret
   - Note: Make sure to request the `repo` and `user` scopes

### 5. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
app/
  actions/          - Server actions for auth, projects, PRDs, etc.
    auth.ts         - Authentication actions
    github-auth.ts  - GitHub OAuth actions
    projects.ts     - Project CRUD actions
    prds.ts         - PRD generation and management
  auth/             - Auth callback routes
  connect-github/   - GitHub OAuth connection page
  login/            - Login page
  signup/           - Signup page
  new/              - New project creation
  projects/         - Project routes
    page.tsx        - Projects dashboard
    [slug]/prd/     - PRD generation and editing
components/         - React components
  prd-generator.tsx - PRD generation workflow
  markdown-editor.tsx - Markdown editor with preview
lib/
  supabase/         - Supabase client utilities
  github.ts         - GitHub API helpers
  types/            - TypeScript type definitions
supabase/
  migrations/       - Database migration files
```

## Current Status

**Phase 1 - Complete ✓**
- Auth + Project creation
- Email/password authentication with Supabase
- GitHub OAuth integration
- Project creation with GitHub repo setup

**Phase 2 - Complete ✓**
- Product PRD generation with Claude
- Markdown editor with live preview
- PRD approval workflow
- Commit PRD to GitHub repository
- Version management for PRDs
- Projects dashboard

**Phase 3 - Next**
- Design system extraction from Figma
- Component generation

## Features

### Phase 1: Authentication & Project Setup
- Email/password authentication
- GitHub OAuth integration with token storage
- Create projects with automatic GitHub repository creation
- Projects dashboard

### Phase 2: PRD Generation
- AI-powered PRD generation using Claude Sonnet 4.5
- Markdown editor with live preview
- Edit and refine PRDs before committing
- Three-stage workflow: Draft → Approved → Committed
- Version management for PRDs
- Automatic commit to GitHub repository
- View committed PRDs on GitHub

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Auth + DB**: Supabase
- **Styling**: Tailwind CSS
- **AI**: Anthropic Claude API (claude-sonnet-4-5-20250929)
- **Markdown**: react-markdown
- **Background jobs**: Inngest (to be set up)
- **Git operations**: Octokit

## Usage

1. Sign up or log in to your account
2. Connect your GitHub account
3. Create a new project (automatically creates a private GitHub repo)
4. Navigate to the project's PRD page
5. Describe your product requirements and generate a PRD using Claude
6. Review and edit the generated PRD in the markdown editor
7. Approve the PRD when satisfied
8. Commit the PRD to your GitHub repository
