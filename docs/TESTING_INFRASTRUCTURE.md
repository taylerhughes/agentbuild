# Testing Infrastructure

This guide explains how to test the AWS infrastructure provisioning end-to-end.

## Prerequisites

1. **AWS Infrastructure Deployed**: Run `terraform apply` in the `forge-infra/terraform` directory
2. **Environment Variables**: All AWS variables in `.env.local` (from terraform outputs)
3. **GitHub Token**: A GitHub personal access token with repo permissions
4. **GitHub Username**: Your GitHub username

## Running the Test

### 1. Set GitHub credentials

```bash
export GITHUB_TOKEN="your_github_personal_access_token"
export GITHUB_USERNAME="your_github_username"
```

### 2. Run the provisioning test

```bash
npm run test:provision
```

This script will:
1. Create a test GitHub repository named `forge-test-project`
2. Initialize it with Next.js template files (Dockerfile, next.config.js, etc.)
3. Call `provisionProject()` to set up AWS infrastructure:
   - ECR repository
   - Secrets Manager secret
   - CodeBuild project
   - Trigger initial build (this takes 5-10 minutes)
   - Create ECS task definition
   - Create ECS service
   - Create ALB target group
   - Create ALB listener rule
4. Output the preview URL where your app is deployed

### 3. Verify the deployment

The script will output a preview URL like:
```
https://forge-test-project.apt.build
```

Visit this URL to verify your test app is running.

You can also:
- Check the **CodeBuild console** to view build logs
- Check the **ECS console** to see the running service
- Check the **ALB console** to view the target group health

### 4. Clean up test resources

When you're done testing, clean up all resources:

```bash
npm run test:teardown
```

This will delete:
- The GitHub repository
- The ECR repository and all images
- The ECS service and task definitions
- The ALB target group and listener rule
- The Secrets Manager secret
- The CodeBuild project

## What the Test Validates

✅ **Template Files**: Verifies Dockerfile and next.config.js are valid
✅ **GitHub Integration**: Tests repository creation and file commits
✅ **CodeBuild**: Validates the build process completes successfully
✅ **Docker Build**: Ensures the Next.js app builds as a container
✅ **ECR**: Validates image is pushed successfully
✅ **ECS**: Verifies the service starts and runs
✅ **ALB**: Confirms routing works and the app is accessible
✅ **DNS**: Tests the subdomain routing (*.apt.build)

## Troubleshooting

### Build fails
- Check CodeBuild logs in the AWS console
- Verify the Dockerfile syntax is correct
- Ensure `next.config.mjs` has `output: 'standalone'`

### Service won't start
- Check ECS task logs in CloudWatch
- Verify the Docker image was pushed to ECR
- Check ECS task definition environment variables

### Can't access the URL
- Verify DNS is configured (nameservers pointing to Route 53)
- Check ALB target group health in AWS console
- Ensure security groups allow traffic on port 3000
- Give it a few minutes for DNS propagation

### GitHub API errors
- Verify your GITHUB_TOKEN has `repo` scope
- Check the token hasn't expired
- Ensure you have permission to create repositories

## Manual Cleanup (if test:teardown fails)

If the automated cleanup fails, manually delete these AWS resources:

1. **ECS Service**: `forge-cluster` → `forge-service-forge-test-project`
2. **Target Group**: `forge-tg-forge-test-project`
3. **ALB Listener Rule**: Check listener rules for `forge-test-project`
4. **Task Definitions**: Deregister all `forge-task-forge-test-project` revisions
5. **ECR Repository**: `forge-builds/forge-test-project`
6. **Secrets Manager**: `forge/forge-test-project/env`
7. **CodeBuild Project**: `forge-build-forge-test-project`
8. **Database Records**: Delete from `alb_rule_priorities` table

Then delete the GitHub repository manually.
