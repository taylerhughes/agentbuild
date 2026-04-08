# Step 5: Inngest Integration - Implementation Summary

## Overview
Step 5 integrates the AWS infrastructure with the Inngest-powered autonomous ticket agent. Now when the agent creates code for a ticket, it automatically builds and deploys a preview environment, making it immediately testable.

## What Was Implemented

### 1. Autonomous Ticket Agent Updates (`inngest/functions/autonomous-ticket-agent.ts`)

Added three new steps to the agent workflow after code is committed:

#### **Step 6: Deploy Branch Preview**
- Checks if project has been provisioned (`ecr_repo_uri` exists)
- If not provisioned, logs a skip message and continues without deployment
- If provisioned, calls `deployBranch()` to:
  - Trigger CodeBuild to build the branch
  - Create a standalone ECS task for the branch
  - Create an ALB target group and routing rule
  - Generate a preview URL like `https://ticket-abc123.apt.build`
- Updates ticket status to `building`
- Logs deployment start details (build ID, task ARN, preview URL)
- Gracefully handles deployment failures without breaking the PR flow

#### **Step 6b: Wait for Build**
- Calls `waitForBuild()` to poll CodeBuild status
- 15-minute timeout for build completion
- Updates ticket status to `deploying` while waiting
- On success:
  - Logs build duration and success
  - Updates ticket with `preview_url` and `build_id`
  - Changes status to `creating_pr`
- On failure:
  - Logs build error details
  - Still continues to create PR (deployment is non-blocking)

#### **Step 7: Create Pull Request** (Updated)
- PR body now includes preview deployment section if deployment succeeded
- Shows clickable preview URL
- Indicates the branch is ready for testing

### 2. Agent Status Flow

The ticket `agent_status` field now progresses through:

1. `generating` - Claude is generating code
2. `creating_pr` - Creating branch and committing files
3. `building` - CodeBuild is building Docker image
4. `deploying` - ECS task is starting
5. `creating_pr` - Creating GitHub pull request
6. `completed` - All done, PR created

### 3. Database Updates

Tickets now store additional deployment information:
- `preview_url` - The branch preview URL (e.g., `https://ticket-abc123.apt.build`)
- `build_id` - The CodeBuild build ID for tracking

Agent logs now track new actions:
- `deployment_skipped` - Project not provisioned yet
- `deployment_started` - Branch deployment initiated
- `deployment_failed` - Deployment failed but agent continues
- `build_succeeded` - Build completed successfully
- `build_failed` - Build failed with error details
- `build_wait_failed` - Timeout or error waiting for build

## How It Works

### Complete Agent Flow (with Step 5)

```
User creates ticket and starts agent
    ↓
1. Fetch context (ticket, project, PRD, design system)
    ↓
2. Analyze codebase structure
    ↓
3. Generate code with Claude Sonnet 4.5
    ↓
4. Create feature branch (agent/ticket-xxx-title)
    ↓
5. Commit all generated files to branch
    ↓
6. Deploy branch preview (NEW)
   - Trigger CodeBuild build
   - Create ECS task
   - Create ALB routing rule
   - Generate preview URL
    ↓
6b. Wait for build to complete (NEW)
   - Poll CodeBuild status
   - Update ticket with preview URL
   - Handle success/failure gracefully
    ↓
7. Create GitHub pull request
   - Include preview URL in PR body
   - Link to ticket
   - List changed files
    ↓
8. Update ticket with PR URL
    ↓
9. Auto-merge if enabled (optional)
```

### Branch Deployment Architecture

When a branch is deployed:

1. **CodeBuild** builds the branch code into a Docker image
   - Image tag: `branch-{branchSlug}`
   - Stored in ECR: `{ecrRepoUri}:branch-{branchSlug}`

2. **ECS Task** runs as a standalone task (not a service)
   - Task definition: `forge-task-{projectSlug}-branch`
   - Uses Fargate launch type
   - Runs in private subnet with NAT Gateway for outbound
   - Gets a private IP address

3. **ALB Target Group** created for the branch
   - Name: `forge-tg-{projectSlug}-{branchSlug}`
   - Health check on `/` endpoint
   - Registers the ECS task's private IP

4. **ALB Listener Rule** routes traffic to the branch
   - Host header condition: `{branchSlug}.{baseDomain}`
   - Priority: Managed by database to avoid conflicts
   - Forwards to the branch's target group

5. **Preview URL** is accessible at:
   - `https://{branchSlug}.apt.build`
   - SSL via the wildcard certificate
   - Routes through the ALB to the ECS task

### Error Handling

The implementation includes comprehensive error handling:

**Deployment Failures:**
- If `deployBranch()` fails, the agent logs the error and continues
- PR is still created, but without preview URL
- User can manually investigate and retry deployment

**Build Failures:**
- If CodeBuild build fails, the agent logs the failure details
- PR is still created with a note about build failure
- User can check CodeBuild logs to debug

**Build Timeout:**
- If build takes longer than 15 minutes, the agent continues
- PR is created without preview URL
- User can check build status in AWS console

This ensures the agent never gets stuck and always produces a PR, even if deployment fails.

## Environment Variables

The agent passes these environment variables to deployed branches:

```typescript
{
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  NODE_ENV: 'production',
}
```

Additional environment variables can be added based on project needs.

## Agent Logs

The agent logs every step to the `agent_logs` table for debugging:

```sql
SELECT action, details, created_at
FROM agent_logs
WHERE ticket_id = 'xxx'
ORDER BY created_at DESC;
```

Common log actions:
- `started` - Agent began processing ticket
- `code_generated` - Claude generated code
- `committing_files` - Committing to GitHub
- `deployment_started` - Branch deployment initiated
- `build_succeeded` / `build_failed` - Build result
- `pr_created` - Pull request created
- `failed` - Agent encountered fatal error

## Testing the Integration

To test the complete flow:

### Prerequisites
1. AWS infrastructure deployed (Step 1-4 complete)
2. Project provisioned with `provisionProject()`
3. Inngest dev server running

### Test Steps

1. **Start Inngest dev server:**
```bash
npx inngest-cli@latest dev
```

2. **Create a test ticket:**
   - Go to your project in Forge
   - Create a new ticket with a simple feature request
   - Example: "Add a footer with copyright text"

3. **Start the agent:**
   - Click "Start Agent" on the ticket
   - The agent will emit the `ticket/agent.start` event

4. **Watch the progress:**
   - Monitor the Inngest UI at `http://localhost:8288`
   - Watch each step execute
   - See logs in real-time

5. **Check the results:**
   - After ~10-15 minutes, check the ticket page
   - You should see:
     - `preview_url` populated
     - `github_pr_url` populated
     - Status = `in_review`
   - Visit the preview URL to see the deployed feature
   - Check the GitHub PR for code changes

### Expected Timeline

- Code generation: ~30-60 seconds
- File commits: ~5-10 seconds
- CodeBuild: ~5-10 minutes (first build is slower)
- ECS task startup: ~1-2 minutes
- PR creation: ~5 seconds
- **Total: ~10-15 minutes**

Subsequent builds are faster due to Docker layer caching.

## What This Enables

✅ **Instant preview environments** - Every ticket gets a live deployment
✅ **No manual deployment** - Agent handles everything automatically
✅ **Easy testing** - Preview URL is immediately accessible
✅ **Branch isolation** - Each ticket has its own URL and environment
✅ **Parallel development** - Multiple tickets can have active previews
✅ **Fast iteration** - See changes live without merging to main

## Known Limitations

1. **First build is slow** (~10 minutes)
   - No caching on first build
   - Future: Implement build caching

2. **Branch tasks run indefinitely**
   - No automatic sleep/wake yet
   - Covered in Step 7 (sleep/wake)

3. **No automatic cleanup**
   - Branch deployments persist until manually torn down
   - Should implement auto-cleanup after PR merge

4. **Fixed environment variables**
   - Currently hardcoded in agent
   - Future: Pull from project settings

5. **No build artifact caching**
   - Each build installs dependencies from scratch
   - Future: Use CodeBuild caching

## Files Changed

### Modified
- `inngest/functions/autonomous-ticket-agent.ts`
  - Added Step 6: Deploy branch preview
  - Added Step 6b: Wait for build
  - Updated Step 7: Include preview URL in PR
  - Updated error handling for deployment failures

### Created
- `docs/STEP5_SUMMARY.md` - This document

## Next Steps

With Step 5 complete, the agent now provides instant preview environments for every ticket. Next steps:

- **Step 6**: Custom domain support - Allow users to add custom domains
- **Step 7**: Sleep/wake functionality - Automatically pause idle deployments to save costs
- **Future**: Build caching - Speed up subsequent builds
- **Future**: Auto-cleanup - Teardown branch deployments after PR merge

## Troubleshooting

### "Project not yet provisioned"
- The agent skips deployment if `ecr_repo_uri` is null
- Run `provisionProject()` for the project first
- See `docs/TESTING_INFRASTRUCTURE.md` for testing provisioning

### Build fails with "No Dockerfile found"
- Ensure project has been initialized with template files
- Check that `Dockerfile` exists in repository root
- Verify the branch has the latest template files

### Preview URL returns 502 Bad Gateway
- ECS task may still be starting (takes 1-2 minutes)
- Check target group health in ALB console
- Verify security groups allow traffic on port 3000

### Build succeeds but task won't start
- Check ECS task logs in CloudWatch
- Verify the Docker image was pushed to ECR
- Check task definition has correct environment variables

### Agent gets stuck in "building" status
- Check CodeBuild console for build logs
- Build may have timed out (15 min limit)
- Manually check build status and restart if needed
