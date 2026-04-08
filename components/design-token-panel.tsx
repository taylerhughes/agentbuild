import { DesignToken } from '@/lib/types/database'

interface DesignTokenPanelProps {
  tokens: DesignToken[]
  category: string
  title: string
}

export default function DesignTokenPanel({ tokens, category, title }: DesignTokenPanelProps) {
  const categoryTokens = tokens.filter(t => t.category === category)

  if (categoryTokens.length === 0) return null

  const renderTokenValue = (token: DesignToken) => {
    if (category === 'colors') {
      return (
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded border border-gray-300"
            style={{ backgroundColor: token.value }}
          />
          <code className="text-xs text-gray-600">{token.value}</code>
        </div>
      )
    }
    return <code className="text-xs text-gray-600">{token.value}</code>
  }

  return (
    <div className="mb-6">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">{title}</h3>
      <div className="space-y-3">
        {categoryTokens.map((token) => (
          <div key={token.id} className="flex items-center justify-between">
            <div className="flex-1">
              <div className="text-xs font-medium text-gray-700">{token.name}</div>
              {token.css_variable && (
                <div className="text-xs text-gray-500 font-mono">{token.css_variable}</div>
              )}
            </div>
            <div>{renderTokenValue(token)}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
