'use client'

import { useState, useEffect } from 'react'
import { DesignToken, ComponentStyleConfig } from '@/lib/types/database'
import { ElementNode } from '@/lib/html-parser'
import ElementBreadcrumb from './element-breadcrumb'

interface ComponentStyles {
  // Layout
  display?: string
  position?: string
  flexDirection?: string
  justifyContent?: string
  alignItems?: string
  flexWrap?: string

  // Spacing
  paddingTop?: string
  paddingRight?: string
  paddingBottom?: string
  paddingLeft?: string
  marginTop?: string
  marginRight?: string
  marginBottom?: string
  marginLeft?: string
  gap?: string

  // Size
  width?: string
  height?: string
  minWidth?: string
  minHeight?: string
  maxWidth?: string
  maxHeight?: string

  // Typography
  fontFamily?: string
  fontSize?: string
  fontWeight?: string
  lineHeight?: string
  letterSpacing?: string
  textAlign?: string
  color?: string

  // Background
  backgroundColor?: string
  backgroundImage?: string

  // Borders
  borderWidth?: string
  borderStyle?: string
  borderColor?: string
  borderRadius?: string

  // Effects
  boxShadow?: string
  opacity?: string

  // Other
  [key: string]: string | undefined
}

interface ComponentEditorPanelProps {
  componentId: string
  componentName: string
  projectSlug: string
  styleConfig: ComponentStyleConfig | null
  tokens: DesignToken[]
  selectedElement: ElementNode | null
  breadcrumb: ElementNode[]
  onStyleChange: (styles: ComponentStyles) => void
  onClose: () => void
  onSelectElement: (elementId: string) => void
}

export default function ComponentEditorPanel({
  componentId,
  componentName,
  projectSlug,
  styleConfig,
  tokens,
  selectedElement,
  breadcrumb,
  onStyleChange,
  onClose,
  onSelectElement,
}: ComponentEditorPanelProps) {
  const [styles, setStyles] = useState<ComponentStyles>(styleConfig?.style_properties || {})
  const [activeSection, setActiveSection] = useState<string>('layout')
  const [isSaving, setIsSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  // Disable editing when no element is selected
  const isDisabled = !selectedElement

  // Debounced save to database
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (saveStatus === 'saving') {
        await saveToDatabase()
      }
    }, 1000) // Save after 1 second of no changes

    return () => clearTimeout(timer)
  }, [styles, saveStatus])

  const saveToDatabase = async () => {
    if (!styleConfig) {
      // Create new style config if it doesn't exist
      try {
        const response = await fetch(`/api/projects/${projectSlug}/components/${componentId}/styles`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            variant_name: 'default',
            is_default: true,
            style_properties: styles
          })
        })

        if (!response.ok) {
          throw new Error('Failed to create style config')
        }

        setSaveStatus('saved')
        setTimeout(() => setSaveStatus('idle'), 2000)
      } catch (error) {
        console.error('Error creating style config:', error)
        setSaveStatus('error')
        setTimeout(() => setSaveStatus('idle'), 3000)
      }
    } else {
      // Update existing style config
      try {
        const response = await fetch(`/api/projects/${projectSlug}/components/${componentId}/styles`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            style_config_id: styleConfig.id,
            style_properties: styles
          })
        })

        if (!response.ok) {
          throw new Error('Failed to update style config')
        }

        setSaveStatus('saved')
        setTimeout(() => setSaveStatus('idle'), 2000)
      } catch (error) {
        console.error('Error updating style config:', error)
        setSaveStatus('error')
        setTimeout(() => setSaveStatus('idle'), 3000)
      }
    }
  }

  const updateStyle = (key: keyof ComponentStyles, value: string) => {
    const newStyles = { ...styles, [key]: value }
    setStyles(newStyles)
    onStyleChange(newStyles)
    setSaveStatus('saving')
  }

  const getTokensByCategory = (category: string) => {
    return tokens.filter(t => t.category === category)
  }

  const SpacingInput = ({
    label,
    value,
    onChange,
    icon
  }: {
    label: string
    value?: string
    onChange: (val: string) => void
    icon: string
  }) => (
    <div className="flex items-center gap-1">
      <span className="text-xs text-gray-500 w-4">{icon}</span>
      <input
        type="text"
        value={value || '0'}
        onChange={(e) => onChange(e.target.value)}
        className="w-12 px-1 py-0.5 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-center"
        placeholder="0"
      />
    </div>
  )

  const Section = ({
    title,
    id,
    children
  }: {
    title: string
    id: string
    children: React.ReactNode
  }) => {
    const isActive = activeSection === id

    return (
      <div className="border-b border-gray-200">
        <button
          onClick={() => setActiveSection(isActive ? '' : id)}
          className="w-full px-4 py-2 flex items-center justify-between hover:bg-gray-50 text-left"
        >
          <span className="text-xs font-semibold text-gray-900 uppercase tracking-wide">
            {title}
          </span>
          <svg
            className={`w-4 h-4 text-gray-500 transition-transform ${isActive ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        {isActive && (
          <div className="px-4 py-3 space-y-3 bg-gray-50">
            {children}
          </div>
        )}
      </div>
    )
  }

  const Select = ({
    label,
    value,
    options,
    onChange
  }: {
    label: string
    value?: string
    options: { value: string; label: string }[]
    onChange: (val: string) => void
  }) => (
    <div>
      <label className="block text-xs font-medium text-gray-700 mb-1">{label}</label>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        <option value="">None</option>
        {options.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  )

  const Input = ({
    label,
    value,
    onChange,
    placeholder,
    type = 'text'
  }: {
    label: string
    value?: string
    onChange: (val: string) => void
    placeholder?: string
    type?: string
  }) => (
    <div>
      <label className="block text-xs font-medium text-gray-700 mb-1">{label}</label>
      <input
        type={type}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
      />
    </div>
  )

  const ColorInput = ({
    label,
    value,
    onChange
  }: {
    label: string
    value?: string
    onChange: (val: string) => void
  }) => {
    const colorTokens = getTokensByCategory('colors')

    return (
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">{label}</label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={value || ''}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Color or token"
              className="w-full px-2 py-1.5 pr-8 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <input
              type="color"
              value={value || '#000000'}
              onChange={(e) => onChange(e.target.value)}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6 border-0 rounded cursor-pointer"
            />
          </div>
        </div>
        {colorTokens.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {colorTokens.slice(0, 8).map(token => (
              <button
                key={token.id}
                onClick={() => onChange(`var(${token.css_variable})`)}
                title={token.name}
                className="w-6 h-6 rounded border border-gray-300 hover:scale-110 transition-transform"
                style={{ backgroundColor: token.value }}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="w-80 h-full bg-white border-l border-gray-200 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">{componentName}</h3>
            <p className="text-xs text-gray-500 mt-0.5">Style Editor</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 rounded hover:bg-gray-100"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Breadcrumb */}
        {breadcrumb.length > 0 && (
          <div className="mt-3 pt-3 border-t border-gray-100">
            <ElementBreadcrumb
              breadcrumb={breadcrumb}
              onSelectElement={onSelectElement}
            />
          </div>
        )}

        {/* Save status indicator */}
        <div className="mt-2 flex items-center gap-2">
          {saveStatus === 'saving' && (
            <div className="flex items-center gap-1 text-xs text-gray-600">
              <svg className="animate-spin h-3 w-3" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>Saving...</span>
            </div>
          )}
          {saveStatus === 'saved' && (
            <div className="flex items-center gap-1 text-xs text-green-600">
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span>Saved</span>
            </div>
          )}
          {saveStatus === 'error' && (
            <div className="flex items-center gap-1 text-xs text-red-600">
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
              <span>Error saving</span>
            </div>
          )}
        </div>
      </div>

      {/* No Selection Message */}
      {isDisabled && (
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="text-center max-w-sm">
            <div className="mb-4 inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100">
              <svg className="w-8 h-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
              </svg>
            </div>
            <h4 className="text-sm font-semibold text-gray-900 mb-2">No Element Selected</h4>
            <p className="text-xs text-gray-600">
              Select an element from the navigator or click an element in the preview to edit its styles.
            </p>
          </div>
        </div>
      )}

      {/* Sections */}
      {!isDisabled && (
        <div className="flex-1 overflow-y-auto">
          {/* Layout Section */}
          <Section title="Layout" id="layout">
          <Select
            label="Display"
            value={styles.display}
            options={[
              { value: 'block', label: 'Block' },
              { value: 'inline-block', label: 'Inline Block' },
              { value: 'flex', label: 'Flex' },
              { value: 'inline-flex', label: 'Inline Flex' },
              { value: 'grid', label: 'Grid' },
              { value: 'none', label: 'None' },
            ]}
            onChange={(val) => updateStyle('display', val)}
          />

          {(styles.display === 'flex' || styles.display === 'inline-flex') && (
            <>
              <Select
                label="Direction"
                value={styles.flexDirection}
                options={[
                  { value: 'row', label: 'Horizontal →' },
                  { value: 'column', label: 'Vertical ↓' },
                  { value: 'row-reverse', label: 'Horizontal ←' },
                  { value: 'column-reverse', label: 'Vertical ↑' },
                ]}
                onChange={(val) => updateStyle('flexDirection', val)}
              />

              <Select
                label="Justify"
                value={styles.justifyContent}
                options={[
                  { value: 'flex-start', label: 'Start' },
                  { value: 'center', label: 'Center' },
                  { value: 'flex-end', label: 'End' },
                  { value: 'space-between', label: 'Space Between' },
                  { value: 'space-around', label: 'Space Around' },
                  { value: 'space-evenly', label: 'Space Evenly' },
                ]}
                onChange={(val) => updateStyle('justifyContent', val)}
              />

              <Select
                label="Align"
                value={styles.alignItems}
                options={[
                  { value: 'flex-start', label: 'Start' },
                  { value: 'center', label: 'Center' },
                  { value: 'flex-end', label: 'End' },
                  { value: 'stretch', label: 'Stretch' },
                  { value: 'baseline', label: 'Baseline' },
                ]}
                onChange={(val) => updateStyle('alignItems', val)}
              />

              <Select
                label="Wrap"
                value={styles.flexWrap}
                options={[
                  { value: 'nowrap', label: 'No Wrap' },
                  { value: 'wrap', label: 'Wrap' },
                  { value: 'wrap-reverse', label: 'Wrap Reverse' },
                ]}
                onChange={(val) => updateStyle('flexWrap', val)}
              />

              <Input
                label="Gap"
                value={styles.gap}
                onChange={(val) => updateStyle('gap', val)}
                placeholder="16px"
              />
            </>
          )}

          <Select
            label="Position"
            value={styles.position}
            options={[
              { value: 'static', label: 'Static' },
              { value: 'relative', label: 'Relative' },
              { value: 'absolute', label: 'Absolute' },
              { value: 'fixed', label: 'Fixed' },
              { value: 'sticky', label: 'Sticky' },
            ]}
            onChange={(val) => updateStyle('position', val)}
          />
        </Section>

        {/* Spacing Section */}
        <Section title="Spacing" id="spacing">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-2">Padding</label>
            <div className="bg-gray-100 rounded p-3">
              <div className="grid grid-cols-3 gap-2 items-center">
                <div></div>
                <SpacingInput
                  label="Top"
                  icon="↑"
                  value={styles.paddingTop}
                  onChange={(val) => updateStyle('paddingTop', val)}
                />
                <div></div>

                <SpacingInput
                  label="Left"
                  icon="←"
                  value={styles.paddingLeft}
                  onChange={(val) => updateStyle('paddingLeft', val)}
                />
                <div className="flex items-center justify-center">
                  <div className="w-12 h-12 bg-blue-100 rounded flex items-center justify-center">
                    <span className="text-xs text-blue-600 font-mono">P</span>
                  </div>
                </div>
                <SpacingInput
                  label="Right"
                  icon="→"
                  value={styles.paddingRight}
                  onChange={(val) => updateStyle('paddingRight', val)}
                />

                <div></div>
                <SpacingInput
                  label="Bottom"
                  icon="↓"
                  value={styles.paddingBottom}
                  onChange={(val) => updateStyle('paddingBottom', val)}
                />
                <div></div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-2">Margin</label>
            <div className="bg-gray-100 rounded p-3">
              <div className="grid grid-cols-3 gap-2 items-center">
                <div></div>
                <SpacingInput
                  label="Top"
                  icon="↑"
                  value={styles.marginTop}
                  onChange={(val) => updateStyle('marginTop', val)}
                />
                <div></div>

                <SpacingInput
                  label="Left"
                  icon="←"
                  value={styles.marginLeft}
                  onChange={(val) => updateStyle('marginLeft', val)}
                />
                <div className="flex items-center justify-center">
                  <div className="w-12 h-12 bg-orange-100 rounded flex items-center justify-center">
                    <span className="text-xs text-orange-600 font-mono">M</span>
                  </div>
                </div>
                <SpacingInput
                  label="Right"
                  icon="→"
                  value={styles.marginRight}
                  onChange={(val) => updateStyle('marginRight', val)}
                />

                <div></div>
                <SpacingInput
                  label="Bottom"
                  icon="↓"
                  value={styles.marginBottom}
                  onChange={(val) => updateStyle('marginBottom', val)}
                />
                <div></div>
              </div>
            </div>
          </div>
        </Section>

        {/* Size Section */}
        <Section title="Size" id="size">
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Width"
              value={styles.width}
              onChange={(val) => updateStyle('width', val)}
              placeholder="auto"
            />
            <Input
              label="Height"
              value={styles.height}
              onChange={(val) => updateStyle('height', val)}
              placeholder="auto"
            />
            <Input
              label="Min Width"
              value={styles.minWidth}
              onChange={(val) => updateStyle('minWidth', val)}
              placeholder="0"
            />
            <Input
              label="Min Height"
              value={styles.minHeight}
              onChange={(val) => updateStyle('minHeight', val)}
              placeholder="0"
            />
            <Input
              label="Max Width"
              value={styles.maxWidth}
              onChange={(val) => updateStyle('maxWidth', val)}
              placeholder="none"
            />
            <Input
              label="Max Height"
              value={styles.maxHeight}
              onChange={(val) => updateStyle('maxHeight', val)}
              placeholder="none"
            />
          </div>
        </Section>

        {/* Typography Section */}
        <Section title="Typography" id="typography">
          <Input
            label="Font Family"
            value={styles.fontFamily}
            onChange={(val) => updateStyle('fontFamily', val)}
            placeholder="inherit"
          />

          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Font Size"
              value={styles.fontSize}
              onChange={(val) => updateStyle('fontSize', val)}
              placeholder="16px"
            />
            <Select
              label="Font Weight"
              value={styles.fontWeight}
              options={[
                { value: '300', label: 'Light' },
                { value: '400', label: 'Regular' },
                { value: '500', label: 'Medium' },
                { value: '600', label: 'Semibold' },
                { value: '700', label: 'Bold' },
                { value: '800', label: 'Extrabold' },
              ]}
              onChange={(val) => updateStyle('fontWeight', val)}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Line Height"
              value={styles.lineHeight}
              onChange={(val) => updateStyle('lineHeight', val)}
              placeholder="1.5"
            />
            <Input
              label="Letter Spacing"
              value={styles.letterSpacing}
              onChange={(val) => updateStyle('letterSpacing', val)}
              placeholder="0"
            />
          </div>

          <Select
            label="Text Align"
            value={styles.textAlign}
            options={[
              { value: 'left', label: 'Left' },
              { value: 'center', label: 'Center' },
              { value: 'right', label: 'Right' },
              { value: 'justify', label: 'Justify' },
            ]}
            onChange={(val) => updateStyle('textAlign', val)}
          />

          <ColorInput
            label="Text Color"
            value={styles.color}
            onChange={(val) => updateStyle('color', val)}
          />
        </Section>

        {/* Background Section */}
        <Section title="Background" id="background">
          <ColorInput
            label="Background Color"
            value={styles.backgroundColor}
            onChange={(val) => updateStyle('backgroundColor', val)}
          />
        </Section>

        {/* Borders Section */}
        <Section title="Borders" id="borders">
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Border Width"
              value={styles.borderWidth}
              onChange={(val) => updateStyle('borderWidth', val)}
              placeholder="0"
            />
            <Select
              label="Border Style"
              value={styles.borderStyle}
              options={[
                { value: 'solid', label: 'Solid' },
                { value: 'dashed', label: 'Dashed' },
                { value: 'dotted', label: 'Dotted' },
                { value: 'double', label: 'Double' },
                { value: 'none', label: 'None' },
              ]}
              onChange={(val) => updateStyle('borderStyle', val)}
            />
          </div>

          <ColorInput
            label="Border Color"
            value={styles.borderColor}
            onChange={(val) => updateStyle('borderColor', val)}
          />

          <Input
            label="Border Radius"
            value={styles.borderRadius}
            onChange={(val) => updateStyle('borderRadius', val)}
            placeholder="0"
          />
        </Section>

        {/* Effects Section */}
        <Section title="Effects" id="effects">
          <Input
            label="Box Shadow"
            value={styles.boxShadow}
            onChange={(val) => updateStyle('boxShadow', val)}
            placeholder="0 2px 4px rgba(0,0,0,0.1)"
          />

          <Input
            label="Opacity"
            value={styles.opacity}
            onChange={(val) => updateStyle('opacity', val)}
            placeholder="1"
            type="number"
          />
        </Section>
        </div>
      )}
    </div>
  )
}
