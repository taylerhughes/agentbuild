-- UI Concepts table for storing generated concept HTML
CREATE TABLE IF NOT EXISTS public.ui_concepts (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('minimal', 'bold', 'functional', 'playful')),
  html TEXT NOT NULL,
  selected BOOLEAN DEFAULT false,
  iterations JSONB DEFAULT '[]'::jsonb, -- Array of {feedback: string, html: string, created_at: timestamp}
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add iterations column if it doesn't exist (for existing ui_concepts tables)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'ui_concepts'
    AND column_name = 'iterations'
  ) THEN
    ALTER TABLE public.ui_concepts ADD COLUMN iterations JSONB DEFAULT '[]'::jsonb;
  END IF;
END $$;

-- Component Previews table for storing component variants in Storybook view
CREATE TABLE IF NOT EXISTS public.component_previews (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  design_system_component_id UUID REFERENCES public.design_system_components(id) ON DELETE CASCADE NOT NULL,
  variant_name TEXT NOT NULL, -- 'default', 'hover', 'disabled', 'error', 'success', etc.
  preview_html TEXT NOT NULL, -- Rendered HTML for preview
  props_values JSONB, -- The prop values used for this variant
  description TEXT, -- Description of when to use this variant
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(design_system_component_id, variant_name)
);

-- Update design_systems table to track which UI concept generated it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'design_systems'
    AND column_name = 'source_ui_concept_id'
  ) THEN
    ALTER TABLE public.design_systems
      ADD COLUMN source_ui_concept_id UUID REFERENCES public.ui_concepts(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'design_systems'
    AND column_name = 'extracted_at'
  ) THEN
    ALTER TABLE public.design_systems
      ADD COLUMN extracted_at TIMESTAMP WITH TIME ZONE;
  END IF;
END $$;

-- Enable Row Level Security
ALTER TABLE public.ui_concepts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.component_previews ENABLE ROW LEVEL SECURITY;

-- RLS Policies for ui_concepts - users can only access concepts for their projects
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'ui_concepts'
    AND policyname = 'Users can view their project''s UI concepts'
  ) THEN
    CREATE POLICY "Users can view their project's UI concepts"
      ON public.ui_concepts
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.id = ui_concepts.project_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'ui_concepts'
    AND policyname = 'Users can insert UI concepts for their projects'
  ) THEN
    CREATE POLICY "Users can insert UI concepts for their projects"
      ON public.ui_concepts
      FOR INSERT
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.id = ui_concepts.project_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'ui_concepts'
    AND policyname = 'Users can update their project''s UI concepts'
  ) THEN
    CREATE POLICY "Users can update their project's UI concepts"
      ON public.ui_concepts
      FOR UPDATE
      USING (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.id = ui_concepts.project_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'ui_concepts'
    AND policyname = 'Users can delete their project''s UI concepts'
  ) THEN
    CREATE POLICY "Users can delete their project's UI concepts"
      ON public.ui_concepts
      FOR DELETE
      USING (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.id = ui_concepts.project_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- RLS Policies for component_previews - accessible if user can access the design system
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'component_previews'
    AND policyname = 'Users can view component previews for their design systems'
  ) THEN
    CREATE POLICY "Users can view component previews for their design systems"
      ON public.component_previews
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.design_system_components dsc
          JOIN public.design_systems ds ON ds.id = dsc.design_system_id
          JOIN public.projects p ON p.design_system_id = ds.id
          WHERE dsc.id = component_previews.design_system_component_id
          AND p.user_id = auth.uid()
        )
        OR
        -- Also allow viewing if the design system is used by any project
        EXISTS (
          SELECT 1 FROM public.design_system_components dsc
          JOIN public.design_systems ds ON ds.id = dsc.design_system_id
          WHERE dsc.id = component_previews.design_system_component_id
          AND ds.source_ui_concept_id IS NOT NULL
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'component_previews'
    AND policyname = 'Users can insert component previews for their design systems'
  ) THEN
    CREATE POLICY "Users can insert component previews for their design systems"
      ON public.component_previews
      FOR INSERT
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.design_system_components dsc
          JOIN public.design_systems ds ON ds.id = dsc.design_system_id
          JOIN public.projects p ON p.design_system_id = ds.id
          WHERE dsc.id = component_previews.design_system_component_id
          AND p.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'component_previews'
    AND policyname = 'Users can update component previews for their design systems'
  ) THEN
    CREATE POLICY "Users can update component previews for their design systems"
      ON public.component_previews
      FOR UPDATE
      USING (
        EXISTS (
          SELECT 1 FROM public.design_system_components dsc
          JOIN public.design_systems ds ON ds.id = dsc.design_system_id
          JOIN public.projects p ON p.design_system_id = ds.id
          WHERE dsc.id = component_previews.design_system_component_id
          AND p.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'component_previews'
    AND policyname = 'Users can delete component previews for their design systems'
  ) THEN
    CREATE POLICY "Users can delete component previews for their design systems"
      ON public.component_previews
      FOR DELETE
      USING (
        EXISTS (
          SELECT 1 FROM public.design_system_components dsc
          JOIN public.design_systems ds ON ds.id = dsc.design_system_id
          JOIN public.projects p ON p.design_system_id = ds.id
          WHERE dsc.id = component_previews.design_system_component_id
          AND p.user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- Add triggers for updated_at
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'update_ui_concepts_updated_at'
  ) THEN
    CREATE TRIGGER update_ui_concepts_updated_at
      BEFORE UPDATE ON public.ui_concepts
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'update_component_previews_updated_at'
  ) THEN
    CREATE TRIGGER update_component_previews_updated_at
      BEFORE UPDATE ON public.component_previews
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

-- Indexes for performance
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
    AND tablename = 'ui_concepts'
    AND indexname = 'idx_ui_concepts_project'
  ) THEN
    CREATE INDEX idx_ui_concepts_project ON public.ui_concepts(project_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
    AND tablename = 'ui_concepts'
    AND indexname = 'idx_ui_concepts_selected'
  ) THEN
    CREATE INDEX idx_ui_concepts_selected ON public.ui_concepts(project_id, selected);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
    AND tablename = 'component_previews'
    AND indexname = 'idx_component_previews_component'
  ) THEN
    CREATE INDEX idx_component_previews_component ON public.component_previews(design_system_component_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
    AND tablename = 'design_systems'
    AND indexname = 'idx_design_systems_source_concept'
  ) THEN
    CREATE INDEX idx_design_systems_source_concept ON public.design_systems(source_ui_concept_id);
  END IF;
END $$;
