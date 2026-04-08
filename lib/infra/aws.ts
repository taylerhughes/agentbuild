// AWS SDK functions for runtime infrastructure management
// These functions are called by the Forge application to manage per-project resources

import {
  ECRClient,
  CreateRepositoryCommand,
  PutImageCommand,
  BatchDeleteImageCommand,
  DescribeRepositoriesCommand,
  DeleteRepositoryCommand,
} from '@aws-sdk/client-ecr'
import {
  ECSClient,
  RegisterTaskDefinitionCommand,
  CreateServiceCommand,
  UpdateServiceCommand,
  StopTaskCommand,
  DescribeTasksCommand,
  DeleteServiceCommand,
  DeregisterTaskDefinitionCommand,
  RunTaskCommand,
} from '@aws-sdk/client-ecs'
import {
  CodeBuildClient,
  CreateProjectCommand,
  StartBuildCommand,
  BatchGetBuildsCommand,
  DeleteProjectCommand,
} from '@aws-sdk/client-codebuild'
import {
  ElasticLoadBalancingV2Client,
  CreateTargetGroupCommand,
  CreateRuleCommand,
  DeleteRuleCommand,
  DeleteTargetGroupCommand,
  RegisterTargetsCommand,
  DeregisterTargetsCommand,
  DescribeRulesCommand,
  DescribeTargetGroupsCommand,
} from '@aws-sdk/client-elastic-load-balancing-v2'
import {
  SecretsManagerClient,
  CreateSecretCommand,
  GetSecretValueCommand,
  DeleteSecretCommand,
  PutSecretValueCommand,
  DescribeSecretCommand,
} from '@aws-sdk/client-secrets-manager'
import {
  CloudWatchLogsClient,
  GetLogEventsCommand,
  DescribeLogStreamsCommand,
} from '@aws-sdk/client-cloudwatch-logs'

import { getAWSConfig, getInfraConfig } from './config'
import { getNextPriority, reservePriority, releasePriority } from './priority'
import {
  ProvisionProjectParams,
  ProvisionProjectResult,
  DeployBranchParams,
  DeployBranchResult,
  DeployMainParams,
  TeardownBranchParams,
  TeardownProjectParams,
  BuildStatus,
  TaskInfo,
} from './types'

// Initialize AWS clients
const awsConfig = getAWSConfig()
const ecrClient = new ECRClient(awsConfig)
const ecsClient = new ECSClient(awsConfig)
const codeBuildClient = new CodeBuildClient(awsConfig)
const elbClient = new ElasticLoadBalancingV2Client(awsConfig)
const secretsClient = new SecretsManagerClient(awsConfig)
const logsClient = new CloudWatchLogsClient(awsConfig)

/**
 * Provision infrastructure for a new Forge project
 * Called once when a project is created
 */
export async function provisionProject(
  params: ProvisionProjectParams
): Promise<ProvisionProjectResult> {
  const infra = getInfraConfig()
  const { projectSlug, repoUrl, githubToken, envVars } = params

  try {
    // Step 1: Create ECR repository (idempotent)
    console.log(`Creating ECR repository for ${projectSlug}`)
    const ecrRepoName = `forge-builds/${projectSlug}`

    let ecrRepoUri: string
    try {
      const createRepoResponse = await ecrClient.send(
        new CreateRepositoryCommand({
          repositoryName: ecrRepoName,
          imageScanningConfiguration: {
            scanOnPush: true,
          },
          imageTagMutability: 'MUTABLE',
          tags: [
            { Key: 'forge-project', Value: projectSlug },
            { Key: 'ManagedBy', Value: 'Forge' },
          ],
        })
      )

      ecrRepoUri = createRepoResponse.repository?.repositoryUri!
      console.log(`ECR repository created: ${ecrRepoUri}`)
    } catch (error: any) {
      // Repository already exists - get its URI
      if (error.name === 'RepositoryAlreadyExistsException') {
        console.log(`ECR repository already exists, fetching URI...`)
        const { DescribeRepositoriesCommand } = await import('@aws-sdk/client-ecr')
        const describeResponse = await ecrClient.send(
          new DescribeRepositoriesCommand({
            repositoryNames: [ecrRepoName],
          })
        )
        ecrRepoUri = describeResponse.repositories?.[0]?.repositoryUri!
        console.log(`Using existing ECR repository: ${ecrRepoUri}`)
      } else {
        throw error
      }
    }

    if (!ecrRepoUri) {
      throw new Error('Failed to get ECR repository URI')
    }

    // Step 2: Store environment variables in Secrets Manager (idempotent)
    console.log(`Storing environment variables in Secrets Manager`)
    const secretName = `forge/${projectSlug}/env`

    // Include GitHub token and repo URL in secrets for build process
    const secretData = {
      ...envVars,
      GITHUB_TOKEN: githubToken,
      GITHUB_REPO_URL: repoUrl,
    }

    try {
      await secretsClient.send(
        new CreateSecretCommand({
          Name: secretName,
          SecretString: JSON.stringify(secretData),
          Tags: [
            { Key: 'forge-project', Value: projectSlug },
            { Key: 'ManagedBy', Value: 'Forge' },
          ],
        })
      )
      console.log(`Secret created: ${secretName}`)
    } catch (error: any) {
      // Secret already exists - update it instead
      if (error.name === 'ResourceExistsException') {
        console.log(`Secret already exists, updating...`)
        const { PutSecretValueCommand } = await import('@aws-sdk/client-secrets-manager')
        await secretsClient.send(
          new PutSecretValueCommand({
            SecretId: secretName,
            SecretString: JSON.stringify(secretData),
          })
        )
        console.log(`Secret updated: ${secretName}`)
      } else {
        throw error
      }
    }

    // Get the secret ARN (needed for ECS task definition)
    const secretResponse = await secretsClient.send(
      new DescribeSecretCommand({
        SecretId: secretName,
      })
    )
    const secretArn = secretResponse.ARN!
    console.log(`Secret ARN: ${secretArn}`)

    // Step 3: Create CodeBuild project
    console.log(`Creating CodeBuild project for ${projectSlug}`)
    const codeBuildProjectName = `forge-build-${projectSlug}`

    // Determine source configuration based on available auth method
    // Prefer CodeStar Connection (production) over GitHub token (dev/fallback)
    const useCodeStarConnection = !!process.env.AWS_CODESTAR_CONNECTION_ARN

    // When using CodeStar, repo is already cloned by CodeBuild
    // When using token, we need to clone manually
    const workDir = useCodeStarConnection ? '$CODEBUILD_SRC_DIR' : '/tmp/repo'

    // Buildspec inline - varies based on auth method
    let buildspec: string

    if (useCodeStarConnection) {
      // CodeStar clones the repo automatically
      buildspec = `version: 0.2

env:
  variables:
    NODE_VERSION: "20"
  secrets-manager:
    ENV_VARS_JSON: "${secretArn}"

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
      - echo \$ENV_VARS_JSON > /tmp/env.json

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
      - echo "Build completed on \$(date)"
      - echo "Image pushed to ${ecrRepoUri}:\$IMAGE_TAG"
`
    } else {
      // Manual clone using GitHub token
      buildspec = `version: 0.2

env:
  variables:
    NODE_VERSION: "20"
  secrets-manager:
    ENV_VARS_JSON: "${secretArn}"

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
      - echo \$ENV_VARS_JSON > /tmp/env.json

  build:
    commands:
      - cd ${workDir}
      - echo "Writing .env.local file for Next.js build..."
      - node -e "const env = JSON.parse(require('fs').readFileSync('/tmp/env.json', 'utf8')); const lines = Object.entries(env).map(([k,v]) => k + '=' + v).join('\\n'); require('fs').writeFileSync('.env.local', lines);"
      - echo "Building Docker image..."
      - docker build --build-arg NEXT_PUBLIC_SUPABASE_URL=$(node -e "console.log(JSON.parse(process.env.ENV_VARS_JSON).NEXT_PUBLIC_SUPABASE_URL)") --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=$(node -e "console.log(JSON.parse(process.env.ENV_VARS_JSON).NEXT_PUBLIC_SUPABASE_ANON_KEY)") -t ${ecrRepoUri}:\$IMAGE_TAG .

  post_build:
    commands:
      - cd ${workDir}
      - echo "Pushing Docker image to ECR..."
      - docker push ${ecrRepoUri}:\$IMAGE_TAG
      - echo "Build completed on \$(date)"
      - echo "Image pushed to ${ecrRepoUri}:\$IMAGE_TAG"
`
    }

    let sourceConfig: any

    if (useCodeStarConnection) {
      // Production: Use CodeStar Connection for secure GitHub access
      console.log('Using CodeStar Connection for GitHub authentication')
      sourceConfig = {
        type: 'GITHUB',
        location: repoUrl,
        gitCloneDepth: 1,
        buildspec: buildspec,
      }
    } else {
      // Development/Fallback: Clone repo manually using token in buildspec
      console.log('Using GitHub token in buildspec (dev mode)')
      sourceConfig = {
        type: 'NO_SOURCE',
        buildspec: buildspec,
      }
    }

    // Create or update CodeBuild project (idempotent)
    try {
      const createProjectParams: any = {
        name: codeBuildProjectName,
        source: sourceConfig,
        artifacts: {
          type: 'NO_ARTIFACTS',
        },
        environment: {
          type: 'LINUX_CONTAINER',
          image: 'aws/codebuild/standard:7.0',
          computeType: 'BUILD_GENERAL1_SMALL',
          privilegedMode: true, // Required for Docker
          environmentVariables: [
            {
              name: 'ECR_REPO_URI',
              value: ecrRepoUri,
              type: 'PLAINTEXT',
            },
            {
              name: 'PROJECT_SLUG',
              value: projectSlug,
              type: 'PLAINTEXT',
            },
            {
              name: 'AWS_DEFAULT_REGION',
              value: awsConfig.region,
              type: 'PLAINTEXT',
            },
            {
              name: 'AWS_ACCOUNT_ID',
              value: infra.ecrRegistryUrl.split('.')[0],
              type: 'PLAINTEXT',
            },
          ],
        },
        serviceRole: infra.codebuildRoleArn,
        tags: [
          { key: 'forge-project', value: projectSlug },
          { key: 'ManagedBy', value: 'Forge' },
        ],
      }

      // Add CodeStar Connection ARN if using it
      if (useCodeStarConnection) {
        createProjectParams.sourceVersion = 'refs/heads/main' // Default branch
        // Note: The connection ARN is configured in the AWS Console and linked via the source
        // The IAM role must have permissions to use the connection
      }

      await codeBuildClient.send(new CreateProjectCommand(createProjectParams))
      console.log(`CodeBuild project created: ${codeBuildProjectName}`)
    } catch (error: any) {
      // Project already exists - that's fine, we'll use it
      if (error.name === 'ResourceAlreadyExistsException') {
        console.log(`CodeBuild project already exists: ${codeBuildProjectName}`)
      } else {
        throw error
      }
    }

    console.log(`CodeBuild project created: ${codeBuildProjectName}`)

    // Step 4: Trigger initial build of main branch
    console.log(`Triggering initial build for main branch`)

    const startBuildParams: any = {
      projectName: codeBuildProjectName,
      environmentVariablesOverride: [
        {
          name: 'IMAGE_TAG',
          value: 'main',
          type: 'PLAINTEXT',
        },
      ],
    }

    // Only set sourceVersion when using CodeStar (GITHUB source type)
    if (useCodeStarConnection) {
      startBuildParams.sourceVersion = 'refs/heads/main'
    } else {
      // When using NO_SOURCE, pass branch name as environment variable
      startBuildParams.environmentVariablesOverride.push({
        name: 'BRANCH_NAME',
        value: 'main',
        type: 'PLAINTEXT',
      })
    }

    const buildResponse = await codeBuildClient.send(new StartBuildCommand(startBuildParams))

    const buildId = buildResponse.build?.id
    if (!buildId) {
      throw new Error('Failed to get build ID')
    }

    console.log(`Build started: ${buildId}`)

    // Step 5: Wait for build to complete (with timeout)
    console.log(`Waiting for build to complete...`)
    const buildStatus = await waitForBuild(buildId, 15 * 60 * 1000) // 15 minute timeout

    if (buildStatus.status !== 'SUCCEEDED') {
      const region = process.env.AWS_REGION || 'us-east-1'
      const logsUrl = `https://${region}.console.aws.amazon.com/codesuite/codebuild/projects/${codeBuildProjectName}/build/${buildId.split(':').pop()}/log`
      throw new Error(`Build failed with status: ${buildStatus.status}. View logs: ${logsUrl}`)
    }

    console.log(`Build completed successfully`)

    // Step 6: Create ECS task definition
    console.log(`Creating ECS task definition`)
    const taskFamily = `forge-${projectSlug}`

    const taskDefResponse = await ecsClient.send(
      new RegisterTaskDefinitionCommand({
        family: taskFamily,
        cpu: '256',
        memory: '512',
        networkMode: 'awsvpc',
        requiresCompatibilities: ['FARGATE'],
        executionRoleArn: infra.ecsExecutionRoleArn,
        taskRoleArn: infra.ecsTaskRoleArn,
        containerDefinitions: [
          {
            name: 'app',
            image: `${ecrRepoUri}:main`,
            portMappings: [
              {
                containerPort: 3000,
                protocol: 'tcp',
              },
            ],
            secrets: [
              {
                name: 'ENV_VARS',
                valueFrom: secretArn,
              },
            ],
            logConfiguration: {
              logDriver: 'awslogs',
              options: {
                'awslogs-group': '/forge/ecs',
                'awslogs-region': awsConfig.region,
                'awslogs-stream-prefix': projectSlug,
              },
            },
          },
        ],
        tags: [
          { key: 'forge-project', value: projectSlug },
          { key: 'ManagedBy', value: 'Forge' },
        ],
      })
    )

    const taskDefinitionArn = taskDefResponse.taskDefinition?.taskDefinitionArn
    if (!taskDefinitionArn) {
      throw new Error('Failed to get task definition ARN')
    }

    console.log(`Task definition created: ${taskDefinitionArn}`)

    // Step 7: Create ALB target group (with idempotency check)
    console.log(`Creating ALB target group`)
    const targetGroupName = `forge-${projectSlug}`.substring(0, 32) // Max 32 chars

    // Check if target group already exists
    let targetGroupArn: string | undefined
    try {
      const existingTgs = await elbClient.send(
        new DescribeTargetGroupsCommand({
          Names: [targetGroupName],
        })
      )
      if (existingTgs.TargetGroups && existingTgs.TargetGroups.length > 0) {
        targetGroupArn = existingTgs.TargetGroups[0].TargetGroupArn
        console.log(`Target group already exists: ${targetGroupArn}`)

        // Check if it's orphaned (not associated with load balancer)
        const loadBalancerArns = existingTgs.TargetGroups[0].LoadBalancerArns || []
        if (loadBalancerArns.length === 0) {
          console.log(`Target group is orphaned, deleting and recreating...`)
          await elbClient.send(
            new DeleteTargetGroupCommand({
              TargetGroupArn: targetGroupArn,
            })
          )
          targetGroupArn = undefined
        }
      }
    } catch (error: any) {
      // Target group doesn't exist, will create it below
      if (error.name !== 'TargetGroupNotFoundException') {
        throw error
      }
    }

    // Create target group if it doesn't exist or was deleted
    if (!targetGroupArn) {
      const tgResponse = await elbClient.send(
        new CreateTargetGroupCommand({
          Name: targetGroupName,
          Protocol: 'HTTP',
          Port: 3000,
          VpcId: infra.vpcId,
          TargetType: 'ip',
          HealthCheckEnabled: true,
          HealthCheckProtocol: 'HTTP',
          HealthCheckPath: '/',
          HealthCheckIntervalSeconds: 30,
          HealthyThresholdCount: 2,
          UnhealthyThresholdCount: 3,
          HealthCheckTimeoutSeconds: 5,
          Matcher: {
            HttpCode: '200-499',
          },
          Tags: [
            { Key: 'forge-project', Value: projectSlug },
            { Key: 'ManagedBy', Value: 'Forge' },
          ],
        })
      )

      targetGroupArn = tgResponse.TargetGroups?.[0]?.TargetGroupArn
      if (!targetGroupArn) {
        throw new Error('Failed to get target group ARN')
      }

      console.log(`Target group created: ${targetGroupArn}`)
    }

    // Step 8: Create ALB listener rule (BEFORE ECS service)
    // This associates the target group with the load balancer, which is required for ECS service creation
    console.log(`Creating ALB listener rule`)
    const priority = await getNextPriority()
    const hostname = `${projectSlug}.${infra.forgeBaseDomain}`

    const ruleResponse = await elbClient.send(
      new CreateRuleCommand({
        ListenerArn: infra.albListenerArn,
        Priority: priority,
        Conditions: [
          {
            Field: 'host-header',
            HostHeaderConfig: {
              Values: [hostname],
            },
          },
        ],
        Actions: [
          {
            Type: 'forward',
            TargetGroupArn: targetGroupArn,
          },
        ],
        Tags: [
          { Key: 'forge-project', Value: projectSlug },
          { Key: 'ManagedBy', Value: 'Forge' },
        ],
      })
    )

    const ruleArn = ruleResponse.Rules?.[0]?.RuleArn
    if (!ruleArn) {
      throw new Error('Failed to get rule ARN')
    }

    console.log(`ALB rule created: ${ruleArn}`)

    // Reserve the priority in the database
    await reservePriority({
      ruleArn,
      priority,
      projectSlug,
      type: 'main',
    })

    console.log(`Priority ${priority} reserved for ${projectSlug}`)

    // Step 9: Create ECS service (AFTER ALB listener rule)
    // The target group must be associated with a load balancer before creating the ECS service
    console.log(`Creating ECS service`)
    const serviceName = `forge-${projectSlug}`

    const serviceResponse = await ecsClient.send(
      new CreateServiceCommand({
        cluster: infra.ecsClusterArn,
        serviceName: serviceName,
        taskDefinition: taskDefinitionArn,
        desiredCount: 1,
        launchType: 'FARGATE',
        networkConfiguration: {
          awsvpcConfiguration: {
            subnets: infra.privateSubnetIds,
            securityGroups: [infra.securityGroupEcsId],
            assignPublicIp: 'DISABLED',
          },
        },
        loadBalancers: [
          {
            targetGroupArn: targetGroupArn,
            containerName: 'app',
            containerPort: 3000,
          },
        ],
        deploymentConfiguration: {
          minimumHealthyPercent: 50,
          maximumPercent: 200,
        },
        tags: [
          { key: 'forge-project', value: projectSlug },
          { key: 'ManagedBy', value: 'Forge' },
        ],
      })
    )

    const serviceArn = serviceResponse.service?.serviceArn
    if (!serviceArn) {
      throw new Error('Failed to get service ARN')
    }

    console.log(`ECS service created: ${serviceArn}`)

    // Step 10: Return result
    const previewUrl = `https://${hostname}`

    return {
      ecrRepoUri,
      ecsServiceArn: serviceArn,
      previewUrl,
    }
  } catch (error: any) {
    console.error(`Error provisioning project ${projectSlug}:`, error)
    throw new Error(`Failed to provision project: ${error.message}`)
  }
}

/**
 * Wait for a CodeBuild build to complete
 * Polls every 10 seconds until build is done or timeout is reached
 */
async function waitForBuild(
  buildId: string,
  timeoutMs: number = 15 * 60 * 1000
): Promise<BuildStatus> {
  const startTime = Date.now()
  const pollInterval = 10000 // 10 seconds

  while (Date.now() - startTime < timeoutMs) {
    const response = await codeBuildClient.send(
      new BatchGetBuildsCommand({
        ids: [buildId],
      })
    )

    const build = response.builds?.[0]
    if (!build) {
      throw new Error(`Build not found: ${buildId}`)
    }

    const status = build.buildStatus as BuildStatus['status']

    if (status === 'SUCCEEDED' || status === 'FAILED' || status === 'STOPPED') {
      // If build failed, include phase information for debugging
      if (status === 'FAILED' || status === 'STOPPED') {
        const phases = build.phases || []
        const failedPhases = phases.filter(p => p.phaseStatus === 'FAILED')
        const phaseInfo = failedPhases.length > 0
          ? `Failed phases: ${failedPhases.map(p => `${p.phaseType}: ${p.phaseStatus}`).join(', ')}`
          : 'No phase information available'

        console.error(`Build ${buildId} failed:`, phaseInfo)
        console.error('Build logs:', build.logs?.deepLink || 'No logs available')
      }

      return {
        buildId,
        status,
        startTime: build.startTime,
        endTime: build.endTime,
      }
    }

    // Wait before polling again
    await new Promise((resolve) => setTimeout(resolve, pollInterval))
  }

  throw new Error(`Build timeout after ${timeoutMs}ms`)
}

/**
 * Wait for an ECS task to get a private IP address
 * Polls every 5 seconds until IP is available or timeout is reached
 */
async function waitForTaskIp(
  taskArn: string,
  timeoutMs: number = 3 * 60 * 1000
): Promise<string> {
  const infra = getInfraConfig()
  const startTime = Date.now()
  const pollInterval = 5000 // 5 seconds

  while (Date.now() - startTime < timeoutMs) {
    const response = await ecsClient.send(
      new DescribeTasksCommand({
        cluster: infra.ecsClusterArn,
        tasks: [taskArn],
      })
    )

    const task = response.tasks?.[0]
    if (!task) {
      throw new Error(`Task not found: ${taskArn}`)
    }

    // Check if task has attachments with private IP
    const attachments = task.attachments || []
    for (const attachment of attachments) {
      if (attachment.type === 'ElasticNetworkInterface') {
        const details = attachment.details || []
        for (const detail of details) {
          if (detail.name === 'privateIPv4Address' && detail.value) {
            return detail.value
          }
        }
      }
    }

    // Wait before polling again
    await new Promise((resolve) => setTimeout(resolve, pollInterval))
  }

  throw new Error(`Task IP timeout after ${timeoutMs}ms`)
}

// Export utility functions
export { waitForBuild, waitForTaskIp }
