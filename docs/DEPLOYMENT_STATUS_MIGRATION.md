# Ticket Deployment Status Migration

This document describes the changes made to add deployment and preview status tracking to the ticket system.

## Overview

Previously, ticket statuses stopped at `in_review` and `done`, without tracking:
- Whether a ticket has been deployed to the preview environment
- Which ticket is currently the "latest" in the preview environment
- When a ticket was deployed to production

Now, tickets can track their full deployment lifecycle with new statuses: `in_preview` and `deployed`.

## Changes Made

### 1. Database Migration (migration 008)

File: `supabase/migrations/008_ticket_deployment_status.sql`

**New ticket_status enum values:**
- `in_preview` - Ticket is deployed to a branch preview environment
- `deployed` - Ticket has been merged and deployed to production

**New columns on tickets table:**
- `is_current_preview` (boolean) - Marks which ticket is currently in the preview environment (only one per project)
- `deployed_at` (timestamp) - When the ticket was deployed to production
- `preview_deployed_at` (timestamp) - When the ticket was deployed to preview

**Database triggers:**
- `ensure_single_preview_per_project` - Automatically ensures only one ticket per project has `is_current_preview = true`

### 2. TypeScript Types Updated

File: `lib/types/database.ts`

- Updated `TicketStatus` type to include `'deployed'` and `'in_preview'`
- Updated `Ticket` interface to include new fields

### 3. Autonomous Ticket Agent Updates

File: `inngest/functions/autonomous-ticket-agent.ts`

**When build succeeds:**
- Sets ticket status to `in_preview`
- Sets `is_current_preview = true`
- Records `preview_deployed_at` timestamp

**When PR is merged (auto-merge enabled):**
- Sets ticket status to `deployed`
- Records `deployed_at` timestamp
- Sets `is_current_preview = false`

### 4. New Server Actions

File: `app/actions/tickets.ts`

Added helper functions:
- `setCurrentPreview(ticketId)` - Manually set a ticket as the current preview
- `getCurrentPreviewTicket(projectId)` - Get the current preview ticket for a project
- `markTicketDeployed(ticketId)` - Mark a ticket as deployed to production

### 5. UI Components Updated

File: `components/project-backlog.tsx`

- Added `in_preview` and `deployed` columns to the kanban board
- Shows "Current Preview" badge for the active preview ticket
- Displays preview and deployment timestamps
- Shows production deployment status in ticket detail modal

## How to Apply the Migration

### Option 1: Using Supabase CLI (Local Development)

```bash
# If you have Supabase CLI set up and linked to your project
npx supabase migration up
```

### Option 2: Using Supabase Dashboard (Recommended)

1. Go to your Supabase Dashboard
2. Navigate to the SQL Editor
3. Copy the contents of `supabase/migrations/008_ticket_deployment_status.sql`
4. Paste into the SQL Editor
5. Run the migration

### Option 3: Using Supabase MCP (if configured)

```bash
# If you have Supabase MCP server configured
# Use the apply_migration tool with the migration file
```

## Migration Content

The migration file adds:

1. New enum values to `ticket_status`:
   - `deployed`
   - `in_preview`

2. New columns to `tickets` table:
   - `is_current_preview BOOLEAN DEFAULT false`
   - `deployed_at TIMESTAMPTZ`
   - `preview_deployed_at TIMESTAMPTZ`

3. Database function and trigger:
   - `ensure_single_preview_per_project()` function
   - Trigger that fires on INSERT/UPDATE when `is_current_preview = true`

4. Updated constraint on `branch_deployments`:
   - Added `'building'` and `'deployed'` to status enum

## Testing the Migration

After applying the migration, verify:

1. **Enum values exist:**
   ```sql
   SELECT unnest(enum_range(NULL::ticket_status));
   ```
   Should return: backlog, todo, in_progress, in_review, done, deployed, in_preview

2. **New columns exist:**
   ```sql
   SELECT column_name, data_type
   FROM information_schema.columns
   WHERE table_name = 'tickets'
   AND column_name IN ('is_current_preview', 'deployed_at', 'preview_deployed_at');
   ```

3. **Trigger works:**
   ```sql
   -- Update a ticket to be current preview
   UPDATE tickets
   SET is_current_preview = true
   WHERE id = 'some-ticket-id';

   -- Verify only one ticket per project has is_current_preview = true
   SELECT project_id, COUNT(*)
   FROM tickets
   WHERE is_current_preview = true
   GROUP BY project_id;
   ```

## Rollback (if needed)

If you need to rollback this migration:

```sql
-- Remove new columns
ALTER TABLE tickets
  DROP COLUMN IF EXISTS is_current_preview,
  DROP COLUMN IF EXISTS deployed_at,
  DROP COLUMN IF EXISTS preview_deployed_at;

-- Drop trigger and function
DROP TRIGGER IF EXISTS ensure_single_preview_trigger ON tickets;
DROP FUNCTION IF EXISTS ensure_single_preview_per_project();

-- Note: Cannot easily remove enum values in PostgreSQL
-- You would need to create a new enum and migrate data
```

## Integration Points

The deployment status tracking integrates with:

1. **Autonomous Ticket Agent** - Automatically updates status during deployment workflow
2. **Branch Deployments** - Tracks which branch/ticket is currently deployed
3. **UI Components** - Displays current preview and deployment status to users
4. **Project Management** - Helps understand what's in preview vs. production

## Future Enhancements

Potential improvements to consider:

1. Add webhook listening for GitHub PR merge events (instead of relying on auto-merge)
2. Track deployment history (multiple deployments of the same ticket)
3. Add deployment approval workflow
4. Integration with CI/CD status checks
5. Automatic cleanup of old branch deployments
