# Automatic Background Provisioning

## Overview
New projects are now automatically provisioned with AWS infrastructure in the background when they're created. Users don't have to wait - they can continue working while provisioning happens asynchronously.

## How It Works

### Project Creation Flow

```
User creates project
    ↓
1. Create GitHub repository
    ↓
2. Initialize Next.js template files
    ↓
3. Save project to database (status: 'onboarding')
    ↓
4. Trigger Inngest event: project/provision.start ◄─── NEW
    ↓
5. Redirect user to PRD page (instant!)
    ↓

[Background - Inngest Worker]
    ↓
6. Fetch project and GitHub token
    ↓
7. Update status to 'provisioning'
    ↓
8. Call provisionProject() (~10-15 minutes)
   - Create ECR repository
   - Create Secrets Manager secret
   - Create CodeBuild project
   - Trigger first build
   - Create ECS task definition and service
   - Create ALB target group and listener rule
    ↓
9. Update project with infrastructure details
   - ecr_repo_uri
   - ecs_service_arn
   - preview_url
   - codebuild_project_name
    ↓
10. Update status to 'active'
    ↓
Done! Agent can now deploy tickets.
```

## Project Status States

Projects now have 5 possible statuses:

1. **`onboarding`** - Project created, provisioning not started yet
2. **`provisioning`** - AWS infrastructure being created (10-15 min)
3. **`active`** - Fully provisioned and ready for deployments
4. **`provisioning_failed`** - Infrastructure setup failed
5. **`paused`** - Project inactive (existing state)

## UI Updates

### Project Dashboard

The dashboard now shows different states:

**During Provisioning:**
```
┌─────────────────────────────────────────┐
│  🔄 Setting Up Infrastructure           │
│                                         │
│  We're provisioning AWS infrastructure  │
│  for your project. This takes about     │
│  10-15 minutes.                         │
│                                         │
│  🔨 Creating ECR, ECS, ALB, and         │
│     CodeBuild resources...              │
│                                         │
│  Feel free to continue working!         │
└─────────────────────────────────────────┘
```

**If Provisioning Fails:**
```
┌─────────────────────────────────────────┐
│  ⚠️ Provisioning Failed                 │
│                                         │
│  There was an error setting up AWS      │
│  infrastructure. Please check your AWS  │
│  credentials and try again.             │
│                                         │
│       [Retry Provisioning]              │
└─────────────────────────────────────────┘
```

**After Provisioning Complete:**
```
┌─────────────────────────────────────────┐
│  [main ▼] [Refresh]                     │
│  ┌────────────────────────────────────┐ │
│  │ iframe: https://my-app.apt.build   │ │
│  │                                    │ │
│  └────────────────────────────────────┘ │
│                                         │
│  Deployments: main (Running)            │
└─────────────────────────────────────────┘
```

## Files Created/Modified

### New Files
1. `inngest/functions/provision-project.ts` - Background provisioning function
2. `supabase/migrations/007_provisioning_status.sql` - Add provisioning statuses
3. `docs/AUTO_PROVISIONING.md` - This document

### Modified Files
1. `app/actions/projects.ts` - Trigger provisioning event after project creation
2. `app/api/inngest/route.ts` - Register provisioning function
3. `components/project-dashboard-client.tsx` - Show provisioning progress
4. `app/projects/[slug]/page.tsx` - Pass project status to dashboard

## Benefits

✅ **Instant project creation** - No waiting for user
✅ **Background processing** - Uses Inngest for reliable async execution
✅ **Clear feedback** - Users see provisioning progress
✅ **Automatic** - No manual steps required
✅ **Resilient** - Handles errors gracefully

## Error Handling

If provisioning fails:
1. Project status is set to `provisioning_failed`
2. Dashboard shows error message with retry button
3. Error is logged for debugging
4. User can retry provisioning manually

## Testing

### Test New Project Creation

1. Create a new project via the UI
2. You'll be redirected to PRD page immediately
3. Go to project dashboard
4. You should see "Setting Up Infrastructure" message
5. Wait 10-15 minutes
6. Dashboard will automatically show the preview iframe

### Test with Inngest Dev

Start Inngest dev server to see the provisioning job:

```bash
npx inngest-cli@latest dev
```

Visit http://localhost:8288 to watch the provisioning function execute in real-time.

### Check Provisioning Status

Query the database:

```sql
SELECT slug, name, status, ecr_repo_uri, preview_url
FROM projects
WHERE user_id = 'your-user-id'
ORDER BY created_at DESC;
```

## Migration Path

### For Existing Projects

Old projects (status = 'onboarding' or 'active' but no ecr_repo_uri) need to be provisioned manually:

```bash
npm run provision <project-slug>
```

Or trigger it via Inngest:

```typescript
await inngest.send({
  name: 'project/provision.start',
  data: {
    projectId: 'project-uuid',
    userId: 'user-uuid',
  },
})
```

### Database Migration

Run the migration to add new statuses:

```bash
npx supabase db push
```

This adds `provisioning` and `provisioning_failed` to the `project_status` enum.

## Future Improvements

1. **Real-time updates** - Use Supabase Realtime to update dashboard live
2. **Progress tracking** - Show detailed progress (ECR created, ECS starting, etc.)
3. **Email notification** - Send email when provisioning completes
4. **Webhook support** - Allow external systems to be notified
5. **Retry logic** - Automatic retry on transient failures
6. **Cost estimation** - Show estimated monthly cost before provisioning

## Monitoring

### Check Provisioning Jobs

In Inngest dashboard:
1. Go to http://localhost:8288 (dev) or your production Inngest URL
2. Look for `provision-project-background` function
3. Check recent executions
4. View logs and errors

### CloudWatch Metrics

Monitor AWS resource creation:
- ECR repository creation
- ECS service deployment
- ALB target group health
- CodeBuild execution

### Database Queries

Find projects by status:

```sql
-- Provisioning right now
SELECT * FROM projects WHERE status = 'provisioning';

-- Failed to provision
SELECT * FROM projects WHERE status = 'provisioning_failed';

-- Successfully provisioned
SELECT * FROM projects
WHERE status = 'active' AND ecr_repo_uri IS NOT NULL;

-- Need manual provisioning
SELECT * FROM projects
WHERE status IN ('onboarding', 'active')
AND ecr_repo_uri IS NULL;
```
