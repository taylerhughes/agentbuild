// Teardown functions for projects

import {
  ECSClient,
  DeleteServiceCommand,
  UpdateServiceCommand,
  DeregisterTaskDefinitionCommand,
  ListTaskDefinitionsCommand,
} from '@aws-sdk/client-ecs'
import {
  ElasticLoadBalancingV2Client,
  DeleteRuleCommand,
  DeleteTargetGroupCommand,
  DescribeRulesCommand,
  DescribeTargetGroupsCommand,
} from '@aws-sdk/client-elastic-load-balancing-v2'
import {
  ECRClient,
  DeleteRepositoryCommand,
} from '@aws-sdk/client-ecr'
import {
  CodeBuildClient,
  DeleteProjectCommand,
} from '@aws-sdk/client-codebuild'
import {
  SecretsManagerClient,
  DeleteSecretCommand,
} from '@aws-sdk/client-secrets-manager'

import { getAWSConfig, getInfraConfig } from './config'
import { releasePriority } from './priority'
import { TeardownProjectParams } from './types'

const awsConfig = getAWSConfig()
const ecsClient = new ECSClient(awsConfig)
const elbClient = new ElasticLoadBalancingV2Client(awsConfig)
const ecrClient = new ECRClient(awsConfig)
const codeBuildClient = new CodeBuildClient(awsConfig)
const secretsClient = new SecretsManagerClient(awsConfig)

/**
 * Teardown all infrastructure for a project
 * Called when a user deletes a Forge project
 */
export async function teardownProject(params: TeardownProjectParams): Promise<void> {
  const infra = getInfraConfig()
  const { projectSlug } = params

  try {
    console.log(`Tearing down project ${projectSlug}`)

    // Step 1: Delete ECS service (scale to 0 first, then delete)
    console.log(`Deleting ECS service`)
    const serviceName = `forge-${projectSlug}`

    try {
      // Scale to 0
      await ecsClient.send(
        new UpdateServiceCommand({
          cluster: infra.ecsClusterArn,
          service: serviceName,
          desiredCount: 0,
        })
      )

      // Wait a moment for tasks to stop
      await new Promise((resolve) => setTimeout(resolve, 5000))

      // Delete the service
      await ecsClient.send(
        new DeleteServiceCommand({
          cluster: infra.ecsClusterArn,
          service: serviceName,
          force: true,
        })
      )

      console.log(`ECS service deleted`)
    } catch (error: any) {
      console.warn(`Failed to delete ECS service (may not exist): ${error.message}`)
    }

    // Step 2: Delete ALB listener rule for main deployment
    console.log(`Deleting ALB listener rule`)
    const hostname = `${projectSlug}.${infra.forgeBaseDomain}`

    try {
      const rulesResponse = await elbClient.send(
        new DescribeRulesCommand({
          ListenerArn: infra.albListenerArn,
        })
      )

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

        await releasePriority(rule.RuleArn)

        console.log(`ALB rule deleted`)
      }
    } catch (error: any) {
      console.warn(`Failed to delete ALB rule: ${error.message}`)
    }

    // Step 3: Delete ALB target group
    console.log(`Deleting target group`)
    const targetGroupName = `forge-${projectSlug}`.substring(0, 32)

    try {
      const tgResponse = await elbClient.send(
        new DescribeTargetGroupsCommand({
          Names: [targetGroupName],
        })
      )

      const targetGroupArn = tgResponse.TargetGroups?.[0]?.TargetGroupArn

      if (targetGroupArn) {
        await elbClient.send(
          new DeleteTargetGroupCommand({
            TargetGroupArn: targetGroupArn,
          })
        )

        console.log(`Target group deleted`)
      }
    } catch (error: any) {
      console.warn(`Failed to delete target group: ${error.message}`)
    }

    // Step 4: Deregister all task definitions
    console.log(`Deregistering task definitions`)
    const taskFamily = `forge-${projectSlug}`

    try {
      const taskDefsResponse = await ecsClient.send(
        new ListTaskDefinitionsCommand({
          familyPrefix: taskFamily,
          status: 'ACTIVE',
        })
      )

      const taskDefArns = taskDefsResponse.taskDefinitionArns || []

      for (const taskDefArn of taskDefArns) {
        await ecsClient.send(
          new DeregisterTaskDefinitionCommand({
            taskDefinition: taskDefArn,
          })
        )

        console.log(`Task definition deregistered: ${taskDefArn}`)
      }
    } catch (error: any) {
      console.warn(`Failed to deregister task definitions: ${error.message}`)
    }

    // Step 5: Delete CodeBuild project
    console.log(`Deleting CodeBuild project`)
    const codeBuildProjectName = `forge-build-${projectSlug}`

    try {
      await codeBuildClient.send(
        new DeleteProjectCommand({
          name: codeBuildProjectName,
        })
      )

      console.log(`CodeBuild project deleted`)
    } catch (error: any) {
      console.warn(`Failed to delete CodeBuild project: ${error.message}`)
    }

    // Step 6: Delete ECR repository (including all images)
    console.log(`Deleting ECR repository`)
    const ecrRepoName = `forge-builds/${projectSlug}`

    try {
      await ecrClient.send(
        new DeleteRepositoryCommand({
          repositoryName: ecrRepoName,
          force: true, // Delete even if contains images
        })
      )

      console.log(`ECR repository deleted`)
    } catch (error: any) {
      console.warn(`Failed to delete ECR repository: ${error.message}`)
    }

    // Step 7: Delete Secrets Manager secret
    console.log(`Deleting Secrets Manager secret`)
    const secretName = `forge/${projectSlug}/env`

    try {
      await secretsClient.send(
        new DeleteSecretCommand({
          SecretId: secretName,
          ForceDeleteWithoutRecovery: true,
        })
      )

      console.log(`Secret deleted`)
    } catch (error: any) {
      console.warn(`Failed to delete secret: ${error.message}`)
    }

    // Note: Custom domains should be handled separately
    // TODO: Delete ACM certificates for custom domains
    // TODO: Delete Route 53 records for custom domains
    // TODO: Delete ALB listener rules for custom domains

    console.log(`Project teardown complete`)
  } catch (error: any) {
    console.error(`Error tearing down project ${projectSlug}:`, error)
    throw new Error(`Failed to teardown project: ${error.message}`)
  }
}
