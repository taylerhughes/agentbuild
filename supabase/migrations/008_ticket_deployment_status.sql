-- Add deployment-related statuses to ticket_status enum
-- This migration extends the workflow to include deployment tracking

-- First, we need to add the new enum values
-- Note: ALTER TYPE ADD VALUE cannot be wrapped in a transaction, but Supabase handles this
ALTER TYPE ticket_status ADD VALUE IF NOT EXISTS 'deployed';
ALTER TYPE ticket_status ADD VALUE IF NOT EXISTS 'in_preview';

-- Add a field to track if this ticket's deployment is the current preview
-- Only one ticket per project should have is_current_preview = true
ALTER TABLE tickets
  ADD COLUMN IF NOT EXISTS is_current_preview BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS deployed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS preview_deployed_at TIMESTAMPTZ;

-- Create index for quickly finding current preview tickets
CREATE INDEX IF NOT EXISTS idx_tickets_current_preview
  ON tickets(project_id, is_current_preview)
  WHERE is_current_preview = true;

-- Add comment for clarity
COMMENT ON COLUMN tickets.is_current_preview IS 'Indicates if this ticket is currently deployed in the preview environment';
COMMENT ON COLUMN tickets.deployed_at IS 'Timestamp when the ticket was deployed to production (merged to main)';
COMMENT ON COLUMN tickets.preview_deployed_at IS 'Timestamp when the ticket was deployed to preview environment';

-- Update branch_deployments status enum to align with ticket workflow
-- Add 'deployed' and 'building' states
ALTER TABLE branch_deployments
  DROP CONSTRAINT IF EXISTS branch_deployments_status_check;

ALTER TABLE branch_deployments
  ADD CONSTRAINT branch_deployments_status_check
  CHECK (status IN ('building', 'running', 'deployed', 'failed', 'stopped'));

-- Function to ensure only one ticket per project has is_current_preview = true
CREATE OR REPLACE FUNCTION ensure_single_preview_per_project()
RETURNS TRIGGER AS $$
BEGIN
  -- If setting is_current_preview to true
  IF NEW.is_current_preview = true THEN
    -- Set all other tickets in the same project to false
    UPDATE tickets
    SET is_current_preview = false
    WHERE project_id = NEW.project_id
      AND id != NEW.id
      AND is_current_preview = true;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to enforce single preview per project
DROP TRIGGER IF EXISTS ensure_single_preview_trigger ON tickets;
CREATE TRIGGER ensure_single_preview_trigger
  BEFORE UPDATE OR INSERT ON tickets
  FOR EACH ROW
  WHEN (NEW.is_current_preview = true)
  EXECUTE FUNCTION ensure_single_preview_per_project();
