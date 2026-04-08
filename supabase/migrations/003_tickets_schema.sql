-- Create ticket status enum
CREATE TYPE ticket_status AS ENUM ('backlog', 'todo', 'in_progress', 'in_review', 'done');

-- Create ticket priority enum
CREATE TYPE ticket_priority AS ENUM ('low', 'medium', 'high', 'critical');

-- Tickets table
CREATE TABLE public.tickets (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  status ticket_status DEFAULT 'backlog' NOT NULL,
  priority ticket_priority DEFAULT 'medium' NOT NULL,
  ai_generated BOOLEAN DEFAULT false NOT NULL,
  github_issue_number INTEGER, -- Link to GitHub issue when created
  order_index INTEGER NOT NULL DEFAULT 0, -- For manual ordering
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

-- RLS Policies for tickets
CREATE POLICY "Users can view tickets for own projects"
  ON public.tickets
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = tickets.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create tickets for own projects"
  ON public.tickets
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = tickets.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update tickets for own projects"
  ON public.tickets
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = tickets.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete tickets for own projects"
  ON public.tickets
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = tickets.project_id
      AND projects.user_id = auth.uid()
    )
  );

-- Add trigger for tickets updated_at
CREATE TRIGGER update_tickets_updated_at
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Indexes for performance
CREATE INDEX idx_tickets_project_id ON public.tickets(project_id);
CREATE INDEX idx_tickets_status ON public.tickets(status);
CREATE INDEX idx_tickets_project_status ON public.tickets(project_id, status);
CREATE INDEX idx_tickets_order ON public.tickets(project_id, order_index);
