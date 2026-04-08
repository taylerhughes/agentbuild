'use client'

import { useRef, useState, useCallback, ReactNode, useEffect, forwardRef, useImperativeHandle } from 'react'

interface InfiniteCanvasProps {
  children: ReactNode
  defaultZoom?: number
  minZoom?: number
  maxZoom?: number
}

export interface InfiniteCanvasRef {
  panTo: (x: number, y: number, targetZoom?: number) => void
  resetView: () => void
}

const InfiniteCanvas = forwardRef<InfiniteCanvasRef, InfiniteCanvasProps>(({
  children,
  defaultZoom = 1,
  minZoom = 0.25,
  maxZoom = 2,
}, ref) => {
  const canvasRef = useRef<HTMLDivElement>(null)
  const [isPanning, setIsPanning] = useState(false)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(defaultZoom)
  const [startPanPosition, setStartPanPosition] = useState({ x: 0, y: 0 })

  // Handle mouse down - start panning
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // Only pan with left mouse button and not when clicking on interactive elements
    if (e.button !== 0) return

    const target = e.target as HTMLElement
    // Don't pan if clicking on buttons, inputs, or iframes
    if (
      target.tagName === 'BUTTON' ||
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.closest('button') ||
      target.closest('input') ||
      target.closest('textarea')
    ) {
      return
    }

    setIsPanning(true)
    setStartPanPosition({
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    })
  }, [position])

  // Handle mouse move - pan the canvas
  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isPanning) return

      setPosition({
        x: e.clientX - startPanPosition.x,
        y: e.clientY - startPanPosition.y,
      })
    },
    [isPanning, startPanPosition]
  )

  // Handle mouse up - stop panning
  const handleMouseUp = useCallback(() => {
    setIsPanning(false)
  }, [])

  // Handle wheel - zoom
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault()

      const delta = e.deltaY * -0.001
      const newZoom = Math.min(Math.max(zoom + delta, minZoom), maxZoom)

      // Zoom towards mouse cursor
      if (canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect()
        const mouseX = e.clientX - rect.left
        const mouseY = e.clientY - rect.top

        // Calculate the point under the mouse in canvas coordinates
        const pointX = (mouseX - position.x) / zoom
        const pointY = (mouseY - position.y) / zoom

        // Calculate new position to keep the point under the mouse
        const newX = mouseX - pointX * newZoom
        const newY = mouseY - pointY * newZoom

        setPosition({ x: newX, y: newY })
      }

      setZoom(newZoom)
    },
    [zoom, position, minZoom, maxZoom]
  )

  // Reset view to center
  const resetView = useCallback(() => {
    if (canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect()
      setPosition({
        x: rect.width / 2 - 1000, // Center on the canvas (roughly)
        y: rect.height / 2 - 700,
      })
      setZoom(defaultZoom)
    }
  }, [defaultZoom])

  // Pan to specific coordinates with optional zoom
  const panTo = useCallback((targetX: number, targetY: number, targetZoom?: number) => {
    if (canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect()
      const finalZoom = targetZoom ?? zoom

      // Calculate position to center the target coordinates in the viewport
      const newX = rect.width / 2 - targetX * finalZoom
      const newY = rect.height / 2 - targetY * finalZoom

      setPosition({ x: newX, y: newY })
      if (targetZoom !== undefined) {
        setZoom(Math.min(Math.max(targetZoom, minZoom), maxZoom))
      }
    }
  }, [zoom, minZoom, maxZoom])

  // Expose methods via ref
  useImperativeHandle(ref, () => ({
    panTo,
    resetView,
  }), [panTo, resetView])

  // Initialize center position on mount
  useEffect(() => {
    resetView()
  }, [resetView])

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#f9f9f9]">
      {/* Canvas Controls */}
      <div className="absolute top-4 right-4 z-50 flex flex-col gap-2">
        <button
          onClick={() => setZoom(Math.min(zoom * 1.2, maxZoom))}
          className="w-10 h-10 bg-white hover:bg-gray-50 text-gray-700 rounded-lg flex items-center justify-center shadow-md border border-gray-200"
          title="Zoom In"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
        <button
          onClick={() => setZoom(Math.max(zoom / 1.2, minZoom))}
          className="w-10 h-10 bg-white hover:bg-gray-50 text-gray-700 rounded-lg flex items-center justify-center shadow-md border border-gray-200"
          title="Zoom Out"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
          </svg>
        </button>
        <button
          onClick={resetView}
          className="w-10 h-10 bg-white hover:bg-gray-50 text-gray-700 rounded-lg flex items-center justify-center shadow-md border border-gray-200"
          title="Reset View"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
        </button>
        <div className="px-2 py-1 bg-white text-gray-700 text-xs rounded-lg text-center shadow-md border border-gray-200">
          {Math.round(zoom * 100)}%
        </div>
      </div>

      {/* Canvas */}
      <div
        ref={canvasRef}
        className={`w-full h-full bg-[#f9f9f9] ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
        {/* Transformed content */}
        <div
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
            transition: isPanning ? 'none' : 'transform 0.1s ease-out',
          }}
          className="absolute"
        >
          {children}
        </div>
      </div>

      {/* Instructions overlay */}
      <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-white bg-opacity-95 text-gray-700 text-sm px-4 py-2 rounded-lg shadow-md border border-gray-200 pointer-events-none">
        Drag to pan • Scroll to zoom
      </div>
    </div>
  )
})

InfiniteCanvas.displayName = 'InfiniteCanvas'

export default InfiniteCanvas
