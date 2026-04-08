# Supabase Database Setup

## Running Migrations

To set up the database schema, run the SQL migration files in your Supabase project:

1. Go to your Supabase project dashboard
2. Navigate to the SQL Editor
3. Copy and paste the contents of `migrations/001_phase_1_schema.sql`
4. Run the query

Alternatively, if you have the Supabase CLI installed:

```bash
supabase db push
```

## Schema Overview

### Phase 1 Tables:
- `public.users` - Extended user profile data (linked to auth.users)
- `public.projects` - Project records with GitHub and Figma integration

All tables have Row Level Security (RLS) enabled to ensure users can only access their own data.
