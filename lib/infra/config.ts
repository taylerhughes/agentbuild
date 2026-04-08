// AWS configuration from environment variables

import { AWSConfig } from './types'

export function getAWSConfig(): AWSConfig {
  const region = process.env.AWS_REGION
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY

  if (!region) {
    throw new Error('AWS_REGION environment variable is required')
  }

  const config: AWSConfig = {
    region,
  }

  // Only add credentials if both are provided
  if (accessKeyId && secretAccessKey) {
    config.credentials = {
      accessKeyId,
      secretAccessKey,
    }
  }

  return config
}

export function getInfraConfig() {
  const albArn = process.env.ALB_ARN
  const albListenerArn = process.env.ALB_LISTENER_ARN
  const ecsClusterArn = process.env.ECS_CLUSTER_ARN
  const ecrRegistryUrl = process.env.ECR_REGISTRY_URL
  const codebuildRoleArn = process.env.CODEBUILD_ROLE_ARN
  const vpcId = process.env.VPC_ID
  const privateSubnetIds = process.env.PRIVATE_SUBNET_IDS
  const securityGroupEcsId = process.env.SECURITY_GROUP_ECS_ID
  const route53HostedZoneId = process.env.ROUTE53_HOSTED_ZONE_ID
  const wildcardCertArn = process.env.WILDCARD_CERT_ARN
  const forgeBaseDomain = process.env.FORGE_BASE_DOMAIN || 'forge.app'
  const ecsExecutionRoleArn = process.env.ECS_EXECUTION_ROLE_ARN
  const ecsTaskRoleArn = process.env.ECS_TASK_ROLE_ARN

  if (
    !albArn ||
    !albListenerArn ||
    !ecsClusterArn ||
    !ecrRegistryUrl ||
    !codebuildRoleArn ||
    !vpcId ||
    !privateSubnetIds ||
    !securityGroupEcsId ||
    !route53HostedZoneId ||
    !wildcardCertArn ||
    !ecsExecutionRoleArn ||
    !ecsTaskRoleArn
  ) {
    throw new Error('Missing required infrastructure environment variables')
  }

  return {
    albArn,
    albListenerArn,
    ecsClusterArn,
    ecrRegistryUrl,
    codebuildRoleArn,
    vpcId,
    privateSubnetIds: privateSubnetIds.split(','),
    securityGroupEcsId,
    route53HostedZoneId,
    wildcardCertArn,
    forgeBaseDomain,
    ecsExecutionRoleArn,
    ecsTaskRoleArn,
  }
}
