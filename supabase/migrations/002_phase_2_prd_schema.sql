-- Create PRD status enum
CREATE TYPE prd_status AS ENUM ('generating', 'draft', 'approved', 'committed');

-- PRDs table
CREATE TABLE public.prds (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  content TEXT NOT NULL, -- The markdown content of the PRD
  status prd_status DEFAULT 'draft' NOT NULL,
  github_commit_sha TEXT, -- SHA of the commit when PRD is committed
  github_file_path TEXT DEFAULT 'docs/PRD.md', -- Path in the repo
  generation_prompt TEXT, -- The prompt used to generate this PRD
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(project_id, version) -- Each project can have multiple versions
);

-- Enable Row Level Security
ALTER TABLE public.prds ENABLE ROW LEVEL SECURITY;

-- RLS Policies for prds
CREATE POLICY "Users can view PRDs for own projects"
  ON public.prds
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = prds.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create PRDs for own projects"
  ON public.prds
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = prds.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update PRDs for own projects"
  ON public.prds
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = prds.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete PRDs for own projects"
  ON public.prds
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = prds.project_id
      AND projects.user_id = auth.uid()
    )
  );

-- Add trigger for prds updated_at
CREATE TRIGGER update_prds_updated_at
  BEFORE UPDATE ON public.prds
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Indexes for performance
CREATE INDEX idx_prds_project_id ON public.prds(project_id);
CREATE INDEX idx_prds_status ON public.prds(status);
CREATE INDEX idx_prds_project_version ON public.prds(project_id, version DESC);
