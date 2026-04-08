-- Generated Screens table for storing AI-generated example screens
CREATE TABLE IF NOT EXISTS public.generated_screens (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  design_system_id UUID REFERENCES public.design_systems(id) ON DELETE CASCADE NOT NULL,
  screen_type TEXT NOT NULL, -- 'dashboard', 'landing', 'form', 'profile', 'settings', etc.
  description TEXT, -- User prompt for generation
  html TEXT NOT NULL, -- Generated HTML
  screenshot_url TEXT, -- Optional screenshot for preview
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.generated_screens ENABLE ROW LEVEL SECURITY;

-- RLS Policies for generated_screens
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'generated_screens'
    AND policyname = 'Users can view screens for their design systems'
  ) THEN
    CREATE POLICY "Users can view screens for their design systems"
      ON public.generated_screens
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.design_system_id = generated_screens.design_system_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'generated_screens'
    AND policyname = 'Users can insert screens for their design systems'
  ) THEN
    CREATE POLICY "Users can insert screens for their design systems"
      ON public.generated_screens
      FOR INSERT
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.design_system_id = generated_screens.design_system_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'generated_screens'
    AND policyname = 'Users can delete screens for their design systems'
  ) THEN
    CREATE POLICY "Users can delete screens for their design systems"
      ON public.generated_screens
      FOR DELETE
      USING (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.design_system_id = generated_screens.design_system_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- Add trigger for updated_at
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'update_generated_screens_updated_at'
  ) THEN
    CREATE TRIGGER update_generated_screens_updated_at
      BEFORE UPDATE ON public.generated_screens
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
    AND tablename = 'generated_screens'
    AND indexname = 'idx_generated_screens_design_system'
  ) THEN
    CREATE INDEX idx_generated_screens_design_system ON public.generated_screens(design_system_id);
  END IF;
END $$;
