-- Design Systems table
CREATE TABLE public.design_systems (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  version TEXT,
  framework TEXT DEFAULT 'react' NOT NULL,
  npm_packages TEXT[], -- Array of npm packages needed
  documentation_url TEXT,
  logo_url TEXT,
  preview_image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Design Tokens table
CREATE TABLE public.design_tokens (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  design_system_id UUID REFERENCES public.design_systems(id) ON DELETE CASCADE NOT NULL,
  category TEXT NOT NULL, -- 'colors', 'typography', 'spacing', 'shadows', 'borders'
  name TEXT NOT NULL, -- 'primary', 'heading1', 'space-md'
  value TEXT NOT NULL, -- '#3B82F6', '32px', '0 4px 6px rgba(0,0,0,0.1)'
  css_variable TEXT, -- '--color-primary'
  metadata JSONB, -- Additional context like hex for colors, usage notes
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(design_system_id, category, name)
);

-- Design System Components table
CREATE TABLE public.design_system_components (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  design_system_id UUID REFERENCES public.design_systems(id) ON DELETE CASCADE NOT NULL,
  component_name TEXT NOT NULL,
  category TEXT NOT NULL, -- 'forms', 'navigation', 'layout', 'feedback', 'data-display'
  code_template TEXT NOT NULL, -- React component code
  props_schema JSONB, -- TypeScript props definition
  preview_url TEXT, -- URL to component preview image
  usage_example TEXT, -- Code snippet showing usage
  dependencies TEXT[], -- Other components or packages it depends on
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(design_system_id, component_name)
);

-- Enable Row Level Security
ALTER TABLE public.design_systems ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.design_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.design_system_components ENABLE ROW LEVEL SECURITY;

-- RLS Policies - Design systems are public (read by all authenticated users)
CREATE POLICY "Anyone can view design systems"
  ON public.design_systems
  FOR SELECT
  USING (true);

CREATE POLICY "Anyone can view design tokens"
  ON public.design_tokens
  FOR SELECT
  USING (true);

CREATE POLICY "Anyone can view design system components"
  ON public.design_system_components
  FOR SELECT
  USING (true);

-- Add triggers for updated_at
CREATE TRIGGER update_design_systems_updated_at
  BEFORE UPDATE ON public.design_systems
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_design_system_components_updated_at
  BEFORE UPDATE ON public.design_system_components
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Indexes for performance
CREATE INDEX idx_design_systems_slug ON public.design_systems(slug);
CREATE INDEX idx_design_tokens_system_category ON public.design_tokens(design_system_id, category);
CREATE INDEX idx_design_components_system ON public.design_system_components(design_system_id);
CREATE INDEX idx_design_components_category ON public.design_system_components(design_system_id, category);

-- Update projects table to add foreign key constraint for design_system_id
ALTER TABLE public.projects
  ADD CONSTRAINT fk_projects_design_system
  FOREIGN KEY (design_system_id)
  REFERENCES public.design_systems(id)
  ON DELETE SET NULL;
