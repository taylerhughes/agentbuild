# AWS CodeStar Connections Setup

## Overview

For production deployments, Forge uses **AWS CodeStar Connections** to securely connect CodeBuild to GitHub. This is more secure and robust than using GitHub tokens directly.

## Current vs Recommended Setup

### Development (Current)
- ✅ Works out of the box
- ✅ No AWS console setup needed
- ❌ GitHub token stored in Secrets Manager
- ❌ Token has broad access to entire GitHub account
- ❌ Tokens expire and need rotation
- ❌ Less secure

### Production (Recommended)
- ✅ OAuth-based connection managed by AWS
- ✅ Fine-grained repository permissions
- ✅ AWS handles token refresh automatically
- ✅ Better audit trail in CloudTrail
- ✅ One-time setup for all projects
- ✅ More secure - tokens never exposed
- ⚠️ Requires one-time AWS console setup

## Setup Instructions

### Step 1: Create CodeStar Connection

1. **Open AWS Console** → Navigate to CodeBuild → Settings → Connections
2. **Click "Create connection"**
3. **Select "GitHub"** as the provider
4. **Name your connection** (e.g., "forge-github-connection")
5. **Click "Connect to GitHub"** and authorize AWS in the GitHub OAuth flow
6. **Select which repositories** to grant access (you can select all or specific repos)
7. **Complete the connection** - you'll get an ARN like:
   ```
   arn:aws:codestar-connections:us-east-1:123456789012:connection/abc123def456
   ```

### Step 2: Update IAM Role Permissions

Add the CodeStar connection to your CodeBuild IAM role:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "codestar-connections:UseConnection"
      ],
      "Resource": "arn:aws:codestar-connections:us-east-1:123456789012:connection/*"
    }
  ]
}
```

### Step 3: Configure Environment Variable

Add the CodeStar Connection ARN to your environment variables:

**.env.local:**
```bash
AWS_CODESTAR_CONNECTION_ARN=arn:aws:codestar-connections:us-east-1:123456789012:connection/abc123def456
```

That's it! The Forge provisioning code will automatically detect the CodeStar connection and use it instead of GitHub tokens.

## How It Works

### Without CodeStar (Development)
```
┌─────────────────────────────────────────┐
│ Provisioning Flow                       │
├─────────────────────────────────────────┤
│ 1. Store GitHub token in Secrets Mgr    │
│ 2. CodeBuild project source: NO_SOURCE  │
│ 3. Buildspec clones repo with token     │
│ 4. Build runs in /tmp/repo              │
└─────────────────────────────────────────┘
```

### With CodeStar (Production)
```
┌─────────────────────────────────────────┐
│ Provisioning Flow                       │
├─────────────────────────────────────────┤
│ 1. CodeBuild project source: GITHUB     │
│ 2. CodeStar Connection handles auth     │
│ 3. CodeBuild clones repo automatically  │
│ 4. Build runs in $CODEBUILD_SRC_DIR     │
└─────────────────────────────────────────┘
```

## Benefits

### Security
- **No token storage** - GitHub tokens are never stored in your application
- **Limited scope** - Connection only has access to specified repositories
- **Revocable** - Can revoke access in GitHub settings without updating code
- **CloudTrail audit** - All connection usage is logged

### Reliability
- **No token expiration** - AWS handles OAuth refresh automatically
- **No manual rotation** - Set it once and forget it
- **Built-in retry** - AWS handles transient GitHub API errors

### Operations
- **One setup for all projects** - Single connection works for all repositories
- **Better error messages** - AWS provides detailed connection diagnostics
- **Console visibility** - See all builds and their GitHub context in AWS Console

## Troubleshooting

### Connection Status: Pending
**Problem:** Connection shows "Pending" status in AWS Console

**Solution:**
1. Click on the connection
2. Click "Update pending connection"
3. Complete the GitHub authorization flow again

### Build Fails: "Unable to access GitHub repository"
**Problem:** CodeBuild can't access the repository

**Solutions:**
1. Check connection status is "Available" in AWS Console
2. Verify the IAM role has `codestar-connections:UseConnection` permission
3. Check the repository is included in the connection's authorized repos
4. Verify the repository URL format matches (https://github.com/owner/repo)

### Connection ARN Not Found
**Problem:** Environment variable not set

**Solution:**
```bash
# Check if variable is set
echo $AWS_CODESTAR_CONNECTION_ARN

# If empty, add to .env.local
echo 'AWS_CODESTAR_CONNECTION_ARN=arn:aws:...' >> .env.local
```

## Terraform Setup (Future)

When you migrate to Terraform, you can create the connection automatically:

```hcl
resource "aws_codestarconnections_connection" "github" {
  name          = "forge-github-connection"
  provider_type = "GitHub"
}

# Grant CodeBuild access
resource "aws_iam_role_policy_attachment" "codebuild_codestar" {
  role       = aws_iam_role.codebuild.name
  policy_arn = aws_iam_policy.codestar_connection.arn
}

resource "aws_iam_policy" "codestar_connection" {
  name = "codebuild-codestar-connection"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "codestar-connections:UseConnection"
        ]
        Resource = aws_codestarconnections_connection.github.arn
      }
    ]
  })
}
```

**Note:** The GitHub authorization flow still requires manual intervention via the AWS Console, but Terraform can create and manage the connection resource.

## Migration Path

### Current Projects (Using Token)
1. Set up CodeStar connection (Steps 1-3 above)
2. Existing projects will continue working with tokens
3. Next time you provision a project, it will use CodeStar automatically

### New Projects
- Will automatically use CodeStar if `AWS_CODESTAR_CONNECTION_ARN` is set
- Otherwise falls back to token-based authentication

### Forced Migration
If you want to migrate all existing projects to CodeStar:

1. Set up CodeStar connection
2. Delete and recreate CodeBuild projects:
   ```bash
   # For each project
   aws codebuild delete-project --name forge-build-<project-slug>

   # Trigger re-provisioning
   node scripts/trigger-provision.ts <project-slug>
   ```

## References

- [AWS CodeStar Connections Documentation](https://docs.aws.amazon.com/codestar-connections/latest/APIReference/Welcome.html)
- [CodeBuild GitHub Integration](https://docs.aws.amazon.com/codebuild/latest/userguide/sample-github-pull-request.html)
- [GitHub OAuth Apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps)
