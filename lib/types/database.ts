export type ProjectStatus = 'onboarding' | 'active' | 'paused'
export type PRDStatus = 'generating' | 'draft' | 'approved' | 'committed'
export type TicketStatus = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done' | 'deployed' | 'in_preview'
export type TicketPriority = 'low' | 'medium' | 'high' | 'critical'
export type AgentStatus = 'pending' | 'generating' | 'creating_pr' | 'completed' | 'failed'

export interface AgentSettings {
  auto_merge_prs: boolean
  enabled: boolean
}

export interface User {
  id: string
  email: string
  github_access_token?: string | null
  figma_access_token?: string | null
  created_at: string
}

export interface Project {
  id: string
  user_id: string
  name: string
  slug: string
  overview: string
  status: ProjectStatus
  github_repo_url?: string | null
  figma_file_key?: string | null
  design_system_id?: string | null
  agent_settings?: AgentSettings | null
  created_at: string
  updated_at: string
}

export interface PRD {
  id: string
  project_id: string
  version: number
  content: string
  status: PRDStatus
  github_commit_sha?: string | null
  github_file_path?: string | null
  generation_prompt?: string | null
  created_at: string
  updated_at: string
}

export interface Ticket {
  id: string
  project_id: string
  title: string
  description?: string | null
  status: TicketStatus
  priority: TicketPriority
  ai_generated: boolean
  github_issue_number?: number | null
  github_pr_url?: string | null
  agent_status?: AgentStatus | null
  order_index: number
  is_current_preview?: boolean
  deployed_at?: string | null
  preview_deployed_at?: string | null
  preview_url?: string | null
  build_id?: string | null
  created_at: string
  updated_at: string
}

export interface DesignSystem {
  id: string
  name: string
  slug: string
  description?: string | null
  version?: string | null
  framework: string
  npm_packages?: string[] | null
  documentation_url?: string | null
  logo_url?: string | null
  preview_image_url?: string | null
  source_ui_concept_id?: string | null
  extracted_at?: string | null
  current_version?: string
  created_at: string
  updated_at: string
}

export interface DesignToken {
  id: string
  design_system_id: string
  category: string
  name: string
  value: string
  css_variable?: string | null
  metadata?: Record<string, any> | null
  created_at: string
}

export interface DesignSystemComponent {
  id: string
  design_system_id: string
  component_name: string
  category: string
  code_template: string
  props_schema?: Record<string, any> | null
  preview_url?: string | null
  usage_example?: string | null
  dependencies?: string[] | null
  created_at: string
  updated_at: string
}

export interface AgentLog {
  id: string
  project_id: string
  ticket_id?: string | null
  action: string
  details?: Record<string, any> | null
  created_at: string
}

export type UiConceptDirection = 'minimal' | 'bold' | 'functional' | 'playful'

export interface UiConceptIteration {
  feedback: string
  html: string
  created_at: string
}

export interface UiConcept {
  id: string
  project_id: string
  direction: UiConceptDirection
  html: string
  selected: boolean
  iterations: UiConceptIteration[]
  created_at: string
  updated_at: string
}

export interface ComponentPreview {
  id: string
  design_system_component_id: string
  variant_name: string
  preview_html: string
  props_values?: Record<string, any> | null
  description?: string | null
  style_config_id?: string | null
  created_at: string
  updated_at: string
}

export interface GeneratedScreen {
  id: string
  design_system_id: string
  screen_type: string
  description?: string | null
  html: string
  screenshot_url?: string | null
  created_at: string
  updated_at: string
}

export interface StyleProperties {
  [key: string]: string
}

export interface ResponsiveOverrides {
  sm?: StyleProperties
  md?: StyleProperties
  lg?: StyleProperties
  xl?: StyleProperties
}

export interface ComponentStyleConfig {
  id: string
  design_system_component_id: string
  variant_name: string
  is_default: boolean
  style_properties: StyleProperties
  tailwind_classes: string[]
  custom_css?: string | null
  responsive_overrides?: ResponsiveOverrides
  created_at: string
  updated_at: string
}

export interface ComponentVersion {
  id: string
  design_system_component_id: string
  version_number: number
  code_template: string
  style_config_snapshot?: Record<string, any> | null
  props_schema?: Record<string, any> | null
  change_description?: string | null
  change_type?: 'style_update' | 'code_update' | 'prop_update' | 'manual' | null
  created_by?: string | null
  created_at: string
}

export interface ComponentTokenBinding {
  id: string
  component_style_config_id: string
  css_property: string
  design_token_id?: string | null
  token_path?: string | null
  created_at: string
  updated_at: string
}

export interface ComponentCustomization {
  id: string
  user_id: string
  design_system_component_id: string
  customization_name: string
  style_overrides: StyleProperties
  base_variant: string
  is_published: boolean
  created_at: string
  updated_at: string
}

export interface Database {
  public: {
    Tables: {
      users: {
        Row: User
        Insert: Omit<User, 'id' | 'created_at'>
        Update: Partial<Omit<User, 'id'>>
      }
      projects: {
        Row: Project
        Insert: Omit<Project, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Project, 'id' | 'user_id' | 'created_at'>>
      }
      prds: {
        Row: PRD
        Insert: Omit<PRD, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<PRD, 'id' | 'project_id' | 'created_at'>>
      }
      tickets: {
        Row: Ticket
        Insert: Omit<Ticket, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Ticket, 'id' | 'project_id' | 'created_at'>>
      }
      design_systems: {
        Row: DesignSystem
        Insert: Omit<DesignSystem, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<DesignSystem, 'id' | 'created_at'>>
      }
      design_tokens: {
        Row: DesignToken
        Insert: Omit<DesignToken, 'id' | 'created_at'>
        Update: Partial<Omit<DesignToken, 'id' | 'design_system_id' | 'created_at'>>
      }
      design_system_components: {
        Row: DesignSystemComponent
        Insert: Omit<DesignSystemComponent, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<DesignSystemComponent, 'id' | 'design_system_id' | 'created_at'>>
      }
      ui_concepts: {
        Row: UiConcept
        Insert: Omit<UiConcept, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<UiConcept, 'id' | 'project_id' | 'created_at'>>
      }
      component_previews: {
        Row: ComponentPreview
        Insert: Omit<ComponentPreview, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<ComponentPreview, 'id' | 'design_system_component_id' | 'created_at'>>
      }
      generated_screens: {
        Row: GeneratedScreen
        Insert: Omit<GeneratedScreen, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<GeneratedScreen, 'id' | 'design_system_id' | 'created_at'>>
      }
      component_style_configs: {
        Row: ComponentStyleConfig
        Insert: Omit<ComponentStyleConfig, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<ComponentStyleConfig, 'id' | 'design_system_component_id' | 'created_at'>>
      }
      component_versions: {
        Row: ComponentVersion
        Insert: Omit<ComponentVersion, 'id' | 'created_at'>
        Update: Partial<Omit<ComponentVersion, 'id' | 'design_system_component_id' | 'created_at'>>
      }
      component_token_bindings: {
        Row: ComponentTokenBinding
        Insert: Omit<ComponentTokenBinding, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<ComponentTokenBinding, 'id' | 'component_style_config_id' | 'created_at'>>
      }
      component_customizations: {
        Row: ComponentCustomization
        Insert: Omit<ComponentCustomization, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<ComponentCustomization, 'id' | 'user_id' | 'design_system_component_id' | 'created_at'>>
      }
      agent_logs: {
        Row: AgentLog
        Insert: Omit<AgentLog, 'id' | 'created_at'>
        Update: Partial<Omit<AgentLog, 'id' | 'created_at'>>
      }
    }
  }
}
