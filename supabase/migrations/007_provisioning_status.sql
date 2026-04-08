-- Add provisioning statuses to project_status enum
ALTER TYPE project_status ADD VALUE IF NOT EXISTS 'provisioning';
ALTER TYPE project_status ADD VALUE IF NOT EXISTS 'provisioning_failed';

-- Add comment explaining the statuses
COMMENT ON TYPE project_status IS 'Project status: onboarding (new project), provisioning (AWS infra being created), provisioning_failed (AWS setup failed), active (ready), paused (inactive)';
