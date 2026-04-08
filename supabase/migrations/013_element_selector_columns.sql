-- Add element selector columns to component_style_configs
-- This allows styling individual HTML elements within a component

ALTER TABLE public.component_style_configs
  ADD COLUMN element_selector TEXT,
  ADD COLUMN element_path TEXT,
  ADD COLUMN element_id TEXT;

-- Add index for faster lookups by element
CREATE INDEX idx_component_style_configs_element_id
  ON public.component_style_configs(element_id);

-- Add index for component + element lookups
CREATE INDEX idx_component_style_configs_component_element
  ON public.component_style_configs(design_system_component_id, element_id);

COMMENT ON COLUMN public.component_style_configs.element_selector IS 'CSS selector for targeting specific element (e.g., ".button", "[data-id=''abc'']")';
COMMENT ON COLUMN public.component_style_configs.element_path IS 'Human-readable DOM path (e.g., "div.container > button.primary")';
COMMENT ON COLUMN public.component_style_configs.element_id IS 'Unique identifier added to the element via data-element-id attribute';
