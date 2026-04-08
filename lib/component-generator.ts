/**
 * Component Code Generator
 * Dynamically generates component code from stored style configurations
 * Implements Webflow-style separation of structure and styling
 */

import { ComponentStyleConfig, DesignToken } from './types/database'

interface StyleProperties {
  [key: string]: string
}

interface GeneratedComponentCode {
  code: string
  tailwindClasses: string[]
  usedTokens: string[]
}

/**
 * Cache for generated component code
 * In production, this should be Redis-backed
 */
const codeCache = new Map<string, { code: string; timestamp: number }>()
const CACHE_TTL = 1000 * 60 * 15 // 15 minutes

/**
 * Convert CSS property name to Tailwind class
 */
function cssPropertyToTailwind(property: string, value: string, tokens: DesignToken[]): string[] {
  const classes: string[] = []

  // Resolve token references first
  const resolvedValue = resolveTokenValue(value, tokens)

  switch (property) {
    // Layout
    case 'display':
      if (resolvedValue === 'flex') classes.push('flex')
      if (resolvedValue === 'inline-flex') classes.push('inline-flex')
      if (resolvedValue === 'grid') classes.push('grid')
      if (resolvedValue === 'inline-grid') classes.push('inline-grid')
      if (resolvedValue === 'block') classes.push('block')
      if (resolvedValue === 'inline-block') classes.push('inline-block')
      if (resolvedValue === 'hidden') classes.push('hidden')
      break

    case 'flexDirection':
      if (resolvedValue === 'row') classes.push('flex-row')
      if (resolvedValue === 'row-reverse') classes.push('flex-row-reverse')
      if (resolvedValue === 'column') classes.push('flex-col')
      if (resolvedValue === 'column-reverse') classes.push('flex-col-reverse')
      break

    case 'justifyContent':
      if (resolvedValue === 'flex-start') classes.push('justify-start')
      if (resolvedValue === 'flex-end') classes.push('justify-end')
      if (resolvedValue === 'center') classes.push('justify-center')
      if (resolvedValue === 'space-between') classes.push('justify-between')
      if (resolvedValue === 'space-around') classes.push('justify-around')
      if (resolvedValue === 'space-evenly') classes.push('justify-evenly')
      break

    case 'alignItems':
      if (resolvedValue === 'flex-start') classes.push('items-start')
      if (resolvedValue === 'flex-end') classes.push('items-end')
      if (resolvedValue === 'center') classes.push('items-center')
      if (resolvedValue === 'baseline') classes.push('items-baseline')
      if (resolvedValue === 'stretch') classes.push('items-stretch')
      break

    case 'gap':
      classes.push(spacingToTailwind('gap', resolvedValue))
      break

    // Spacing
    case 'padding':
      classes.push(spacingToTailwind('p', resolvedValue))
      break
    case 'paddingTop':
      classes.push(spacingToTailwind('pt', resolvedValue))
      break
    case 'paddingRight':
      classes.push(spacingToTailwind('pr', resolvedValue))
      break
    case 'paddingBottom':
      classes.push(spacingToTailwind('pb', resolvedValue))
      break
    case 'paddingLeft':
      classes.push(spacingToTailwind('pl', resolvedValue))
      break
    case 'margin':
      classes.push(spacingToTailwind('m', resolvedValue))
      break
    case 'marginTop':
      classes.push(spacingToTailwind('mt', resolvedValue))
      break
    case 'marginRight':
      classes.push(spacingToTailwind('mr', resolvedValue))
      break
    case 'marginBottom':
      classes.push(spacingToTailwind('mb', resolvedValue))
      break
    case 'marginLeft':
      classes.push(spacingToTailwind('ml', resolvedValue))
      break

    // Sizing
    case 'width':
      classes.push(sizeToTailwind('w', resolvedValue))
      break
    case 'height':
      classes.push(sizeToTailwind('h', resolvedValue))
      break
    case 'minWidth':
      classes.push(sizeToTailwind('min-w', resolvedValue))
      break
    case 'maxWidth':
      classes.push(sizeToTailwind('max-w', resolvedValue))
      break
    case 'minHeight':
      classes.push(sizeToTailwind('min-h', resolvedValue))
      break
    case 'maxHeight':
      classes.push(sizeToTailwind('max-h', resolvedValue))
      break

    // Typography
    case 'fontSize':
      classes.push(fontSizeToTailwind(resolvedValue))
      break
    case 'fontWeight':
      classes.push(fontWeightToTailwind(resolvedValue))
      break
    case 'lineHeight':
      classes.push(lineHeightToTailwind(resolvedValue))
      break
    case 'letterSpacing':
      classes.push(letterSpacingToTailwind(resolvedValue))
      break
    case 'textAlign':
      if (resolvedValue === 'left') classes.push('text-left')
      if (resolvedValue === 'center') classes.push('text-center')
      if (resolvedValue === 'right') classes.push('text-right')
      if (resolvedValue === 'justify') classes.push('text-justify')
      break
    case 'textTransform':
      if (resolvedValue === 'uppercase') classes.push('uppercase')
      if (resolvedValue === 'lowercase') classes.push('lowercase')
      if (resolvedValue === 'capitalize') classes.push('capitalize')
      if (resolvedValue === 'none') classes.push('normal-case')
      break

    // Colors
    case 'color':
      classes.push(colorToTailwind('text', resolvedValue))
      break
    case 'backgroundColor':
      classes.push(colorToTailwind('bg', resolvedValue))
      break

    // Borders
    case 'borderRadius':
      classes.push(borderRadiusToTailwind(resolvedValue))
      break
    case 'borderWidth':
      classes.push(borderWidthToTailwind(resolvedValue))
      break
    case 'borderColor':
      classes.push(colorToTailwind('border', resolvedValue))
      break

    // Effects
    case 'boxShadow':
      classes.push(shadowToTailwind(resolvedValue))
      break
    case 'opacity':
      classes.push(opacityToTailwind(resolvedValue))
      break
  }

  return classes.filter(c => c.length > 0)
}

/**
 * Resolve design token reference to actual value
 */
function resolveTokenValue(value: string, tokens: DesignToken[]): string {
  // Check if value is a CSS variable reference
  const varMatch = value.match(/var\((--[\w-]+)\)/)
  if (varMatch) {
    const cssVar = varMatch[1]
    const token = tokens.find(t => t.css_variable === cssVar)
    return token ? token.value : value
  }
  return value
}

/**
 * Convert spacing value to Tailwind class
 */
function spacingToTailwind(prefix: string, value: string): string {
  const numMatch = value.match(/^(\d+(?:\.\d+)?)(px|rem|em)?$/)
  if (!numMatch) return ''

  const num = parseFloat(numMatch[1])
  const unit = numMatch[2] || 'px'

  if (unit === 'px') {
    // Map px to Tailwind spacing scale
    const spacing: { [key: number]: string } = {
      0: '0', 1: '0.5', 2: '0.5', 4: '1', 6: '1.5', 8: '2', 10: '2.5',
      12: '3', 14: '3.5', 16: '4', 20: '5', 24: '6', 28: '7', 32: '8',
      36: '9', 40: '10', 44: '11', 48: '12', 56: '14', 64: '16', 80: '20',
      96: '24', 112: '28', 128: '32', 144: '36', 160: '40', 176: '44', 192: '48'
    }
    const twValue = spacing[num] || `[${value}]`
    return `${prefix}-${twValue}`
  }

  return `${prefix}-[${value}]`
}

/**
 * Convert size value to Tailwind class
 */
function sizeToTailwind(prefix: string, value: string): string {
  // Handle percentage values
  if (value.endsWith('%')) {
    const sizes: { [key: string]: string } = {
      '25%': '1/4', '33.333333%': '1/3', '50%': '1/2', '66.666667%': '2/3',
      '75%': '3/4', '100%': 'full'
    }
    return `${prefix}-${sizes[value] || `[${value}]`}`
  }

  // Handle auto
  if (value === 'auto') return `${prefix}-auto`

  // Handle fit-content, max-content, min-content
  if (value === 'fit-content') return `${prefix}-fit`
  if (value === 'max-content') return `${prefix}-max`
  if (value === 'min-content') return `${prefix}-min`

  // Handle fixed values
  return spacingToTailwind(prefix, value)
}

/**
 * Convert font size to Tailwind class
 */
function fontSizeToTailwind(value: string): string {
  const sizes: { [key: string]: string } = {
    '12px': 'text-xs', '14px': 'text-sm', '16px': 'text-base',
    '18px': 'text-lg', '20px': 'text-xl', '24px': 'text-2xl',
    '30px': 'text-3xl', '36px': 'text-4xl', '48px': 'text-5xl',
    '60px': 'text-6xl', '72px': 'text-7xl', '96px': 'text-8xl',
    '128px': 'text-9xl'
  }
  return sizes[value] || `text-[${value}]`
}

/**
 * Convert font weight to Tailwind class
 */
function fontWeightToTailwind(value: string): string {
  const weights: { [key: string]: string } = {
    '100': 'font-thin', '200': 'font-extralight', '300': 'font-light',
    '400': 'font-normal', '500': 'font-medium', '600': 'font-semibold',
    '700': 'font-bold', '800': 'font-extrabold', '900': 'font-black',
    'thin': 'font-thin', 'light': 'font-light', 'normal': 'font-normal',
    'medium': 'font-medium', 'semibold': 'font-semibold', 'bold': 'font-bold'
  }
  return weights[value] || `font-[${value}]`
}

/**
 * Convert line height to Tailwind class
 */
function lineHeightToTailwind(value: string): string {
  const heights: { [key: string]: string } = {
    '1': 'leading-none', '1.25': 'leading-tight', '1.375': 'leading-snug',
    '1.5': 'leading-normal', '1.625': 'leading-relaxed', '2': 'leading-loose'
  }
  return heights[value] || `leading-[${value}]`
}

/**
 * Convert letter spacing to Tailwind class
 */
function letterSpacingToTailwind(value: string): string {
  const spacings: { [key: string]: string } = {
    '-0.05em': 'tracking-tighter', '-0.025em': 'tracking-tight',
    '0': 'tracking-normal', '0.025em': 'tracking-wide',
    '0.05em': 'tracking-wider', '0.1em': 'tracking-widest'
  }
  return spacings[value] || `tracking-[${value}]`
}

/**
 * Convert color to Tailwind class
 */
function colorToTailwind(prefix: string, value: string): string {
  // Handle hex colors
  if (value.startsWith('#')) {
    return `${prefix}-[${value}]`
  }

  // Handle rgb/rgba
  if (value.startsWith('rgb')) {
    return `${prefix}-[${value}]`
  }

  // Handle Tailwind color names (will be handled by arbitrary values)
  return `${prefix}-[${value}]`
}

/**
 * Convert border radius to Tailwind class
 */
function borderRadiusToTailwind(value: string): string {
  const radii: { [key: string]: string } = {
    '0px': 'rounded-none', '2px': 'rounded-sm', '4px': 'rounded',
    '6px': 'rounded-md', '8px': 'rounded-lg', '12px': 'rounded-xl',
    '16px': 'rounded-2xl', '24px': 'rounded-3xl', '9999px': 'rounded-full'
  }
  return radii[value] || `rounded-[${value}]`
}

/**
 * Convert border width to Tailwind class
 */
function borderWidthToTailwind(value: string): string {
  const widths: { [key: string]: string } = {
    '0px': 'border-0', '1px': 'border', '2px': 'border-2',
    '4px': 'border-4', '8px': 'border-8'
  }
  return widths[value] || `border-[${value}]`
}

/**
 * Convert box shadow to Tailwind class
 */
function shadowToTailwind(value: string): string {
  const shadows: { [key: string]: string } = {
    'none': 'shadow-none',
    '0 1px 2px 0 rgb(0 0 0 / 0.05)': 'shadow-sm',
    '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)': 'shadow',
    '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)': 'shadow-md',
    '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)': 'shadow-lg',
    '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)': 'shadow-xl',
    '0 25px 50px -12px rgb(0 0 0 / 0.25)': 'shadow-2xl'
  }
  return shadows[value] || `shadow-[${value}]`
}

/**
 * Convert opacity to Tailwind class
 */
function opacityToTailwind(value: string): string {
  const num = parseFloat(value)
  const percentage = Math.round(num * 100)

  const opacities: { [key: number]: string } = {
    0: 'opacity-0', 5: 'opacity-5', 10: 'opacity-10', 20: 'opacity-20',
    25: 'opacity-25', 30: 'opacity-30', 40: 'opacity-40', 50: 'opacity-50',
    60: 'opacity-60', 70: 'opacity-70', 75: 'opacity-75', 80: 'opacity-80',
    90: 'opacity-90', 95: 'opacity-95', 100: 'opacity-100'
  }

  return opacities[percentage] || `opacity-[${value}]`
}

/**
 * Generate component code from style configuration
 */
export async function generateComponentCode(
  codeTemplate: string,
  styleConfig: ComponentStyleConfig,
  tokens: DesignToken[]
): Promise<GeneratedComponentCode> {
  // Check cache first
  const cacheKey = `${styleConfig.design_system_component_id}-${styleConfig.variant_name}-${styleConfig.updated_at}`
  const cached = codeCache.get(cacheKey)

  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return {
      code: cached.code,
      tailwindClasses: styleConfig.tailwind_classes,
      usedTokens: extractUsedTokens(styleConfig.style_properties, tokens)
    }
  }

  // Generate Tailwind classes from style properties
  const tailwindClasses: string[] = []
  const usedTokens: string[] = []

  for (const [property, value] of Object.entries(styleConfig.style_properties)) {
    if (!value) continue

    // Track used tokens
    const varMatch = value.match(/var\((--[\w-]+)\)/)
    if (varMatch) {
      usedTokens.push(varMatch[1])
    }

    // Convert to Tailwind classes
    const classes = cssPropertyToTailwind(property, value, tokens)
    tailwindClasses.push(...classes)
  }

  // Inject classes into code template
  let code = codeTemplate

  // Simple injection: look for className prop and append/replace
  // For now, we'll use a simple approach - in production, use proper AST parsing
  const classNameMatch = code.match(/className="([^"]*)"/)
  if (classNameMatch) {
    const existingClasses = classNameMatch[1]
    const allClasses = [...new Set([...existingClasses.split(' ').filter(Boolean), ...tailwindClasses])]
    code = code.replace(/className="[^"]*"/, `className="${allClasses.join(' ')}"`)
  } else {
    // No className found, add it to first element
    code = code.replace(/^(\s*<[a-zA-Z][^>\/]*)(\/?>)/, `$1 className="${tailwindClasses.join(' ')}"$2`)
  }

  // Add custom CSS if present
  if (styleConfig.custom_css) {
    code = `<>${styleConfig.custom_css}\n${code}</>`
  }

  // Cache the result
  codeCache.set(cacheKey, { code, timestamp: Date.now() })

  return {
    code,
    tailwindClasses,
    usedTokens
  }
}

/**
 * Extract used tokens from style properties
 */
function extractUsedTokens(styleProperties: StyleProperties, tokens: DesignToken[]): string[] {
  const usedTokens: string[] = []

  for (const value of Object.values(styleProperties)) {
    if (!value) continue

    const varMatch = value.match(/var\((--[\w-]+)\)/)
    if (varMatch) {
      const cssVar = varMatch[1]
      const token = tokens.find(t => t.css_variable === cssVar)
      if (token) {
        usedTokens.push(token.name)
      }
    }
  }

  return [...new Set(usedTokens)]
}

/**
 * Clear the code cache (useful for testing or manual refresh)
 */
export function clearCodeCache(): void {
  codeCache.clear()
}
