'use client'

import { useState, useMemo, useEffect, useRef } from 'react'
import { DesignSystemComponent, ComponentPreview as ComponentPreviewType, DesignToken, ComponentStyleConfig } from '@/lib/types/database'
import { injectTokensIntoHTML } from '@/lib/design-tokens'
import ComponentEditorPanel from './component-editor-panel'
import HtmlNavigator from './html-navigator'
import { parseHtmlToTree, injectElementIds, findElementById, getElementBreadcrumb, ElementNode } from '@/lib/html-parser'

interface ComponentStyles {
  [key: string]: string | undefined
}

interface ComponentPreviewProps {
  component: DesignSystemComponent
  previews: ComponentPreviewType[]
  tokens?: DesignToken[]
  projectSlug: string
}

export default function ComponentPreview({ component, previews, tokens = [], projectSlug }: ComponentPreviewProps) {
  const [selectedVariant, setSelectedVariant] = useState<string>(
    previews.length > 0 ? previews[0].variant_name : 'default'
  )
  const [showCode, setShowCode] = useState(false)
  const [showEditor, setShowEditor] = useState(false)
  const [customStyles, setCustomStyles] = useState<ComponentStyles>({})
  const [styleConfig, setStyleConfig] = useState<ComponentStyleConfig | null>(null)
  const [isLoadingStyles, setIsLoadingStyles] = useState(false)
  const [generatedCode, setGeneratedCode] = useState<string | null>(null)

  // Element selection state
  const [elementTree, setElementTree] = useState<ElementNode[]>([])
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null)
  const [selectedElement, setSelectedElement] = useState<ElementNode | null>(null)
  const previewRef = useRef<HTMLDivElement>(null)

  // Parse HTML into tree structure when preview changes
  useEffect(() => {
    const currentPreview = previews.find(p => p.variant_name === selectedVariant)
    if (currentPreview?.preview_html) {
      const tree = parseHtmlToTree(currentPreview.preview_html)
      setElementTree(tree)
      setSelectedElementId(null)
      setSelectedElement(null)
    }
  }, [selectedVariant, previews])

  // Update selected element when ID changes
  useEffect(() => {
    if (selectedElementId && elementTree.length > 0) {
      const element = findElementById(elementTree, selectedElementId)
      setSelectedElement(element)
    } else {
      setSelectedElement(null)
    }
  }, [selectedElementId, elementTree])

  // Add click handlers to preview elements
  useEffect(() => {
    if (!previewRef.current) return

    const handleElementClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      const elementId = target.getAttribute('data-element-id')

      if (elementId) {
        e.stopPropagation()
        setSelectedElementId(elementId)
      }
    }

    const preview = previewRef.current
    preview.addEventListener('click', handleElementClick, true)

    return () => {
      preview.removeEventListener('click', handleElementClick, true)
    }
  }, [])

  // Fetch style configs on mount
  useEffect(() => {
    fetchStyleConfig()
  }, [component.id])

  // Regenerate code when styles change
  useEffect(() => {
    if (styleConfig && Object.keys(customStyles).length > 0) {
      generateCode()
    }
  }, [customStyles, styleConfig])

  const fetchStyleConfig = async () => {
    setIsLoadingStyles(true)
    try {
      const response = await fetch(`/api/projects/${projectSlug}/components/${component.id}/styles`)
      if (response.ok) {
        const { styleConfigs } = await response.json()
        const defaultConfig = styleConfigs.find((c: ComponentStyleConfig) => c.is_default) || styleConfigs[0]
        if (defaultConfig) {
          setStyleConfig(defaultConfig)
          setCustomStyles(defaultConfig.style_properties || {})
        }
      }
    } catch (error) {
      console.error('Error fetching style config:', error)
    } finally {
      setIsLoadingStyles(false)
    }
  }

  const generateCode = async () => {
    try {
      const response = await fetch(`/api/projects/${projectSlug}/components/${component.id}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variant_name: selectedVariant
        })
      })

      if (response.ok) {
        const { code } = await response.json()
        setGeneratedCode(code)
      }
    } catch (error) {
      console.error('Error generating code:', error)
    }
  }

  const currentPreview = previews.find(p => p.variant_name === selectedVariant)

  // Apply custom styles to preview HTML
  const applyStylesToHTML = (html: string, styles: ComponentStyles, targetElementId?: string): string => {
    if (Object.keys(styles).length === 0 || !html) return html

    // Create CSS rule from styles
    const cssRules = Object.entries(styles)
      .filter(([_, value]) => value && value.trim())
      .map(([key, value]) => {
        // Convert camelCase to kebab-case
        const cssKey = key.replace(/([A-Z])/g, '-$1').toLowerCase()
        return `  ${cssKey}: ${value} !important;`
      })
      .join('\n')

    if (!cssRules) return html

    // Create a style tag targeting specific element or all elements
    const selector = targetElementId
      ? `[data-element-id="${targetElementId}"]`
      : '.component-preview-root *'

    const styleTag = `<style>
${selector} {
${cssRules}
}
</style>`

    // Add class to first element and inject style tag
    let modifiedHtml = html.replace(/^(\s*<[a-zA-Z][^>]*)(>)/, `$1 class="component-preview-root"$2`)

    // Inject style tag at the beginning
    modifiedHtml = styleTag + modifiedHtml

    return modifiedHtml
  }

  // Inject live token values and custom styles into preview HTML
  const previewHTML = useMemo(() => {
    if (!currentPreview) return ''

    // Start with base HTML
    let html = tokens.length > 0
      ? injectTokensIntoHTML(currentPreview.preview_html, tokens)
      : currentPreview.preview_html

    // Inject element IDs for selection
    if (elementTree.length > 0) {
      html = injectElementIds(html, elementTree)
    }

    // Apply custom styles using CSS injection
    // Target specific element if one is selected
    if (Object.keys(customStyles).length > 0) {
      html = applyStylesToHTML(html, customStyles, selectedElementId || undefined)
    }

    // Add selection highlighting
    if (selectedElementId) {
      html = `<style>
[data-element-id="${selectedElementId}"] {
  outline: 2px solid #3b82f6 !important;
  outline-offset: 2px !important;
}
</style>` + html
    }

    return html
  }, [currentPreview, tokens, customStyles, elementTree, selectedElementId])

  const handleStyleChange = (newStyles: ComponentStyles) => {
    setCustomStyles(newStyles)
  }

  const handleSelectElement = (elementId: string) => {
    setSelectedElementId(elementId)
  }

  return (
    <div className="flex h-full">
      {/* HTML Navigator - Show when editor is open */}
      {showEditor && (
        <HtmlNavigator
          tree={elementTree}
          selectedElementId={selectedElementId}
          onSelectElement={handleSelectElement}
        />
      )}

      <div className="flex-1 bg-white rounded-lg border border-gray-200 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">{component.component_name}</h3>
              <p className="text-xs text-gray-500 mt-0.5">{component.category}</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowEditor(!showEditor)}
                className={`
                  px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1
                  ${showEditor
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-700 bg-gray-100 hover:bg-gray-200'
                  }
                `}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                </svg>
                {showEditor ? 'Close Editor' : 'Edit Styles'}
              </button>
              <button
                onClick={() => setShowCode(!showCode)}
                className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
              >
                {showCode ? 'Hide Code' : 'Show Code'}
              </button>
            </div>
          </div>
        </div>

        {/* Variant tabs */}
        {previews.length > 0 && (
          <div className="border-b border-gray-200 px-6">
            <div className="flex gap-1 -mb-px">
              {previews.map((preview) => (
                <button
                  key={preview.variant_name}
                  onClick={() => setSelectedVariant(preview.variant_name)}
                  className={`
                    px-4 py-2 text-sm font-medium border-b-2 transition-colors
                    ${selectedVariant === preview.variant_name
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                    }
                  `}
                >
                  {preview.variant_name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Preview area */}
        <div className="flex-1 p-6 overflow-y-auto">
          {showCode ? (
            <div className="space-y-4">
              {/* Component code */}
              <div>
                <h4 className="text-xs font-semibold text-gray-700 mb-2">Component</h4>
                <pre className="bg-gray-50 rounded-lg p-4 text-xs overflow-x-auto border border-gray-200">
                  <code>{component.code_template}</code>
                </pre>
              </div>

            {/* Usage example */}
            {component.usage_example && (
              <div>
                <h4 className="text-xs font-semibold text-gray-700 mb-2">Usage</h4>
                <pre className="bg-gray-50 rounded-lg p-4 text-xs overflow-x-auto border border-gray-200">
                  <code>{component.usage_example}</code>
                </pre>
              </div>
            )}

            {/* Props schema */}
            {component.props_schema && Object.keys(component.props_schema).length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-gray-700 mb-2">Props</h4>
                <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-2 font-semibold">Prop</th>
                        <th className="text-left py-2 font-semibold">Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(component.props_schema).map(([key, value]) => (
                        <tr key={key} className="border-b border-gray-100 last:border-0">
                          <td className="py-2 font-mono">{key}</td>
                          <td className="py-2 font-mono text-gray-600">{String(value)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-gray-50 rounded-lg p-8 border border-gray-200">
            {currentPreview ? (
              <div>
                {currentPreview.description && (
                  <p className="text-xs text-gray-600 mb-4">{currentPreview.description}</p>
                )}
                <div
                  ref={previewRef}
                  className="bg-white p-6 rounded border border-gray-300 cursor-pointer"
                  dangerouslySetInnerHTML={{ __html: previewHTML }}
                />
              </div>
            ) : (
              <div className="text-center text-gray-500 py-8">
                <p className="text-sm">No preview available</p>
                <p className="text-xs mt-1">Click "Show Code" to view the component code</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>

      {/* Editor Panel */}
      {showEditor && (
        <ComponentEditorPanel
          componentId={component.id}
          componentName={component.component_name}
          projectSlug={projectSlug}
          styleConfig={styleConfig}
          tokens={tokens}
          selectedElement={selectedElement}
          breadcrumb={getElementBreadcrumb(elementTree, selectedElementId || '')}
          onStyleChange={handleStyleChange}
          onClose={() => setShowEditor(false)}
          onSelectElement={handleSelectElement}
        />
      )}
    </div>
  )
}
