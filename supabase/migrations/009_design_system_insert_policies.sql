-- Add INSERT and UPDATE policies for design systems, tokens, and components
-- These are needed for the design system extraction API to work

-- Design Systems: Allow authenticated users to create and update
CREATE POLICY "Authenticated users can create design systems"
  ON public.design_systems
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update design systems"
  ON public.design_systems
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Design Tokens: Allow authenticated users to create and update
CREATE POLICY "Authenticated users can create design tokens"
  ON public.design_tokens
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update design tokens"
  ON public.design_tokens
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Design System Components: Allow authenticated users to create and update
CREATE POLICY "Authenticated users can create components"
  ON public.design_system_components
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update components"
  ON public.design_system_components
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Optional: Add DELETE policies if needed for cleanup
CREATE POLICY "Authenticated users can delete design systems"
  ON public.design_systems
  FOR DELETE
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can delete design tokens"
  ON public.design_tokens
  FOR DELETE
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can delete components"
  ON public.design_system_components
  FOR DELETE
  TO authenticated
  USING (true);
