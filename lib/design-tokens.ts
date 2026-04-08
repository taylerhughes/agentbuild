import { DesignToken } from '@/lib/types/database'

/**
 * Generates CSS custom properties (variables) from design tokens
 */
export function generateCSSVariables(tokens: DesignToken[]): string {
  const cssVars = tokens
    .filter(token => token.css_variable)
    .map(token => `  ${token.css_variable}: ${token.value};`)
    .join('\n')

  return `:root {
${cssVars}
}`
}

/**
 * Generates a style tag with CSS variables from tokens
 */
export function generateTokenStyleTag(tokens: DesignToken[]): string {
  return `<style>
${generateCSSVariables(tokens)}
</style>`
}

/**
 * Injects design token CSS variables into HTML
 * Useful for previewing components with live token values
 */
export function injectTokensIntoHTML(html: string, tokens: DesignToken[]): string {
  const styleTag = generateTokenStyleTag(tokens)

  // Try to inject after <head> tag
  if (html.includes('<head>')) {
    return html.replace('<head>', `<head>\n${styleTag}`)
  }

  // Try to inject at the beginning of <body>
  if (html.includes('<body>')) {
    return html.replace('<body>', `<body>\n${styleTag}`)
  }

  // If no head or body, prepend to the HTML
  return styleTag + '\n' + html
}
