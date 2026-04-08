# Step 4: CodeBuild Pipeline - Implementation Summary

## Overview
Step 4 adds the ability to build Next.js projects as Docker containers using AWS CodeBuild. This enables the Forge platform to deploy user projects as containerized applications.

## What Was Implemented

### 1. Next.js Project Templates (`lib/templates/`)

Created a complete Next.js 14 project template with all necessary files:

#### Core Configuration Files
- **`Dockerfile`** - Multi-stage Docker build optimized for Next.js standalone output
  - Uses Node 20 Alpine for minimal image size
  - Builds with `npm ci` for reproducible builds
  - Runs as non-root user for security
  - Exposes port 3000

- **`next.config.mjs`** - Next.js configuration with `output: 'standalone'`
  - Enables optimized Docker builds
  - Creates a self-contained output that includes only necessary dependencies

- **`package.json`** - Dependencies and scripts
  - Next.js 14, React 18, TypeScript 5
  - Tailwind CSS for styling
  - Standard scripts: dev, build, start, lint

- **`tsconfig.json`** - TypeScript configuration for Next.js
- **`tailwind.config.ts`** - Tailwind CSS configuration
- **`postcss.config.mjs`** - PostCSS configuration
- **`.gitignore`** - Standard Next.js gitignore

#### Application Files
- **`app/layout.tsx`** - Root layout component
- **`app/page.tsx`** - Home page with deployment success indicator
- **`app/globals.css`** - Tailwind CSS imports

All templates use a `PROJECT_NAME` placeholder that gets replaced with the actual project name.

### 2. GitHub Repository Initialization (`lib/github.ts`)

Added `initializeNextJsProject()` function:
- Reads all template files from `lib/templates/`
- Replaces `PROJECT_NAME` placeholder with actual project name
- Commits all files to the GitHub repository
- Creates a complete, buildable Next.js project

Updated project creation flow in `app/actions/projects.ts`:
- After creating the GitHub repository, immediately initializes it with Next.js files
- This ensures the repository is ready for CodeBuild to clone and build

### 3. Test Infrastructure (`scripts/`)

Created comprehensive end-to-end testing scripts:

#### `scripts/test-provision.ts`
Full integration test that:
1. Creates a test GitHub repository
2. Initializes it with Next.js template files
3. Calls `provisionProject()` to set up all AWS infrastructure
4. Waits for the CodeBuild build to complete (5-10 minutes)
5. Verifies the deployment is accessible
6. Saves test project info for cleanup

#### `scripts/test-teardown.ts`
Cleanup script that:
1. Calls `teardownProject()` to delete all AWS resources
2. Deletes the test GitHub repository
3. Removes temporary test files

#### Package.json Scripts
- `npm run test:provision` - Run the full provisioning test
- `npm run test:teardown` - Clean up test resources

### 4. Documentation

Created **`docs/TESTING_INFRASTRUCTURE.md`**:
- Prerequisites for running tests
- Step-by-step testing instructions
- Troubleshooting guide
- Manual cleanup instructions

## How It Works

### Project Creation Flow

```
User creates project in Forge
    ↓
1. Create GitHub repository with auto_init
    ↓
2. Initialize Next.js files from templates
   - Commits Dockerfile, next.config.mjs, package.json, etc.
    ↓
3. Repository is now ready for provisioning
```

### Build and Deploy Flow (happens later via provisionProject)

```
Call provisionProject()
    ↓
1. Create ECR repository for Docker images
    ↓
2. Store environment variables in Secrets Manager
    ↓
3. Create CodeBuild project with inline buildspec
    ↓
4. Trigger initial build
   - Clone repository
   - Run npm ci
   - Build Next.js app
   - Build Docker image
   - Push to ECR (takes 5-10 minutes)
    ↓
5. Create ECS task definition
    ↓
6. Create ECS service (pulls image from ECR)
    ↓
7. Create ALB target group and listener rule
    ↓
8. Return preview URL (e.g., https://my-project.apt.build)
```

### Docker Build Process

The Dockerfile implements a multi-stage build:

1. **deps stage**: Install dependencies with `npm ci`
2. **builder stage**: Copy dependencies and run `npm run build`
3. **runner stage**: Copy standalone output and run production server

The standalone output includes:
- `.next/standalone/` - Minimal Next.js server with only required files
- `.next/static/` - Static assets (CSS, JS, images)
- `public/` - Public files

This results in a minimal Docker image (~150-200MB) that starts quickly.

## What This Enables

✅ **Automatic containerization** - Every project is automatically containerized
✅ **Consistent environments** - Docker ensures consistent runtime across all deployments
✅ **Fast builds** - Multi-stage builds minimize image size and build time
✅ **Production-ready** - Standalone output is optimized for production
✅ **Scalable** - ECS Fargate can scale containers up/down automatically
✅ **Version control** - Every build creates a new Docker image tag

## Testing the Implementation

To test the complete flow:

```bash
# Set your GitHub credentials
export GITHUB_TOKEN="ghp_your_token_here"
export GITHUB_USERNAME="your_username"

# Run the test (takes ~10-15 minutes)
npm run test:provision

# The script will output a preview URL like:
# https://forge-test-project.apt.build

# Visit the URL to see your deployed app

# When done, clean up:
npm run test:teardown
```

## Files Changed/Created

### Created
- `lib/templates/Dockerfile`
- `lib/templates/next.config.mjs`
- `lib/templates/package.json`
- `lib/templates/tsconfig.json`
- `lib/templates/tailwind.config.ts`
- `lib/templates/postcss.config.mjs`
- `lib/templates/.gitignore`
- `lib/templates/app/layout.tsx`
- `lib/templates/app/page.tsx`
- `lib/templates/app/globals.css`
- `scripts/test-provision.ts`
- `scripts/test-teardown.ts`
- `docs/TESTING_INFRASTRUCTURE.md`
- `docs/STEP4_SUMMARY.md`

### Modified
- `lib/github.ts` - Added `initializeNextJsProject()` function
- `app/actions/projects.ts` - Added Next.js initialization to project creation
- `package.json` - Added test scripts and tsx dependency

## Next Steps

With Step 4 complete, the infrastructure is ready for:

- **Step 5**: Inngest integration to trigger builds when code changes
- **Step 6**: Custom domain support
- **Step 7**: Sleep/wake functionality for cost optimization

## Known Limitations

- Templates are static - no design system customization yet
- No build caching - every build starts from scratch
- No incremental builds - entire project rebuilds on every change
- Fixed Node version (20) in Dockerfile

These can be addressed in future iterations.
