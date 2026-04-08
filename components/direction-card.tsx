import { UiConceptDirection } from '@/lib/types/database'

interface DirectionCardProps {
  direction: UiConceptDirection
  selected: boolean
  onSelect: (direction: UiConceptDirection) => void
}

const DIRECTION_INFO: Record<UiConceptDirection, {
  title: string
  description: string
  gradient: string
  characteristics: string[]
}> = {
  minimal: {
    title: 'Minimal',
    description: 'Clean and focused on content with plenty of whitespace',
    gradient: 'from-slate-100 to-slate-200',
    characteristics: [
      'Simple typography',
      'Muted color palette',
      'Generous whitespace',
      'Subtle interactions'
    ]
  },
  bold: {
    title: 'Bold',
    description: 'Eye-catching and expressive with strong visual presence',
    gradient: 'from-purple-500 to-pink-500',
    characteristics: [
      'Striking colors',
      'Large typography',
      'Creative layouts',
      'Strong contrasts'
    ]
  },
  functional: {
    title: 'Functional',
    description: 'Information-dense with emphasis on data display',
    gradient: 'from-blue-500 to-cyan-500',
    characteristics: [
      'Data visualization',
      'Dense information',
      'Clear hierarchy',
      'Practical layouts'
    ]
  },
  playful: {
    title: 'Playful',
    description: 'Fun and approachable with friendly personality',
    gradient: 'from-orange-400 to-yellow-400',
    characteristics: [
      'Vibrant gradients',
      'Rounded corners',
      'Playful illustrations',
      'Friendly tone'
    ]
  }
}

export default function DirectionCard({ direction, selected, onSelect }: DirectionCardProps) {
  const info = DIRECTION_INFO[direction]

  return (
    <button
      onClick={() => onSelect(direction)}
      className={`
        relative w-full text-left p-6 rounded-lg border-2 transition-all
        ${selected
          ? 'border-blue-500 bg-blue-50 shadow-lg scale-[1.02]'
          : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-md'
        }
      `}
    >
      {/* Gradient preview */}
      <div className={`
        h-24 -mx-6 -mt-6 mb-4 rounded-t-md bg-gradient-to-br ${info.gradient}
        flex items-center justify-center text-white font-bold text-2xl
      `}>
        {info.title}
      </div>

      {/* Description */}
      <p className="text-sm text-gray-700 mb-4">
        {info.description}
      </p>

      {/* Characteristics */}
      <ul className="space-y-1">
        {info.characteristics.map((char, idx) => (
          <li key={idx} className="text-xs text-gray-600 flex items-center gap-2">
            <div className="w-1 h-1 rounded-full bg-gray-400" />
            {char}
          </li>
        ))}
      </ul>

      {/* Selection indicator */}
      {selected && (
        <div className="absolute top-4 right-4 bg-blue-500 text-white rounded-full p-1">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
        </div>
      )}
    </button>
  )
}
