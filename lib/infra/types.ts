// Type definitions for AWS infrastructure management

export interface ProvisionProjectParams {
  projectSlug: string
  repoUrl: string
  githubToken: string
  envVars: Record<string, string>
}

export interface ProvisionProjectResult {
  ecrRepoUri: string
  ecsServiceArn: string
  previewUrl: string
}

export interface DeployBranchParams {
  projectSlug: string
  branchName: string
  branchSlug: string
}

export interface DeployBranchResult {
  previewUrl: string
  buildId: string
  taskArn: string
}

export interface DeployMainParams {
  projectSlug: string
}

export interface TeardownBranchParams {
  projectSlug: string
  branchSlug: string
}

export interface TeardownProjectParams {
  projectSlug: string
}

export interface AddCustomDomainParams {
  projectSlug: string
  domain: string
}

export interface DnsInstructions {
  cname: Array<{
    name: string
    value: string
  }>
  txt: Array<{
    name: string
    value: string
  }>
}

export interface AddCustomDomainResult {
  instructions: DnsInstructions
  certArn: string
}

export interface AWSConfig {
  region: string
  credentials?: {
    accessKeyId: string
    secretAccessKey: string
  }
}

export interface BuildStatus {
  buildId: string
  status: 'IN_PROGRESS' | 'SUCCEEDED' | 'FAILED' | 'STOPPED'
  startTime?: Date
  endTime?: Date
  logs?: string
}

export interface TaskInfo {
  taskArn: string
  privateIp: string
  status: 'PROVISIONING' | 'PENDING' | 'ACTIVATING' | 'RUNNING' | 'DEACTIVATING' | 'STOPPING' | 'DEPROVISIONING' | 'STOPPED'
}
