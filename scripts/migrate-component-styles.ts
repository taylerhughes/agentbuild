/**
 * Data Migration Script: Extract Component Styles
 *
 * This script migrates existing design system components to the new
 * Webflow-style architecture by:
 * 1. Extracting inline styles and Tailwind classes from code_template
 * 2. Creating component_style_configs records
 * 3. Creating initial component_versions
 *
 * Run with: npx tsx scripts/migrate-component-styles.ts
 */

import { createClient } from '@supabase/supabase-js'
import { Database } from '../lib/types/database'

// Initialize Supabase client
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing required environment variables:')
  console.error('- NEXT_PUBLIC_SUPABASE_URL')
  console.error('- SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient<Database>(supabaseUrl, supabaseServiceKey)

/**
 * Extract Tailwind classes from HTML/JSX code
 */
function extractTailwindClasses(code: string): string[] {
  const classNameRegex = /className=["']([^"']*)["']/g
  const classes: string[] = []

  let match
  while ((match = classNameRegex.exec(code)) !== null) {
    const classString = match[1]
    classes.push(...classString.split(/\s+/).filter(Boolean))
  }

  return [...new Set(classes)] // Remove duplicates
}

/**
 * Extract inline styles from HTML/JSX code
 */
function extractInlineStyles(code: string): Record<string, string> {
  const styleRegex = /style=\{\{([^}]*)\}\}/g
  const styles: Record<string, string> = {}

  let match
  while ((match = styleRegex.exec(code)) !== null) {
    const styleContent = match[1]

    // Parse style object properties
    const propertyRegex = /(\w+):\s*['"]?([^,'"]+)['"]?/g
    let propMatch
    while ((propMatch = propertyRegex.exec(styleContent)) !== null) {
      const key = propMatch[1]
      const value = propMatch[2].trim()
      styles[key] = value
    }
  }

  return styles
}

/**
 * Convert Tailwind classes to style properties
 * This is a simplified conversion - in production, you'd want a more comprehensive mapping
 */
function tailwindToStyleProperties(classes: string[]): Record<string, string> {
  const styles: Record<string, string> = {}

  for (const cls of classes) {
    // Spacing
    if (cls.match(/^p-(\d+)$/)) {
      const value = cls.split('-')[1]
      styles.padding = `${parseInt(value) * 4}px`
    }
    if (cls.match(/^px-(\d+)$/)) {
      const value = cls.split('-')[1]
      const px = `${parseInt(value) * 4}px`
      styles.paddingLeft = px
      styles.paddingRight = px
    }
    if (cls.match(/^py-(\d+)$/)) {
      const value = cls.split('-')[1]
      const px = `${parseInt(value) * 4}px`
      styles.paddingTop = px
      styles.paddingBottom = px
    }

    // Typography
    if (cls.startsWith('text-')) {
      if (cls.match(/^text-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl)$/)) {
        const sizeMap: Record<string, string> = {
          'xs': '12px', 'sm': '14px', 'base': '16px', 'lg': '18px',
          'xl': '20px', '2xl': '24px', '3xl': '30px', '4xl': '36px',
          '5xl': '48px', '6xl': '60px', '7xl': '72px', '8xl': '96px', '9xl': '128px'
        }
        const size = cls.replace('text-', '')
        styles.fontSize = sizeMap[size] || '16px'
      }
      if (cls.match(/^text-(left|center|right|justify)$/)) {
        styles.textAlign = cls.replace('text-', '')
      }
    }

    if (cls.startsWith('font-')) {
      const weightMap: Record<string, string> = {
        'thin': '100', 'extralight': '200', 'light': '300',
        'normal': '400', 'medium': '500', 'semibold': '600',
        'bold': '700', 'extrabold': '800', 'black': '900'
      }
      const weight = cls.replace('font-', '')
      if (weightMap[weight]) {
        styles.fontWeight = weightMap[weight]
      }
    }

    // Layout
    if (cls === 'flex') styles.display = 'flex'
    if (cls === 'grid') styles.display = 'grid'
    if (cls === 'block') styles.display = 'block'
    if (cls === 'inline-block') styles.display = 'inline-block'

    if (cls === 'flex-row') styles.flexDirection = 'row'
    if (cls === 'flex-col') styles.flexDirection = 'column'

    if (cls.startsWith('justify-')) {
      const value = cls.replace('justify-', '')
      const justifyMap: Record<string, string> = {
        'start': 'flex-start', 'end': 'flex-end', 'center': 'center',
        'between': 'space-between', 'around': 'space-around', 'evenly': 'space-evenly'
      }
      if (justifyMap[value]) {
        styles.justifyContent = justifyMap[value]
      }
    }

    if (cls.startsWith('items-')) {
      const value = cls.replace('items-', '')
      const alignMap: Record<string, string> = {
        'start': 'flex-start', 'end': 'flex-end', 'center': 'center',
        'baseline': 'baseline', 'stretch': 'stretch'
      }
      if (alignMap[value]) {
        styles.alignItems = alignMap[value]
      }
    }

    // Borders
    if (cls.match(/^rounded(-none|-sm|-md|-lg|-xl|-2xl|-3xl|-full)?$/)) {
      const radiusMap: Record<string, string> = {
        'rounded-none': '0px', 'rounded-sm': '2px', 'rounded': '4px',
        'rounded-md': '6px', 'rounded-lg': '8px', 'rounded-xl': '12px',
        'rounded-2xl': '16px', 'rounded-3xl': '24px', 'rounded-full': '9999px'
      }
      styles.borderRadius = radiusMap[cls] || '4px'
    }

    // Shadows
    if (cls.match(/^shadow(-none|-sm|-md|-lg|-xl|-2xl)?$/)) {
      const shadowMap: Record<string, string> = {
        'shadow-none': 'none',
        'shadow-sm': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        'shadow': '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
        'shadow-md': '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
        'shadow-lg': '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
        'shadow-xl': '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
        'shadow-2xl': '0 25px 50px -12px rgb(0 0 0 / 0.25)'
      }
      styles.boxShadow = shadowMap[cls] || shadowMap['shadow']
    }
  }

  return styles
}

/**
 * Clean code template by removing inline styles and keeping structure
 */
function cleanCodeTemplate(code: string): string {
  // Remove inline style objects
  let cleaned = code.replace(/style=\{\{[^}]*\}\}/g, '')

  // This is a simplified version - in production, you'd want to preserve
  // the className structure and just clean up specific inline styles

  return cleaned
}

/**
 * Migrate a single component
 */
async function migrateComponent(componentId: string, userId: string) {
  console.log(`\nMigrating component ${componentId}...`)

  // Fetch component
  const { data: component, error: componentError } = await supabase
    .from('design_system_components')
    .select('*')
    .eq('id', componentId)
    .single()

  if (componentError || !component) {
    console.error(`Error fetching component ${componentId}:`, componentError)
    return
  }

  console.log(`  Component: ${component.component_name}`)

  // Extract Tailwind classes and inline styles
  const tailwindClasses = extractTailwindClasses(component.code_template)
  const inlineStyles = extractInlineStyles(component.code_template)

  console.log(`  Found ${tailwindClasses.length} Tailwind classes`)
  console.log(`  Found ${Object.keys(inlineStyles).length} inline styles`)

  // Convert Tailwind classes to style properties
  const styleProperties = {
    ...tailwindToStyleProperties(tailwindClasses),
    ...inlineStyles
  }

  console.log(`  Extracted ${Object.keys(styleProperties).length} style properties`)

  // Check if style config already exists
  const { data: existingConfig } = await supabase
    .from('component_style_configs')
    .select('id')
    .eq('design_system_component_id', componentId)
    .eq('variant_name', 'default')
    .single()

  if (existingConfig) {
    console.log('  Style config already exists, skipping...')
    return
  }

  // Create style config
  const { data: styleConfig, error: styleError } = await supabase
    .from('component_style_configs')
    .insert({
      design_system_component_id: componentId,
      variant_name: 'default',
      is_default: true,
      style_properties: styleProperties,
      tailwind_classes: tailwindClasses,
      custom_css: null,
      responsive_overrides: {}
    })
    .select()
    .single()

  if (styleError) {
    console.error('  Error creating style config:', styleError)
    return
  }

  console.log('  ✓ Created style config')

  // Create initial version
  const { error: versionError } = await supabase
    .from('component_versions')
    .insert({
      design_system_component_id: componentId,
      version_number: 1,
      code_template: component.code_template,
      style_config_snapshot: { [styleConfig.id]: styleProperties },
      props_schema: component.props_schema,
      change_type: 'manual',
      change_description: 'Initial version from migration',
      created_by: userId
    })

  if (versionError) {
    console.error('  Error creating version:', versionError)
    return
  }

  console.log('  ✓ Created initial version')

  // Optionally: Clean the code template
  // const cleanedTemplate = cleanCodeTemplate(component.code_template)
  // await supabase
  //   .from('design_system_components')
  //   .update({ code_template: cleanedTemplate })
  //   .eq('id', componentId)
}

/**
 * Main migration function
 */
async function migrate() {
  console.log('Starting component style migration...\n')

  // Fetch all design system components
  const { data: components, error } = await supabase
    .from('design_system_components')
    .select(`
      id,
      component_name,
      design_systems!inner (
        projects!inner (
          user_id
        )
      )
    `)

  if (error) {
    console.error('Error fetching components:', error)
    process.exit(1)
  }

  if (!components || components.length === 0) {
    console.log('No components found to migrate.')
    process.exit(0)
  }

  console.log(`Found ${components.length} components to migrate\n`)

  // Migrate each component
  for (const component of components) {
    const componentData = component as any
    const userId = componentData.design_systems.projects.user_id

    try {
      await migrateComponent(component.id, userId)
    } catch (error) {
      console.error(`Error migrating component ${component.id}:`, error)
    }
  }

  console.log('\n✓ Migration complete!')
}

// Run migration
migrate().catch(console.error)
