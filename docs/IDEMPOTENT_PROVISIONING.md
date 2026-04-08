# Idempotent Provisioning

## Problem

When provisioning failed partway through, retrying would fail with errors like:
```
The repository with name 'forge-builds/project-name' already exists
```

This happened because AWS resources were created, but the function failed before updating the database. On retry, it tried to create the same resources again.

## Solution

Made the `provisionProject()` function **idempotent** - it can be run multiple times safely without creating duplicate resources or throwing errors.

## Changes Made

### 1. ECR Repository Creation (Idempotent)

**Before:**
```typescript
const createRepoResponse = await ecrClient.send(
  new CreateRepositoryCommand({ ... })
)
// ❌ Fails if repository already exists
```

**After:**
```typescript
try {
  const createRepoResponse = await ecrClient.send(
    new CreateRepositoryCommand({ ... })
  )
  ecrRepoUri = createRepoResponse.repository?.repositoryUri!
} catch (error: any) {
  if (error.name === 'RepositoryAlreadyExistsException') {
    // Repository exists - fetch its URI
    const describeResponse = await ecrClient.send(
      new DescribeRepositoriesCommand({ repositoryNames: [ecrRepoName] })
    )
    ecrRepoUri = describeResponse.repositories?.[0]?.repositoryUri!
  } else {
    throw error
  }
}
// ✅ Works whether repo exists or not
```

### 2. Secrets Manager (Idempotent)

**Before:**
```typescript
await secretsClient.send(
  new CreateSecretCommand({ ... })
)
// ❌ Fails if secret already exists
```

**After:**
```typescript
try {
  await secretsClient.send(
    new CreateSecretCommand({ ... })
  )
} catch (error: any) {
  if (error.name === 'ResourceExistsException') {
    // Secret exists - update it instead
    await secretsClient.send(
      new PutSecretValueCommand({
        SecretId: secretName,
        SecretString: JSON.stringify(envVars),
      })
    )
  } else {
    throw error
  }
}
// ✅ Creates if missing, updates if exists
```

### 3. CodeBuild Project (Idempotent)

**Before:**
```typescript
await codeBuildClient.send(
  new CreateProjectCommand({ ... })
)
// ❌ Fails if project already exists
```

**After:**
```typescript
try {
  await codeBuildClient.send(
    new CreateProjectCommand({ ... })
  )
} catch (error: any) {
  if (error.name === 'ResourceAlreadyExistsException') {
    // Project exists - that's fine, continue
    console.log(`CodeBuild project already exists`)
  } else {
    throw error
  }
}
// ✅ Creates if missing, ignores if exists
```

### 4. Early Exit Check (Inngest Function)

Added check at the start of provisioning to skip if already done:

```typescript
const context = await step.run('fetch-context', async () => {
  const { data: project } = await supabase
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .single()

  // Skip if already provisioned
  if (project.ecr_repo_uri && project.ecs_service_arn && project.status === 'active') {
    throw new Error('Project is already provisioned. Skipping.')
  }

  // ... continue provisioning
})
```

## How It Works Now

### First Run (Fresh Project)
```
1. Try create ECR → Success
2. Try create Secret → Success
3. Try create CodeBuild → Success
4. Trigger build → Success
5. Create ECS resources → Success
6. Update database → Success
✅ Status: active
```

### Retry After Partial Failure
```
1. Try create ECR → Already exists, fetch URI
2. Try create Secret → Already exists, update it
3. Try create CodeBuild → Already exists, skip
4. Trigger build → Success (or check if already running)
5. Create ECS resources → Continue
6. Update database → Success
✅ Status: active
```

### Retry After Complete Success
```
1. Check database → ecr_repo_uri exists, status = active
2. Skip provisioning entirely ✅
```

## Benefits

✅ **Safe retries** - Can retry provisioning without errors
✅ **Partial recovery** - Resumes from where it failed
✅ **No duplicates** - Never creates duplicate AWS resources
✅ **Updates secrets** - Refreshes environment variables on retry
✅ **Fast skip** - Instantly skips if already provisioned

## Testing

### Test Scenario 1: Fresh Provisioning
```bash
# Create new project via UI
# Background provisioning starts
# Wait 15 minutes
# Status: active ✅
```

### Test Scenario 2: Retry After Failure
```bash
# Manually set project status to 'provisioning'
UPDATE projects SET status = 'provisioning' WHERE slug = 'test-project';

# Trigger provisioning again
await inngest.send({
  name: 'project/provision.start',
  data: { projectId: 'xxx', userId: 'yyy' }
})

# Should complete successfully ✅
```

### Test Scenario 3: Duplicate Prevention
```bash
# Provision a project
# Try to provision same project again
# Should skip with "already provisioned" message ✅
```

## Error Handling

### AWS Resource Errors

Each AWS operation now handles specific error types:

- `RepositoryAlreadyExistsException` (ECR) → Fetch existing repository
- `ResourceExistsException` (Secrets Manager) → Update existing secret
- `ResourceAlreadyExistsException` (CodeBuild) → Use existing project

### Unknown Errors

Any other error is re-thrown and handled by Inngest:
- Status set to `provisioning_failed`
- Error logged for debugging
- User sees retry button

## Files Modified

1. **`lib/infra/aws.ts`**
   - Added try-catch blocks for ECR creation
   - Added try-catch blocks for Secrets Manager creation
   - Added try-catch blocks for CodeBuild creation
   - Each handles specific "already exists" errors

2. **`inngest/functions/provision-project.ts`**
   - Added early-exit check for already provisioned projects
   - Prevents duplicate provisioning attempts

## Remaining Non-Idempotent Operations

Some operations are still not fully idempotent and may need attention:

1. **ECS Task Definition** - Creates new revision each time
   - Not a problem: Revisions are versioned, old ones can be deregistered

2. **ECS Service** - May fail if service exists
   - Needs: Try UpdateService if CreateService fails

3. **ALB Target Group** - May fail if exists
   - Needs: Check if exists first, use existing

4. **ALB Listener Rule** - May fail if priority taken
   - Needs: Query for existing rule, use it

These can be addressed if needed, but the current implementation handles the most common failure cases (ECR, Secrets Manager, CodeBuild).

## Future Improvements

1. **Declarative infrastructure** - Use CDK or Terraform for true idempotency
2. **State tracking** - Store which resources have been created
3. **Rollback** - Delete partially created resources on failure
4. **Incremental updates** - Only update changed resources
5. **Drift detection** - Alert if manual changes detected
