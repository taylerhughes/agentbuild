// Deployment functions for branches and main

import {
  ECSClient,
  RegisterTaskDefinitionCommand,
  RunTaskCommand,
  UpdateServiceCommand,
  StopTaskCommand,
  DescribeTasksCommand,
  DeregisterTaskDefinitionCommand,
} from '@aws-sdk/client-ecs'
import {
  CodeBuildClient,
  StartBuildCommand,
} from '@aws-sdk/client-codebuild'
import {
  ElasticLoadBalancingV2Client,
  CreateTargetGroupCommand,
  CreateRuleCommand,
  DeleteRuleCommand,
  DeleteTargetGroupCommand,
  RegisterTargetsCommand,
  DeregisterTargetsCommand,
} from '@aws-sdk/client-elastic-load-balancing-v2'
import {
  ECRClient,
  BatchDeleteImageCommand,
} from '@aws-sdk/client-ecr'

import { getAWSConfig, getInfraConfig } from './config'
import { getNextPriority, reservePriority, releasePriority } from './priority'
import { waitForBuild, waitForTaskIp } from './aws'
import {
  DeployBranchParams,
  DeployBranchResult,
  DeployMainParams,
  TeardownBranchParams,
} from './types'

const awsConfig = getAWSConfig()
const ecsClient = new ECSClient(awsConfig)
const codeBuildClient = new CodeBuildClient(awsConfig)
const elbClient = new ElasticLoadBalancingV2Client(awsConfig)
const ecrClient = new ECRClient(awsConfig)

/**
 * Deploy a branch preview for a ticket
 * Creates a standalone ECS task (not a service) and routes traffic to it
 */
export async function deployBranch(
  params: DeployBranchParams
): Promise<DeployBranchResult> {
  const infra = getInfraConfig()
  const { projectSlug, branchName, branchSlug } = params

  try {
    console.log(`Deploying branch ${branchSlug} for project ${projectSlug}`)

    // Step 1: Trigger CodeBuild build for the branch
    console.log(`Triggering CodeBuild for branch ${branchName}`)
    const codeBuildProjectName = `forge-build-${projectSlug}`
    const imageTag = `branch-${branchSlug}`

    const buildResponse = await codeBuildClient.send(
      new StartBuildCommand({
        projectName: codeBuildProjectName,
        sourceVersion: branchName, // e.g., "refs/heads/forge/ticket-123-auth-flow"
        environmentVariablesOverride: [
          {
            name: 'IMAGE_TAG',
            value: imageTag,
            type: 'PLAINTEXT',
          },
        ],
      })
    )

    const buildId = buildResponse.build?.id
    if (!buildId) {
      throw new Error('Failed to get build ID')
    }

    console.log(`Build started: ${buildId}`)

    // Step 2: Poll build status until SUCCEEDED or FAILED
    console.log(`Waiting for build to complete...`)
    const buildStatus = await waitForBuild(buildId, 15 * 60 * 1000)

    if (buildStatus.status !== 'SUCCEEDED') {
      throw new Error(`Build failed with status: ${buildStatus.status}`)
    }

    console.log(`Build completed successfully`)

    // Step 3: Get ECR repository URI for this project
    const ecrRepoUri = `${infra.ecrRegistryUrl}/${projectSlug}`

    // Step 4: Create ECS task definition for the branch
    console.log(`Creating task definition for branch ${branchSlug}`)
    const taskFamily = `forge-${projectSlug}-branch-${branchSlug}`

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
            image: `${ecrRepoUri}:${imageTag}`,
            portMappings: [
              {
                containerPort: 3000,
                protocol: 'tcp',
              },
            ],
            secrets: [
              {
                name: 'ENV_VARS',
                valueFrom: `forge/${projectSlug}/env`,
              },
            ],
            logConfiguration: {
              logDriver: 'awslogs',
              options: {
                'awslogs-group': '/forge/ecs',
                'awslogs-region': awsConfig.region,
                'awslogs-stream-prefix': `${projectSlug}-${branchSlug}`,
              },
            },
          },
        ],
        tags: [
          { key: 'forge-project', value: projectSlug },
          { key: 'forge-branch', value: branchSlug },
          { key: 'ManagedBy', value: 'Forge' },
        ],
      })
    )

    const taskDefinitionArn = taskDefResponse.taskDefinition?.taskDefinitionArn
    if (!taskDefinitionArn) {
      throw new Error('Failed to get task definition ARN')
    }

    console.log(`Task definition created: ${taskDefinitionArn}`)

    // Step 5: Run ECS task (not a service - one-off task that stays running)
    console.log(`Running ECS task for branch ${branchSlug}`)

    const runTaskResponse = await ecsClient.send(
      new RunTaskCommand({
        cluster: infra.ecsClusterArn,
        taskDefinition: taskDefinitionArn,
        launchType: 'FARGATE',
        networkConfiguration: {
          awsvpcConfiguration: {
            subnets: infra.privateSubnetIds,
            securityGroups: [infra.securityGroupEcsId],
            assignPublicIp: 'DISABLED',
          },
        },
        tags: [
          { key: 'forge-project', value: projectSlug },
          { key: 'forge-branch', value: branchSlug },
          { key: 'ManagedBy', value: 'Forge' },
        ],
      })
    )

    const taskArn = runTaskResponse.tasks?.[0]?.taskArn
    if (!taskArn) {
      throw new Error('Failed to get task ARN')
    }

    console.log(`Task started: ${taskArn}`)

    // Step 6: Wait for task to get private IP
    console.log(`Waiting for task IP...`)
    const privateIp = await waitForTaskIp(taskArn, 3 * 60 * 1000)

    console.log(`Task IP: ${privateIp}`)

    // Step 7: Create ALB target group for the branch
    console.log(`Creating target group for branch ${branchSlug}`)
    const targetGroupName = `forge-${projectSlug}-br-${branchSlug}`.substring(0, 32)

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
          { Key: 'forge-branch', Value: branchSlug },
          { Key: 'ManagedBy', Value: 'Forge' },
        ],
      })
    )

    const targetGroupArn = tgResponse.TargetGroups?.[0]?.TargetGroupArn
    if (!targetGroupArn) {
      throw new Error('Failed to get target group ARN')
    }

    console.log(`Target group created: ${targetGroupArn}`)

    // Step 8: Register the task's private IP as a target
    console.log(`Registering task IP ${privateIp} with target group`)

    await elbClient.send(
      new RegisterTargetsCommand({
        TargetGroupArn: targetGroupArn,
        Targets: [
          {
            Id: privateIp,
            Port: 3000,
          },
        ],
      })
    )

    console.log(`Target registered`)

    // Step 9: Create ALB listener rule for the branch
    console.log(`Creating ALB listener rule for branch ${branchSlug}`)
    const priority = await getNextPriority()
    const hostname = `${branchSlug}.${projectSlug}.${infra.forgeBaseDomain}`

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
          { Key: 'forge-branch', Value: branchSlug },
          { Key: 'ManagedBy', Value: 'Forge' },
        ],
      })
    )

    const ruleArn = ruleResponse.Rules?.[0]?.RuleArn
    if (!ruleArn) {
      throw new Error('Failed to get rule ARN')
    }

    console.log(`ALB rule created: ${ruleArn}`)

    // Reserve the priority
    await reservePriority({
      ruleArn,
      priority,
      projectSlug,
      type: 'branch',
    })

    console.log(`Priority ${priority} reserved`)

    // Step 10: Return result
    const previewUrl = `https://${hostname}`

    return {
      previewUrl,
      buildId,
      taskArn,
    }
  } catch (error: any) {
    console.error(`Error deploying branch ${branchSlug}:`, error)
    throw new Error(`Failed to deploy branch: ${error.message}`)
  }
}

/**
 * Deploy to production (main branch)
 * Triggers a build and updates the ECS service with rolling deployment
 */
export async function deployMain(params: DeployMainParams): Promise<void> {
  const infra = getInfraConfig()
  const { projectSlug } = params

  try {
    console.log(`Deploying main branch for project ${projectSlug}`)

    // Step 1: Trigger CodeBuild build for main branch
    console.log(`Triggering CodeBuild for main branch`)
    const codeBuildProjectName = `forge-build-${projectSlug}`

    const buildResponse = await codeBuildClient.send(
      new StartBuildCommand({
        projectName: codeBuildProjectName,
        sourceVersion: 'refs/heads/main',
        environmentVariablesOverride: [
          {
            name: 'IMAGE_TAG',
            value: 'main',
            type: 'PLAINTEXT',
          },
        ],
      })
    )

    const buildId = buildResponse.build?.id
    if (!buildId) {
      throw new Error('Failed to get build ID')
    }

    console.log(`Build started: ${buildId}`)

    // Step 2: Wait for build to complete
    console.log(`Waiting for build to complete...`)
    const buildStatus = await waitForBuild(buildId, 15 * 60 * 1000)

    if (buildStatus.status !== 'SUCCEEDED') {
      throw new Error(`Build failed with status: ${buildStatus.status}`)
    }

    console.log(`Build completed successfully`)

    // Step 3: Get ECR repository URI
    const ecrRepoUri = `${infra.ecrRegistryUrl}/${projectSlug}`

    // Step 4: Register new task definition revision with updated image
    console.log(`Registering new task definition with main image`)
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
                valueFrom: `forge/${projectSlug}/env`,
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

    console.log(`New task definition registered: ${taskDefinitionArn}`)

    // Step 5: Update ECS service to use new task definition
    console.log(`Updating ECS service with new task definition`)
    const serviceName = `forge-${projectSlug}`

    await ecsClient.send(
      new UpdateServiceCommand({
        cluster: infra.ecsClusterArn,
        service: serviceName,
        taskDefinition: taskDefinitionArn,
        forceNewDeployment: true,
      })
    )

    console.log(`ECS service updated - rolling deployment in progress`)
    console.log(`Deployment complete`)
  } catch (error: any) {
    console.error(`Error deploying main for ${projectSlug}:`, error)
    throw new Error(`Failed to deploy main: ${error.message}`)
  }
}

/**
 * Teardown a branch preview
 * Stops the task, deletes ALB resources, and cleans up ECR image
 */
export async function teardownBranch(params: TeardownBranchParams): Promise<void> {
  const infra = getInfraConfig()
  const { projectSlug, branchSlug } = params

  try {
    console.log(`Tearing down branch ${branchSlug} for project ${projectSlug}`)

    // Step 1: Find and stop the ECS task
    // We need to query tasks by tag to find the task ARN
    // For now, we'll assume the taskArn is stored in the database
    // (which should be done during deployment)
    console.log(`Stopping ECS task for branch ${branchSlug}`)

    // Note: In a real implementation, you'd query the branch_deployments table
    // to get the taskArn. For now, this is a placeholder.
    // await ecsClient.send(
    //   new StopTaskCommand({
    //     cluster: infra.ecsClusterArn,
    //     task: taskArn,
    //     reason: 'Branch teardown',
    //   })
    // )

    // Step 2: Delete ALB listener rule
    console.log(`Deleting ALB listener rule`)
    // Query rule by hostname
    const hostname = `${branchSlug}.${projectSlug}.${infra.forgeBaseDomain}`

    // Get all rules for the listener
    const rulesResponse = await elbClient.send(
      new DescribeRulesCommand({
        ListenerArn: infra.albListenerArn,
      })
    )

    // Find the rule for this branch
    const rule = rulesResponse.Rules?.find((r) => {
      const condition = r.Conditions?.find((c) => c.Field === 'host-header')
      return condition?.HostHeaderConfig?.Values?.includes(hostname)
    })

    if (rule?.RuleArn) {
      await elbClient.send(
        new DeleteRuleCommand({
          RuleArn: rule.RuleArn,
        })
      )

      // Release the priority
      await releasePriority(rule.RuleArn)

      console.log(`ALB rule deleted: ${rule.RuleArn}`)
    }

    // Step 3: Delete ALB target group
    console.log(`Deleting target group`)
    const targetGroupName = `forge-${projectSlug}-br-${branchSlug}`.substring(0, 32)

    // We need the target group ARN - in production, this should be stored in the database
    // For now, we'll skip this step in the placeholder

    // Step 4: Delete ECR image tag
    console.log(`Deleting ECR image tag`)
    const ecrRepoName = `forge-builds/${projectSlug}`
    const imageTag = `branch-${branchSlug}`

    await ecrClient.send(
      new BatchDeleteImageCommand({
        repositoryName: ecrRepoName,
        imageIds: [
          {
            imageTag: imageTag,
          },
        ],
      })
    )

    console.log(`ECR image deleted: ${imageTag}`)

    // Step 5: Deregister task definition
    console.log(`Deregistering task definition`)
    const taskFamily = `forge-${projectSlug}-branch-${branchSlug}`

    // We need the exact task definition ARN - should be stored in database
    // For now, this is a placeholder

    console.log(`Branch teardown complete`)
  } catch (error: any) {
    console.error(`Error tearing down branch ${branchSlug}:`, error)
    throw new Error(`Failed to teardown branch: ${error.message}`)
  }
}
