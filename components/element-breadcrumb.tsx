'use client'

import { ElementNode } from '@/lib/html-parser'

interface ElementBreadcrumbProps {
  breadcrumb: ElementNode[]
  onSelectElement: (elementId: string) => void
}

export default function ElementBreadcrumb({
  breadcrumb,
  onSelectElement,
}: ElementBreadcrumbProps) {
  if (breadcrumb.length === 0) {
    return null
  }

  return (
    <div className="flex items-center gap-2 flex-wrap text-sm">
      {breadcrumb.map((node, index) => (
        <div key={node.id} className="flex items-center gap-2">
          <button
            onClick={() => onSelectElement(node.id)}
            className={`
              px-2 py-1 rounded hover:bg-gray-100 transition-colors
              ${index === breadcrumb.length - 1 ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-600'}
            `}
          >
            {node.type === 'element' ? (
              <>
                <span className="text-purple-600">{node.tagName}</span>
                {node.classes.length > 0 && (
                  <span className="text-blue-600">.{node.classes.join('.')}</span>
                )}
              </>
            ) : (
              <span className="text-gray-500 italic">
                "{node.textContent && node.textContent.length > 20
                  ? `${node.textContent.substring(0, 20)}...`
                  : node.textContent}"
              </span>
            )}
          </button>

          {index < breadcrumb.length - 1 && (
            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          )}
        </div>
      ))}
    </div>
  )
}
