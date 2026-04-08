#!/usr/bin/env tsx
/**
 * Test buildspec generation to debug YAML issues
 */

const secretName = "forge/task-management/env"
const awsConfig = { region: "eu-west-2" }
const ecrRepoUri = "064137888663.dkr.ecr.eu-west-2.amazonaws.com/forge-builds/task-management"
const workDir = "/tmp/repo"
const useCodeStarConnection = false // Test NO_SOURCE version

// Copy the buildspec generation logic
let buildspec: string

if (useCodeStarConnection) {
  buildspec = `version: 0.2

env:
  variables:
    NODE_VERSION: "20"
  secrets-manager:
    ENV_VARS_JSON: "${secretName}"

phases:
  install:
    commands:
      - echo "Repository cloned by CodeStar Connection"
      - ls -la

  pre_build:
    commands:
      - echo "Logging in to Amazon ECR..."
      - aws ecr get-login-password --region ${awsConfig.region} | docker login --username AWS --password-stdin ${ecrRepoUri}
      - export IMAGE_TAG=\${IMAGE_TAG:-main}
      - echo "Building image ${ecrRepoUri}:\$IMAGE_TAG"
      - echo $ENV_VARS_JSON > /tmp/env.json

  build:
    commands:
      - echo "Writing .env.local file for Next.js build..."
      - node -e "const env = JSON.parse(require('fs').readFileSync('/tmp/env.json', 'utf8')); const lines = Object.entries(env).map(([k,v]) => k + '=' + v).join('\\n'); require('fs').writeFileSync('.env.local', lines);"
      - echo "Building Docker image..."
      - docker build --build-arg NEXT_PUBLIC_SUPABASE_URL=$(node -e "console.log(JSON.parse(process.env.ENV_VARS_JSON).NEXT_PUBLIC_SUPABASE_URL)") --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=$(node -e "console.log(JSON.parse(process.env.ENV_VARS_JSON).NEXT_PUBLIC_SUPABASE_ANON_KEY)") -t ${ecrRepoUri}:\$IMAGE_TAG .

  post_build:
    commands:
      - echo "Pushing Docker image to ECR..."
      - docker push ${ecrRepoUri}:\$IMAGE_TAG
      - echo "Build completed on $(date)"
      - echo "Image pushed: ${ecrRepoUri}:\$IMAGE_TAG"
`
} else {
  buildspec = `version: 0.2

env:
  variables:
    NODE_VERSION: "20"
  secrets-manager:
    ENV_VARS_JSON: "${secretName}"

phases:
  install:
    commands:
      - echo "Cloning repository using GitHub token..."
      - export GITHUB_TOKEN=$(node -e "console.log(JSON.parse(process.env.ENV_VARS_JSON).GITHUB_TOKEN)")
      - export REPO_URL=$(node -e "console.log(JSON.parse(process.env.ENV_VARS_JSON).GITHUB_REPO_URL)")
      - export BRANCH=\${BRANCH_NAME:-main}
      - export REPO_PATH=$(echo \$REPO_URL | sed 's|https://github.com/||')
      - echo "Cloning \$REPO_URL (branch=\$BRANCH)"
      - git clone -b \$BRANCH https://x-access-token:\$GITHUB_TOKEN@github.com/\$REPO_PATH ${workDir}
      - cd ${workDir}
      - ls -la

  pre_build:
    commands:
      - cd ${workDir}
      - echo "Logging in to Amazon ECR..."
      - aws ecr get-login-password --region ${awsConfig.region} | docker login --username AWS --password-stdin ${ecrRepoUri}
      - export IMAGE_TAG=\${IMAGE_TAG:-main}
      - echo "Building image ${ecrRepoUri}:\$IMAGE_TAG"
      - echo $ENV_VARS_JSON > /tmp/env.json

  build:
    commands:
      - cd ${workDir}
      - echo "Writing .env.local file for Next.js build..."
      - node -e "const env = JSON.parse(require('fs').readFileSync('/tmp/env.json', 'utf8')); const lines = Object.entries(env).map(([k,v]) => \\\`\\\${k}=\\\${v}\\\`).join('\\\\n'); require('fs').writeFileSync('.env.local', lines);"
      - echo "Building Docker image..."
      - docker build --build-arg NEXT_PUBLIC_SUPABASE_URL=$(node -e "console.log(JSON.parse(process.env.ENV_VARS_JSON).NEXT_PUBLIC_SUPABASE_URL)") --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=$(node -e "console.log(JSON.parse(process.env.ENV_VARS_JSON).NEXT_PUBLIC_SUPABASE_ANON_KEY)") -t ${ecrRepoUri}:\$IMAGE_TAG .

  post_build:
    commands:
      - cd ${workDir}
      - echo "Pushing Docker image to ECR..."
      - docker push ${ecrRepoUri}:\$IMAGE_TAG
      - echo "Build completed on $(date)"
      - echo "Image pushed: ${ecrRepoUri}:\$IMAGE_TAG"
`

console.log("Generated buildspec:")
console.log("=".repeat(80))
console.log(buildspec)
console.log("=".repeat(80))

// Print with line numbers
const lines = buildspec.split('\n')
lines.forEach((line, i) => {
  console.log(`${String(i + 1).padStart(3, ' ')}: ${line}`)
})
