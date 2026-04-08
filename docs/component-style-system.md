# Component Style System

This document describes the Webflow-style component architecture that enables visual editing of design system components with persistent styles.

## Overview

The component style system separates **structure** from **styling**, allowing users to edit component styles through a visual UI while maintaining clean, reusable code templates.

### Key Features

- **Visual Style Editor**: Webflow-style panel for editing component styles
- **Persistent Styles**: Styles stored as JSON in database, not hardcoded in templates
- **Dynamic Code Generation**: Component code generated on-the-fly from style configurations
- **Version History**: Track all changes with rollback capability
- **Design Token Integration**: Explicit bindings between components and design tokens
- **Multi-Variant Support**: Create multiple style variants for each component

## Architecture

### Database Schema

#### `component_style_configs`
Stores style configurations separate from code templates:
```sql
CREATE TABLE component_style_configs (
  id UUID PRIMARY KEY,
  design_system_component_id UUID REFERENCES design_system_components(id),
  variant_name TEXT NOT NULL DEFAULT 'default',
  is_default BOOLEAN DEFAULT true,
  style_properties JSONB NOT NULL,  -- { "backgroundColor": "#fff", "padding": "16px" }
  tailwind_classes TEXT[],          -- ['bg-white', 'p-4']
  custom_css TEXT,                  -- Optional custom CSS
  responsive_overrides JSONB,       -- Breakpoint-specific styles
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

#### `component_versions`
Tracks component change history:
```sql
CREATE TABLE component_versions (
  id UUID PRIMARY KEY,
  design_system_component_id UUID REFERENCES design_system_components(id),
  version_number INTEGER NOT NULL,
  code_template TEXT NOT NULL,
  style_config_snapshot JSONB,      -- Snapshot of all style configs at this version
  props_schema JSONB,
  change_description TEXT,
  change_type TEXT,                 -- 'style_update' | 'code_update' | 'prop_update' | 'manual'
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP
);
```

#### `component_token_bindings`
Explicit relationships between component styles and design tokens:
```sql
CREATE TABLE component_token_bindings (
  id UUID PRIMARY KEY,
  component_style_config_id UUID REFERENCES component_style_configs(id),
  css_property TEXT NOT NULL,       -- 'backgroundColor', 'color', etc.
  design_token_id UUID REFERENCES design_tokens(id),
  token_path TEXT,                  -- Fallback: 'var(--color-primary)'
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

#### `component_customizations`
User-specific style overrides:
```sql
CREATE TABLE component_customizations (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  design_system_component_id UUID REFERENCES design_system_components(id),
  customization_name TEXT NOT NULL,
  style_overrides JSONB NOT NULL,   -- Only stores CHANGED properties
  base_variant TEXT DEFAULT 'default',
  is_published BOOLEAN DEFAULT false,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

## How It Works

### 1. Style Editing Flow

```
User edits style in UI
  ↓
ComponentEditorPanel updates local state (instant feedback)
  ↓
Debounced save (1 second)
  ↓
PATCH /api/projects/[slug]/components/[id]/styles
  ↓
Update component_style_configs in database
  ↓
Create new component_version record
  ↓
Clear code generation cache
```

### 2. Code Generation Flow

```
Request component code
  ↓
POST /api/projects/[slug]/components/[id]/generate
  ↓
Fetch component code_template + style_properties
  ↓
Convert style_properties → Tailwind classes
  ↓
Inject Tailwind classes into template
  ↓
Return generated code (cached for 15 min)
```

### 3. Component Preview Flow

```
Load ComponentPreview
  ↓
Fetch style_configs from database
  ↓
Apply styles to preview HTML (CSS injection)
  ↓
User opens ComponentEditorPanel
  ↓
Edit styles (real-time preview via CSS)
  ↓
Save to database (persistent)
  ↓
Next load uses saved styles
```

## API Routes

### Style Config Management

**GET** `/api/projects/[slug]/components/[id]/styles`
- Fetch all style configs for a component

**POST** `/api/projects/[slug]/components/[id]/styles`
- Create a new style variant
- Body: `{ variant_name, is_default, style_properties, custom_css, responsive_overrides }`

**PATCH** `/api/projects/[slug]/components/[id]/styles`
- Update an existing style config
- Body: `{ style_config_id, style_properties, custom_css, responsive_overrides }`
- Creates a version snapshot automatically

**DELETE** `/api/projects/[slug]/components/[id]/styles?style_config_id=xxx`
- Delete a style variant (cannot delete default)

### Code Generation

**POST** `/api/projects/[slug]/components/[id]/generate`
- Generate component code from style configuration
- Body: `{ variant_name }`
- Response: `{ component_name, variant_name, code, tailwind_classes, used_tokens }`

### Version History

**GET** `/api/projects/[slug]/components/[id]/versions`
- Fetch version history for a component
- Response: `{ versions: [...] }`

**POST** `/api/projects/[slug]/components/[id]/versions/restore`
- Restore a component to a specific version
- Body: `{ version_number }`
- Creates a new version record with restoration note

## Component Generator

### `lib/component-generator.ts`

Converts style properties to Tailwind classes:

```typescript
import { generateComponentCode } from '@/lib/component-generator'

const result = await generateComponentCode(
  codeTemplate,  // Original component structure
  styleConfig,   // Style configuration from DB
  tokens         // Design tokens for reference resolution
)

// result = {
//   code: string,           // Generated code with Tailwind classes
//   tailwindClasses: [],    // Array of Tailwind classes used
//   usedTokens: []          // Array of design token names used
// }
```

### Supported Style Properties

- **Layout**: `display`, `position`, `flexDirection`, `justifyContent`, `alignItems`, `gap`
- **Spacing**: `padding*`, `margin*`
- **Size**: `width`, `height`, `min*`, `max*`
- **Typography**: `fontSize`, `fontWeight`, `lineHeight`, `letterSpacing`, `textAlign`, `color`
- **Background**: `backgroundColor`, `backgroundImage`
- **Borders**: `borderWidth`, `borderStyle`, `borderColor`, `borderRadius`
- **Effects**: `boxShadow`, `opacity`

### Design Token Resolution

Style properties can reference design tokens:

```json
{
  "backgroundColor": "var(--color-primary)",
  "color": "var(--text-dark)",
  "padding": "var(--spacing-4)"
}
```

The generator automatically resolves these to actual values when generating code.

## Data Migration

### Migrating Existing Components

Run the migration script to extract styles from existing components:

```bash
npx tsx scripts/migrate-component-styles.ts
```

This script:
1. Extracts Tailwind classes from `className` attributes
2. Extracts inline styles from `style` objects
3. Creates `component_style_configs` records
4. Creates initial `component_versions` records
5. Optionally cleans code templates (commented out by default)

## UI Components

### ComponentEditorPanel

Visual style editor with:
- Collapsible sections (Layout, Spacing, Size, Typography, Background, Borders, Effects)
- Visual spacing editor with box model
- Color picker with design token palette
- Auto-save with status indicator
- Real-time preview updates

**Props**:
```typescript
{
  componentId: string
  componentName: string
  projectSlug: string
  styleConfig: ComponentStyleConfig | null
  tokens: DesignToken[]
  onStyleChange: (styles: ComponentStyles) => void
  onClose: () => void
}
```

### ComponentPreview

Component preview with integrated editor:
- Loads style configs from database
- Real-time style preview via CSS injection
- Code view mode
- Variant switching

**Props**:
```typescript
{
  component: DesignSystemComponent
  previews: ComponentPreviewType[]
  tokens: DesignToken[]
  projectSlug: string
}
```

## Caching Strategy

### In-Memory Cache

Generated component code is cached in memory for 15 minutes:

```typescript
const codeCache = new Map<string, { code: string; timestamp: number }>()
const CACHE_TTL = 1000 * 60 * 15 // 15 minutes
```

Cache key format: `${componentId}-${variantName}-${updatedAt}`

### Cache Invalidation

Cache is automatically invalidated when:
- Style config is updated
- Component code template is modified
- Manual cache clear: `clearCodeCache()`

## Best Practices

### 1. Use Design Tokens

Always reference design tokens instead of hardcoded values:

```json
// ✓ Good
{ "color": "var(--text-primary)" }

// ✗ Avoid
{ "color": "#333333" }
```

### 2. Create Variants for Different States

Instead of modifying the default variant, create new variants:

```typescript
// Create "hover" variant
POST /api/projects/[slug]/components/[id]/styles
{
  "variant_name": "hover",
  "is_default": false,
  "style_properties": { ... }
}
```

### 3. Use Version History

Before major changes, check version history to enable easy rollback:

```typescript
// Get versions
GET /api/projects/[slug]/components/[id]/versions

// Restore if needed
POST /api/projects/[slug]/components/[id]/versions/restore
{ "version_number": 3 }
```

### 4. Keep Code Templates Clean

Code templates should focus on structure, not styling:

```tsx
// ✓ Good - Structure only
<button className="">
  {children}
</button>

// ✗ Avoid - Hardcoded styles
<button className="bg-blue-500 px-4 py-2 rounded">
  {children}
</button>
```

## Future Enhancements

- [ ] Redis-backed cache for production
- [ ] AST-based code manipulation for complex transformations
- [ ] Responsive style editor with breakpoint previews
- [ ] Style diff view in version history
- [ ] Bulk style updates across components
- [ ] Style export/import for design system portability
- [ ] Component composition and inheritance
