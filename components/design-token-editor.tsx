'use client'

import { useState, useEffect } from 'react'
import { DesignToken } from '@/lib/types/database'

interface DesignTokenEditorProps {
  tokens: DesignToken[]
  onTokenUpdate: (tokenId: string, newValue: string) => Promise<void>
  onClose: () => void
}

type TokensByCategory = Record<string, DesignToken[]>

export default function DesignTokenEditor({
  tokens,
  onTokenUpdate,
  onClose,
}: DesignTokenEditorProps) {
  const [editingToken, setEditingToken] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const tokensByCategory = tokens.reduce((acc, token) => {
    if (!acc[token.category]) {
      acc[token.category] = []
    }
    acc[token.category].push(token)
    return acc
  }, {} as TokensByCategory)

  const filteredCategories = Object.entries(tokensByCategory).reduce((acc, [category, categoryTokens]) => {
    const filtered = categoryTokens.filter(token =>
      token.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      token.value.toLowerCase().includes(searchQuery.toLowerCase()) ||
      token.css_variable?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    if (filtered.length > 0) {
      acc[category] = filtered
    }
    return acc
  }, {} as TokensByCategory)

  const handleEdit = (token: DesignToken) => {
    setEditingToken(token.id)
    setEditValue(token.value)
  }

  const handleSave = async (tokenId: string) => {
    if (!editValue.trim()) return

    setIsSaving(true)
    try {
      await onTokenUpdate(tokenId, editValue.trim())
      setEditingToken(null)
    } catch (error) {
      console.error('Error saving token:', error)
      alert('Failed to save token. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    setEditingToken(null)
    setEditValue('')
  }

  const handleKeyDown = (e: React.KeyboardEvent, tokenId: string) => {
    if (e.key === 'Enter') {
      handleSave(tokenId)
    } else if (e.key === 'Escape') {
      handleCancel()
    }
  }

  const renderTokenValue = (token: DesignToken) => {
    const isEditing = editingToken === token.id

    if (token.category === 'colors') {
      return (
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-lg border-2 border-gray-300 shadow-sm flex-shrink-0"
            style={{ backgroundColor: isEditing ? editValue : token.value }}
          />
          {isEditing ? (
            <div className="flex-1 flex items-center gap-2">
              <input
                type="text"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, token.id)}
                className="flex-1 px-2 py-1 text-sm font-mono border border-blue-500 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="#000000"
                autoFocus
              />
              <input
                type="color"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="w-8 h-8 rounded cursor-pointer"
              />
            </div>
          ) : (
            <code className="text-sm text-gray-700 font-mono">{token.value}</code>
          )}
        </div>
      )
    }

    if (isEditing) {
      return (
        <input
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={(e) => handleKeyDown(e, token.id)}
          className="w-full px-2 py-1 text-sm font-mono border border-blue-500 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder={token.category === 'typography' ? '16px' : '8px'}
          autoFocus
        />
      )
    }

    return (
      <code className="text-sm text-gray-700 font-mono">{token.value}</code>
    )
  }

  const categoryIcons: Record<string, string> = {
    colors: '🎨',
    typography: '📝',
    spacing: '📏',
    shadows: '🌑',
    borders: '⬜',
  }

  const categoryLabels: Record<string, string> = {
    colors: 'Colors',
    typography: 'Typography',
    spacing: 'Spacing',
    shadows: 'Shadows',
    borders: 'Borders',
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Design Token Editor</h2>
            <p className="text-sm text-gray-600 mt-0.5">
              Edit your design tokens and see changes in real-time
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="px-6 py-3 border-b border-gray-200">
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tokens..."
              className="w-full px-4 py-2 pl-10 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <svg
              className="absolute left-3 top-2.5 w-4 h-4 text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Token List */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {Object.keys(filteredCategories).length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <p className="text-sm">No tokens found matching "{searchQuery}"</p>
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(filteredCategories).map(([category, categoryTokens]) => (
                <div key={category}>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-lg">{categoryIcons[category] || '⚙️'}</span>
                    <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      {categoryLabels[category] || category}
                    </h3>
                    <div className="flex-1 h-px bg-gray-200" />
                  </div>

                  <div className="space-y-2">
                    {categoryTokens.map((token) => (
                      <div
                        key={token.id}
                        className={`
                          group p-4 rounded-lg border-2 transition-all
                          ${editingToken === token.id
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                          }
                        `}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="text-sm font-semibold text-gray-900">
                                {token.name}
                              </h4>
                              {token.css_variable && (
                                <code className="text-xs text-gray-500 font-mono bg-gray-100 px-2 py-0.5 rounded">
                                  {token.css_variable}
                                </code>
                              )}
                            </div>
                            {token.metadata?.usage && (
                              <p className="text-xs text-gray-600 mb-2">{token.metadata.usage}</p>
                            )}
                            {renderTokenValue(token)}
                          </div>

                          <div className="flex items-center gap-1">
                            {editingToken === token.id ? (
                              <>
                                <button
                                  onClick={() => handleSave(token.id)}
                                  disabled={isSaving}
                                  className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md disabled:opacity-50"
                                >
                                  {isSaving ? 'Saving...' : 'Save'}
                                </button>
                                <button
                                  onClick={handleCancel}
                                  disabled={isSaving}
                                  className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-md disabled:opacity-50"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={() => handleEdit(token)}
                                className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-md opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                Edit
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-xl">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-600">
              💡 Changes are saved immediately and reflected in all components
            </p>
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-md"
            >
              Close Editor
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
