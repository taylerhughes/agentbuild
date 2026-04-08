'use client'

import Image from 'next/image'

interface CanvasToolbarProps {
  onToolSelect?: (tool: 'board' | 'ui' | 'eye' | 'document') => void
}

export default function CanvasToolbar({ onToolSelect }: CanvasToolbarProps) {
  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 bg-white border border-[#ebebeb] rounded-2xl shadow-[0px_12px_20px_0px_rgba(0,0,0,0.15)] p-4 flex items-center gap-6">
      <button
        onClick={() => onToolSelect?.('board')}
        className="relative w-6 h-6 hover:opacity-70 transition-opacity"
        title="Board Tasks"
      >
        <Image
          src="/canvas-icons/board-tasks.svg"
          alt="Board Tasks"
          width={24}
          height={24}
          className="w-full h-full"
        />
      </button>

      <button
        onClick={() => onToolSelect?.('ui')}
        className="relative w-6 h-6 hover:opacity-70 transition-opacity"
        title="UI"
      >
        <Image
          src="/canvas-icons/ui.svg"
          alt="UI"
          width={24}
          height={24}
          className="w-full h-full"
        />
      </button>

      <button
        onClick={() => onToolSelect?.('eye')}
        className="relative w-6 h-6 hover:opacity-70 transition-opacity"
        title="Eye"
      >
        <Image
          src="/canvas-icons/eye.svg"
          alt="Eye"
          width={24}
          height={24}
          className="w-full h-full"
        />
      </button>

      <button
        onClick={() => onToolSelect?.('document')}
        className="relative w-6 h-6 hover:opacity-70 transition-opacity"
        title="Document"
      >
        <Image
          src="/canvas-icons/document.svg"
          alt="Document"
          width={24}
          height={24}
          className="w-full h-full"
        />
      </button>
    </div>
  )
}
