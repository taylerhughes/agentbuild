-- Add agent settings to projects table
ALTER TABLE public.projects
  ADD COLUMN agent_settings JSONB DEFAULT '{"auto_merge_prs": false, "enabled": true}'::jsonb;

-- Add PR URL tracking to tickets
ALTER TABLE public.tickets
  ADD COLUMN github_pr_url TEXT,
  ADD COLUMN agent_status TEXT CHECK (agent_status IN ('pending', 'generating', 'creating_pr', 'completed', 'failed'));

-- Create agent_logs table for tracking agent activity
CREATE TABLE public.agent_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE,
  action TEXT NOT NULL, -- 'started', 'code_generated', 'pr_created', 'pr_merged', 'failed'
  details JSONB, -- Additional context like error messages, PR URLs, etc.
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.agent_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policy for agent_logs
CREATE POLICY "Users can view agent logs for own projects"
  ON public.agent_logs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = agent_logs.project_id
      AND projects.user_id = auth.uid()
    )
  );

-- Indexes for performance
CREATE INDEX idx_agent_logs_project ON public.agent_logs(project_id, created_at DESC);
CREATE INDEX idx_agent_logs_ticket ON public.agent_logs(ticket_id);
CREATE INDEX idx_tickets_agent_status ON public.tickets(agent_status) WHERE agent_status IS NOT NULL;
