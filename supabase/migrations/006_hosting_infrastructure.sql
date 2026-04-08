-- Migration for hosting infrastructure tables
-- ALB rule priority management and branch deployment tracking

-- ALB listener rule priorities
-- ALB requires unique integer priorities per listener
-- This table ensures we never have priority conflicts
CREATE TABLE alb_rule_priorities (
  id SERIAL PRIMARY KEY,
  rule_arn TEXT UNIQUE NOT NULL,
  priority INTEGER UNIQUE NOT NULL,
  project_slug TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('main', 'branch', 'custom_domain')),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_alb_priorities_project ON alb_rule_priorities(project_slug);
CREATE INDEX idx_alb_priorities_type ON alb_rule_priorities(type);

-- Branch deployments for sleep/wake functionality
-- Tracks running ECS tasks for branch previews
CREATE TABLE branch_deployments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE,
  project_slug TEXT NOT NULL,
  branch_slug TEXT NOT NULL,
  task_arn TEXT,
  private_ip TEXT,
  status TEXT DEFAULT 'starting' CHECK (status IN ('starting', 'running', 'sleeping', 'stopped')),
  preview_url TEXT NOT NULL,
  last_request_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(project_slug, branch_slug)
);

CREATE INDEX idx_branch_deployments_ticket ON branch_deployments(ticket_id);
CREATE INDEX idx_branch_deployments_project ON branch_deployments(project_slug);
CREATE INDEX idx_branch_deployments_status ON branch_deployments(status);
CREATE INDEX idx_branch_deployments_last_request ON branch_deployments(last_request_at);

-- Custom domains
-- Tracks custom domains added to projects
CREATE TABLE custom_domains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE NOT NULL,
  domain TEXT UNIQUE NOT NULL,
  cert_arn TEXT,
  status TEXT DEFAULT 'pending_validation' CHECK (status IN ('pending_validation', 'validated', 'active', 'failed')),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_custom_domains_project ON custom_domains(project_id);
CREATE INDEX idx_custom_domains_status ON custom_domains(status);

-- Add hosting fields to projects table
ALTER TABLE projects ADD COLUMN IF NOT EXISTS ecr_repo_uri TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS ecs_service_arn TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS preview_url TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS codebuild_project_name TEXT;

-- Add hosting fields to tickets table
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS preview_url TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS build_id TEXT;

-- Enable RLS
ALTER TABLE alb_rule_priorities ENABLE ROW LEVEL SECURITY;
ALTER TABLE branch_deployments ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_domains ENABLE ROW LEVEL SECURITY;

-- RLS policies for alb_rule_priorities (admin/service access only)
-- These are managed by the Forge application, not directly by users
CREATE POLICY "Service can manage ALB priorities"
  ON alb_rule_priorities
  FOR ALL
  USING (true);

-- RLS policies for branch_deployments
CREATE POLICY "Users can view their branch deployments"
  ON branch_deployments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM projects
      WHERE projects.slug = branch_deployments.project_slug
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Service can manage branch deployments"
  ON branch_deployments
  FOR ALL
  USING (true);

-- RLS policies for custom_domains
CREATE POLICY "Users can view their custom domains"
  ON custom_domains
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM projects
      WHERE projects.id = custom_domains.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert their custom domains"
  ON custom_domains
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM projects
      WHERE projects.id = custom_domains.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Service can manage custom domains"
  ON custom_domains
  FOR ALL
  USING (true);
