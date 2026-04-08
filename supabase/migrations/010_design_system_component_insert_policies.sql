-- Add INSERT, UPDATE, DELETE policies for design_system_components
-- Users can insert components for design systems linked to their projects

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'design_system_components'
    AND policyname = 'Users can insert components for their design systems'
  ) THEN
    CREATE POLICY "Users can insert components for their design systems"
      ON public.design_system_components
      FOR INSERT
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.design_system_id = design_system_components.design_system_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'design_system_components'
    AND policyname = 'Users can update components for their design systems'
  ) THEN
    CREATE POLICY "Users can update components for their design systems"
      ON public.design_system_components
      FOR UPDATE
      USING (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.design_system_id = design_system_components.design_system_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'design_system_components'
    AND policyname = 'Users can delete components for their design systems'
  ) THEN
    CREATE POLICY "Users can delete components for their design systems"
      ON public.design_system_components
      FOR DELETE
      USING (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.design_system_id = design_system_components.design_system_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- Add INSERT, UPDATE, DELETE policies for design_tokens
-- Users can insert tokens for design systems linked to their projects

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'design_tokens'
    AND policyname = 'Users can insert tokens for their design systems'
  ) THEN
    CREATE POLICY "Users can insert tokens for their design systems"
      ON public.design_tokens
      FOR INSERT
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.design_system_id = design_tokens.design_system_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'design_tokens'
    AND policyname = 'Users can update tokens for their design systems'
  ) THEN
    CREATE POLICY "Users can update tokens for their design systems"
      ON public.design_tokens
      FOR UPDATE
      USING (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.design_system_id = design_tokens.design_system_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'design_tokens'
    AND policyname = 'Users can delete tokens for their design systems'
  ) THEN
    CREATE POLICY "Users can delete tokens for their design systems"
      ON public.design_tokens
      FOR DELETE
      USING (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.design_system_id = design_tokens.design_system_id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- Add INSERT, UPDATE, DELETE policies for design_systems
-- Users can create and manage their own design systems

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'design_systems'
    AND policyname = 'Users can insert design systems'
  ) THEN
    CREATE POLICY "Users can insert design systems"
      ON public.design_systems
      FOR INSERT
      WITH CHECK (
        -- Allow if being created from a UI concept that belongs to the user
        EXISTS (
          SELECT 1 FROM public.ui_concepts
          JOIN public.projects ON projects.id = ui_concepts.project_id
          WHERE ui_concepts.id = design_systems.source_ui_concept_id
          AND projects.user_id = auth.uid()
        )
        OR
        -- Allow if no source UI concept (manually created)
        source_ui_concept_id IS NULL
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'design_systems'
    AND policyname = 'Users can update their design systems'
  ) THEN
    CREATE POLICY "Users can update their design systems"
      ON public.design_systems
      FOR UPDATE
      USING (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.design_system_id = design_systems.id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'design_systems'
    AND policyname = 'Users can delete their design systems'
  ) THEN
    CREATE POLICY "Users can delete their design systems"
      ON public.design_systems
      FOR DELETE
      USING (
        EXISTS (
          SELECT 1 FROM public.projects
          WHERE projects.design_system_id = design_systems.id
          AND projects.user_id = auth.uid()
        )
      );
  END IF;
END $$;
