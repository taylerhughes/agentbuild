# Troubleshooting: No Deployment After Agent Completes

## Symptom
- Agent finishes successfully and creates a PR
- No deployment happens
- No preview URL shows in project dashboard
- Ticket doesn't have a "🚀 Deployed" badge

## Root Cause

The project hasn't been **provisioned** with AWS infrastructure yet. The agent workflow includes deployment steps, but they are skipped if the project doesn't have the required infrastructure.

### How the Agent Works

```
Agent starts
    ↓
Generate code with Claude
    ↓
Create branch and commit files
    ↓
Check: Does project have ecr_repo_uri? ◄─── THE CHECK
    │
    ├─ YES → Deploy branch preview
    │         Build with CodeBuild
    │         Run ECS task
    │         Create ALB rule
    │         Update ticket with preview_url
    │
    └─ NO → Skip deployment
              Log: "deployment_skipped"
              Continue to PR creation
    ↓
Create GitHub PR
    ↓
Done
```

The `ecr_repo_uri` field is only populated when `provisionProject()` is called, which sets up:
- ECR repository for Docker images
- Secrets Manager for environment variables
- CodeBuild project for builds
- ECS service for running containers
- ALB target group and listener rule for routing

## Solution

You need to provision the project with AWS infrastructure **before** running the agent.

### Step 1: Check Project Status

You can check if a project is provisioned by looking at the database:

```sql
SELECT slug, name, ecr_repo_uri, preview_url
FROM projects
WHERE slug = 'your-project-slug';
```

If `ecr_repo_uri` is `NULL`, the project is not provisioned.

### Step 2: Provision the Project

Run the provisioning script:

```bash
npm run provision <project-slug>
```

For example:
```bash
npm run provision my-app
```

This will:
1. Check if project exists
2. Confirm you want to provision
3. Create all AWS infrastructure (~10-15 minutes)
4. Update the project in the database
5. Output the preview URL

### Step 3: Run the Agent Again

After provisioning:
1. Go to the project backlog
2. Create a new ticket (or use an existing one)
3. Click "Start Agent"
4. Wait for the agent to complete (~10-15 minutes)
5. You should now see:
   - Preview URL in ticket
   - "🚀 Deployed" badge on ticket
   - Preview in project dashboard

## Verification

### Check if Project is Provisioned

```bash
# Using Supabase CLI
npx supabase db remote exec "SELECT slug, ecr_repo_uri IS NOT NULL as provisioned FROM projects WHERE slug = 'your-project';"
```

### Check Agent Logs

Look in the `agent_logs` table for your ticket:

```sql
SELECT action, details
FROM agent_logs
WHERE ticket_id = 'your-ticket-id'
ORDER BY created_at DESC;
```

If you see `deployment_skipped`, the project wasn't provisioned when the agent ran.

## Common Issues

### Issue 1: "Project already provisioned"
- You already ran `provisionProject()` for this project
- Check if `ecr_repo_uri` exists in database
- If yes, the agent should deploy on next run
- If no, there may have been an error - check CloudFormation/AWS console

### Issue 2: Agent creates PR but no deployment
- Project wasn't provisioned when agent ran
- Solution: Provision project and run agent again on a new ticket

### Issue 3: Provisioning fails
- Check AWS credentials are valid
- Ensure you have permissions to create resources
- Check AWS service quotas (ECR, ECS, ALB)
- Look at CloudFormation events in AWS console

### Issue 4: Deployment starts but build fails
- Check CodeBuild logs in AWS console
- Verify Dockerfile exists in repository
- Check Next.js config has `output: 'standalone'`
- Verify all dependencies in package.json

## Manual Provisioning (Advanced)

If you want to provision a project programmatically:

```typescript
import { provisionProject } from '@/lib/infra'

const result = await provisionProject({
  projectSlug: 'my-project',
  repoUrl: 'https://github.com/user/repo',
  githubToken: 'ghp_...',
  envVars: {
    NEXT_PUBLIC_SUPABASE_URL: '...',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: '...',
    NODE_ENV: 'production',
  },
})

// Update project in database
await supabase
  .from('projects')
  .update({
    ecr_repo_uri: result.ecrRepoUri,
    ecs_service_arn: result.ecsServiceArn,
    preview_url: result.previewUrl,
    codebuild_project_name: `forge-build-${projectSlug}`,
  })
  .eq('slug', projectSlug)
```

## Future Improvement

We should add automatic provisioning when a project is created, or show a clear UI indicator that the project needs to be provisioned before deployments will work.

Possible solutions:
1. **Auto-provision** - Automatically call `provisionProject()` when project is created
2. **UI indicator** - Show "⚠️ Not provisioned" badge in project dashboard
3. **Provision button** - Add "Provision Infrastructure" button in project settings
4. **Agent prompt** - Show modal before starting agent if project isn't provisioned
