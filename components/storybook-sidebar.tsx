'use client'

import { DesignSystemComponent } from '@/lib/types/database'

interface StorybookSidebarProps {
  components: DesignSystemComponent[]
  selectedComponentId: string | null
  onSelectComponent: (id: string) => void
  onGenerateComponent: () => void
}

export default function StorybookSidebar({
  components,
  selectedComponentId,
  onSelectComponent,
  onGenerateComponent,
}: StorybookSidebarProps) {
  // Group components by category
  const componentsByCategory = components.reduce((acc, comp) => {
    if (!acc[comp.category]) {
      acc[comp.category] = []
    }
    acc[comp.category].push(comp)
    return acc
  }, {} as Record<string, DesignSystemComponent[]>)

  return (
    <div className="w-64 bg-white border-r border-gray-200 h-full overflow-y-auto">
      <div className="p-4">
        <div className="mb-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-2">Components</h2>
          <button
            onClick={onGenerateComponent}
            className="w-full px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md"
          >
            + Generate Component
          </button>
        </div>

        {Object.keys(componentsByCategory).length === 0 ? (
          <div className="text-xs text-gray-500 text-center py-8">
            No components yet
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(componentsByCategory).map(([category, comps]) => (
              <div key={category}>
                <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-2">
                  {category}
                </h3>
                <div className="space-y-1">
                  {comps.map((comp) => (
                    <button
                      key={comp.id}
                      onClick={() => onSelectComponent(comp.id)}
                      className={`
                        w-full text-left px-3 py-2 text-sm rounded-md transition-colors
                        ${selectedComponentId === comp.id
                          ? 'bg-blue-50 text-blue-700 font-medium'
                          : 'text-gray-700 hover:bg-gray-50'
                        }
                      `}
                    >
                      {comp.component_name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
