'use server'

import { createClient } from '@/lib/supabase/server'
import { CodeBuildClient, BatchGetBuildsCommand } from '@aws-sdk/client-codebuild'
import { ECSClient, DescribeTasksCommand } from '@aws-sdk/client-ecs'
import { getAWSConfig, getInfraConfig } from '@/lib/infra/config'

const awsConfig = getAWSConfig()
const codeBuildClient = new CodeBuildClient(awsConfig)
const ecsClient = new ECSClient(awsConfig)

export async function getProjectDeployments(projectSlug: string) {
  const supabase = await createClient()

  // Get project
  const { data: project } = await supabase
    .from('projects')
    .select('*')
    .eq('slug', projectSlug)
    .single()

  if (!project) {
    return { deployments: [], builds: [] }
  }

  // Get main deployment info from project
  const deployments = []

  if (project.preview_url) {
    deployments.push({
      slug: 'main',
      name: 'main',
      previewUrl: project.preview_url,
      status: 'running' as const,
      isMain: true,
    })
  }

  // Get branch deployments
  const { data: branchDeployments } = await supabase
    .from('branch_deployments')
    .select('*, tickets(title)')
    .eq('project_slug', projectSlug)
    .order('created_at', { ascending: false })

  if (branchDeployments) {
    for (const deployment of branchDeployments) {
      deployments.push({
        slug: deployment.branch_slug,
        name: deployment.branch_slug,
        previewUrl: deployment.preview_url,
        status: deployment.status as 'building' | 'running' | 'failed' | 'stopped',
        isMain: false,
        ticketId: deployment.ticket_id,
        ticketTitle: deployment.tickets?.title || 'Unknown ticket',
      })
    }
  }

  // Get recent builds
  const { data: tickets } = await supabase
    .from('tickets')
    .select('id, title, build_id, created_at')
    .eq('project_id', project.id)
    .not('build_id', 'is', null)
    .order('created_at', { ascending: false })
    .limit(10)

  const builds = []

  if (tickets) {
    for (const ticket of tickets) {
      if (ticket.build_id) {
        try {
          const buildStatus = await getBuildStatus(ticket.build_id)
          if (buildStatus) {
            builds.push({
              buildId: ticket.build_id,
              ticketId: ticket.id,
              ticketTitle: ticket.title,
              branchName: `ticket-${ticket.id.substring(0, 8)}`,
              status: buildStatus.status,
              startTime: buildStatus.startTime,
              duration: buildStatus.duration,
            })
          }
        } catch (error) {
          console.error(`Failed to get build status for ${ticket.build_id}:`, error)
        }
      }
    }
  }

  return { deployments, builds }
}

export async function getBuildStatus(buildId: string) {
  try {
    const response = await codeBuildClient.send(
      new BatchGetBuildsCommand({
        ids: [buildId],
      })
    )

    const build = response.builds?.[0]
    if (!build) {
      return null
    }

    let duration: number | undefined
    if (build.startTime && build.endTime) {
      duration = Math.floor(
        (build.endTime.getTime() - build.startTime.getTime()) / 1000
      )
    }

    return {
      buildId: build.id!,
      status: build.buildStatus as 'IN_PROGRESS' | 'SUCCEEDED' | 'FAILED' | 'STOPPED',
      startTime: build.startTime,
      endTime: build.endTime,
      duration,
    }
  } catch (error) {
    console.error('Error fetching build status:', error)
    return null
  }
}

export async function getTaskStatus(taskArn: string) {
  const infra = getInfraConfig()

  try {
    const response = await ecsClient.send(
      new DescribeTasksCommand({
        cluster: infra.ecsClusterArn,
        tasks: [taskArn],
      })
    )

    const task = response.tasks?.[0]
    if (!task) {
      return null
    }

    return {
      taskArn: task.taskArn!,
      status: task.lastStatus as string,
      healthStatus: task.healthStatus,
      desiredStatus: task.desiredStatus,
    }
  } catch (error) {
    console.error('Error fetching task status:', error)
    return null
  }
}

export async function refreshDeploymentStatus(projectSlug: string) {
  'use server'

  // This action can be called to force a refresh of deployment statuses
  // For now, just return the latest data - in the future we could update
  // the database with latest statuses from AWS
  return getProjectDeployments(projectSlug)
}
