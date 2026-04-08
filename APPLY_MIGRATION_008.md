# Apply Migration 008: Ticket Deployment Status

## Quick Start (Recommended)

1. **Open Supabase Dashboard**
   - Go to: https://supabase.com/dashboard/project/goyreeyjrieutxpewnqd
   - Navigate to: SQL Editor

2. **Copy and Run the Migration**
   - Copy the entire content from: `supabase/migrations/008_ticket_deployment_status.sql`
   - Paste into the SQL Editor
   - Click "Run" or press Cmd/Ctrl + Enter

3. **Verify Success**
   - You should see: "Success. No rows returned"
   - Run the verification query below to confirm

## Verification Query

After applying the migration, run this query to verify everything worked:

```sql
-- Check new enum values
SELECT unnest(enum_range(NULL::ticket_status)) as status;

-- Should return:
-- backlog, todo, in_progress, in_review, done, deployed, in_preview

-- Check new columns exist
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'tickets'
AND column_name IN ('is_current_preview', 'deployed_at', 'preview_deployed_at');

-- Should return 3 rows with the new columns

-- Check trigger exists
SELECT trigger_name, event_manipulation, event_object_table
FROM information_schema.triggers
WHERE trigger_name = 'ensure_single_preview_trigger';

-- Should return 1 row
```

## What This Migration Does

✅ Adds two new ticket statuses:
- `deployed` - Ticket has been merged and deployed to production
- `in_preview` - Ticket is currently deployed in a branch preview

✅ Adds three new columns to `tickets` table:
- `is_current_preview` - Boolean flag (only one ticket per project can be true)
- `deployed_at` - Timestamp when deployed to production
- `preview_deployed_at` - Timestamp when deployed to preview

✅ Creates a database trigger that automatically ensures only one ticket per project has `is_current_preview = true`

✅ Updates `branch_deployments` table to support new statuses

## Alternative: Use the Script

If you prefer, you can also manually run the SQL from your local environment:

```bash
# Make sure you have .env file with Supabase credentials
# Then run the script (though it will still require manual SQL execution)
npx tsx scripts/apply-migration-008.ts
```

However, the Supabase Dashboard approach is simpler and more reliable.

## Full Migration SQL

If you need it, here's the complete migration:

\`\`\`sql
$(cat supabase/migrations/008_ticket_deployment_status.sql)
\`\`\`

## After Migration

Once applied, your application will:
1. ✅ Track when tickets are deployed to preview environments
2. ✅ Show which ticket is currently the "latest" in preview
3. ✅ Track when tickets are deployed to production (merged)
4. ✅ Display deployment timestamps in the UI
5. ✅ Show "Current Preview" badges in the backlog view

The autonomous ticket agent will automatically update these statuses during its workflow!
