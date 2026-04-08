'use client'

import { useState } from 'react'
import { ElementNode } from '@/lib/html-parser'

interface HtmlNavigatorProps {
  tree: ElementNode[]
  selectedElementId: string | null
  onSelectElement: (elementId: string) => void
}

interface TreeNodeProps {
  node: ElementNode
  selectedElementId: string | null
  onSelectElement: (elementId: string) => void
}

function TreeNode({ node, selectedElementId, onSelectElement }: TreeNodeProps) {
  const [isExpanded, setIsExpanded] = useState(true)
  const hasChildren = node.children.length > 0
  const isSelected = node.id === selectedElementId

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    onSelectElement(node.id)
  }

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsExpanded(!isExpanded)
  }

  return (
    <div>
      <div
        onClick={handleClick}
        className={`
          flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer
          hover:bg-gray-100 transition-colors text-sm
          ${isSelected ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700'}
        `}
        style={{ paddingLeft: `${node.depth * 16 + 8}px` }}
      >
        {/* Expand/collapse toggle */}
        {hasChildren && (
          <button
            onClick={handleToggle}
            className="w-4 h-4 flex items-center justify-center hover:bg-gray-200 rounded"
          >
            <svg
              className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        )}

        {!hasChildren && <div className="w-4" />}

        {/* Element icon */}
        {node.type === 'element' ? (
          <svg className="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        ) : (
          <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" />
          </svg>
        )}

        {/* Element label */}
        <span className="flex-1 truncate">
          {node.type === 'element' ? (
            <>
              <span className="text-purple-600">{node.tagName}</span>
              {node.classes.length > 0 && (
                <span className="text-blue-600">.{node.classes.join('.')}</span>
              )}
            </>
          ) : (
            <span className="text-gray-500 italic">"{node.textContent}"</span>
          )}
        </span>
      </div>

      {/* Children */}
      {hasChildren && isExpanded && (
        <div>
          {node.children.map(child => (
            <TreeNode
              key={child.id}
              node={child}
              selectedElementId={selectedElementId}
              onSelectElement={onSelectElement}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function HtmlNavigator({
  tree,
  selectedElementId,
  onSelectElement,
}: HtmlNavigatorProps) {
  return (
    <div className="w-64 bg-white border-r border-gray-200 flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-gray-200 px-4 py-3">
        <h3 className="text-sm font-semibold text-gray-900">Elements</h3>
        <p className="text-xs text-gray-500 mt-0.5">Select an element to edit</p>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto p-2">
        {tree.length > 0 ? (
          tree.map(node => (
            <TreeNode
              key={node.id}
              node={node}
              selectedElementId={selectedElementId}
              onSelectElement={onSelectElement}
            />
          ))
        ) : (
          <div className="text-center text-gray-500 text-sm py-8">
            No elements found
          </div>
        )}
      </div>
    </div>
  )
}
