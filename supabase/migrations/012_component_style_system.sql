-- Component Style System Migration
-- Enables Webflow-style visual editing with persistent styles

-- Component Style Configurations
-- Stores styles as JSON separate from code templates
CREATE TABLE IF NOT EXISTS public.component_style_configs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  design_system_component_id UUID REFERENCES public.design_system_components(id) ON DELETE CASCADE NOT NULL,
  variant_name TEXT NOT NULL DEFAULT 'default',
  is_default BOOLEAN DEFAULT true,
  style_properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- Style properties as key-value pairs: { "backgroundColor": "var(--color-blue-600)", "padding": "16px" }
  tailwind_classes TEXT[] DEFAULT ARRAY[]::TEXT[],
  -- Generated Tailwind classes: ['bg-blue-600', 'px-4', 'py-2']
  custom_css TEXT,
  -- Optional custom CSS for advanced styling
  responsive_overrides JSONB DEFAULT '{}'::jsonb,
  -- Breakpoint-specific overrides: { "sm": { "padding": "8px" }, "lg": { "padding": "24px" } }
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(design_system_component_id, variant_name)
);

-- Component Versions
-- Track change history for rollback capability
CREATE TABLE IF NOT EXISTS public.component_versions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  design_system_component_id UUID REFERENCES public.design_system_components(id) ON DELETE CASCADE NOT NULL,
  version_number INTEGER NOT NULL,
  code_template TEXT NOT NULL,
  style_config_snapshot JSONB,
  -- Snapshot of all style configs at this version
  props_schema JSONB,
  change_description TEXT,
  change_type TEXT CHECK (change_type IN ('style_update', 'code_update', 'prop_update', 'manual')),
  created_by UUID REFERENCES public.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(design_system_component_id, version_number)
);

-- Component Token Bindings
-- Explicit relationships between component styles and design tokens
CREATE TABLE IF NOT EXISTS public.component_token_bindings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  component_style_config_id UUID REFERENCES public.component_style_configs(id) ON DELETE CASCADE NOT NULL,
  css_property TEXT NOT NULL,
  -- e.g., 'backgroundColor', 'color', 'padding'
  design_token_id UUID REFERENCES public.design_tokens(id) ON DELETE SET NULL,
  token_path TEXT,
  -- Fallback: store token reference as string (e.g., 'var(--color-primary)')
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(component_style_config_id, css_property)
);

-- Component Customizations
-- User-specific style overrides (instance-level changes)
CREATE TABLE IF NOT EXISTS public.component_customizations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  design_system_component_id UUID REFERENCES public.design_system_components(id) ON DELETE CASCADE NOT NULL,
  customization_name TEXT NOT NULL,
  style_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- Only stores CHANGED properties from base
  base_variant TEXT DEFAULT 'default',
  -- Which variant this customization is based on
  is_published BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, design_system_component_id, customization_name)
);

-- Enable Row Level Security
ALTER TABLE public.component_style_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.component_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.component_token_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.component_customizations ENABLE ROW LEVEL SECURITY;

-- RLS Policies for component_style_configs
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'component_style_configs'
    AND policyname = 'Users can view style configs for their design systems'
  ) THEN
    CREATE POLICY "Users can view style configs for their design systems"
      ON public.component_style_configs
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.design_system_components dsc
          JOIN public.design_systems ds ON ds.id = dsc.design_system_id
          JOIN public.projects p ON p.design_system_id = ds.id
          WHERE dsc.id = component_style_configs.design_system_component_id
          AND p.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'component_style_configs'
    AND policyname = 'Users can manage style configs for their design systems'
  ) THEN
    CREATE POLICY "Users can manage style configs for their design systems"
      ON public.component_style_configs
      FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.design_system_components dsc
          JOIN public.design_systems ds ON ds.id = dsc.design_system_id
          JOIN public.projects p ON p.design_system_id = ds.id
          WHERE dsc.id = component_style_configs.design_system_component_id
          AND p.user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- RLS Policies for component_versions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'component_versions'
    AND policyname = 'Users can view versions for their components'
  ) THEN
    CREATE POLICY "Users can view versions for their components"
      ON public.component_versions
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.design_system_components dsc
          JOIN public.design_systems ds ON ds.id = dsc.design_system_id
          JOIN public.projects p ON p.design_system_id = ds.id
          WHERE dsc.id = component_versions.design_system_component_id
          AND p.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'component_versions'
    AND policyname = 'Users can create versions for their components'
  ) THEN
    CREATE POLICY "Users can create versions for their components"
      ON public.component_versions
      FOR INSERT
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.design_system_components dsc
          JOIN public.design_systems ds ON ds.id = dsc.design_system_id
          JOIN public.projects p ON p.design_system_id = ds.id
          WHERE dsc.id = component_versions.design_system_component_id
          AND p.user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- RLS Policies for component_token_bindings
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'component_token_bindings'
    AND policyname = 'Users can manage token bindings for their components'
  ) THEN
    CREATE POLICY "Users can manage token bindings for their components"
      ON public.component_token_bindings
      FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.component_style_configs csc
          JOIN public.design_system_components dsc ON dsc.id = csc.design_system_component_id
          JOIN public.design_systems ds ON ds.id = dsc.design_system_id
          JOIN public.projects p ON p.design_system_id = ds.id
          WHERE csc.id = component_token_bindings.component_style_config_id
          AND p.user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- RLS Policies for component_customizations
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
    AND tablename = 'component_customizations'
    AND policyname = 'Users can manage their own customizations'
  ) THEN
    CREATE POLICY "Users can manage their own customizations"
      ON public.component_customizations
      FOR ALL
      USING (user_id = auth.uid());
  END IF;
END $$;

-- Triggers for updated_at
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'update_component_style_configs_updated_at'
  ) THEN
    CREATE TRIGGER update_component_style_configs_updated_at
      BEFORE UPDATE ON public.component_style_configs
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'update_component_token_bindings_updated_at'
  ) THEN
    CREATE TRIGGER update_component_token_bindings_updated_at
      BEFORE UPDATE ON public.component_token_bindings
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'update_component_customizations_updated_at'
  ) THEN
    CREATE TRIGGER update_component_customizations_updated_at
      BEFORE UPDATE ON public.component_customizations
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
    AND tablename = 'component_style_configs'
    AND indexname = 'idx_component_style_configs_component'
  ) THEN
    CREATE INDEX idx_component_style_configs_component
      ON public.component_style_configs(design_system_component_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
    AND tablename = 'component_style_configs'
    AND indexname = 'idx_component_style_configs_variant'
  ) THEN
    CREATE INDEX idx_component_style_configs_variant
      ON public.component_style_configs(design_system_component_id, variant_name);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
    AND tablename = 'component_versions'
    AND indexname = 'idx_component_versions_component'
  ) THEN
    CREATE INDEX idx_component_versions_component
      ON public.component_versions(design_system_component_id, version_number DESC);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
    AND tablename = 'component_token_bindings'
    AND indexname = 'idx_component_token_bindings_config'
  ) THEN
    CREATE INDEX idx_component_token_bindings_config
      ON public.component_token_bindings(component_style_config_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
    AND tablename = 'component_token_bindings'
    AND indexname = 'idx_component_token_bindings_token'
  ) THEN
    CREATE INDEX idx_component_token_bindings_token
      ON public.component_token_bindings(design_token_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
    AND tablename = 'component_customizations'
    AND indexname = 'idx_component_customizations_user'
  ) THEN
    CREATE INDEX idx_component_customizations_user
      ON public.component_customizations(user_id, design_system_component_id);
  END IF;
END $$;

-- Update component_previews to reference style configs
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'component_previews'
    AND column_name = 'style_config_id'
  ) THEN
    ALTER TABLE public.component_previews
      ADD COLUMN style_config_id UUID REFERENCES public.component_style_configs(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Add current_version to design_systems for library versioning
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'design_systems'
    AND column_name = 'current_version'
  ) THEN
    ALTER TABLE public.design_systems
      ADD COLUMN current_version TEXT DEFAULT '1.0.0';
  END IF;
END $$;
