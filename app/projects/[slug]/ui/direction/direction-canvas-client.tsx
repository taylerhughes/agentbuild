'use client'

import { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import InfiniteCanvas, { InfiniteCanvasRef } from '@/components/infinite-canvas'
import CanvasUiConceptNode, { ConceptNode } from '@/components/canvas-ui-concept-node'
import CanvasToolbar from '@/components/canvas-toolbar'
import CanvasDesignSystemNode from '@/components/canvas-design-system-node'
import DirectionGuideModal from '@/components/direction-guide-modal'

interface DirectionCanvasClientProps {
  projectSlug: string
  initialBrief: string
}

const DIRECTIONS = ['minimal', 'bold', 'functional', 'playful'] as const
const BASE_POSITIONS = {
  minimal: { x: 0, y: 0 },
  bold: { x: 2100, y: 0 },
  functional: { x: 0, y: 1300 },
  playful: { x: 2100, y: 1300 },
}
const HORIZONTAL_OFFSET = 2100
const DESIGN_SYSTEM_OFFSET = { x: 4200, y: 650 } // Center position for design system

export default function DirectionCanvasClient({
  projectSlug,
  initialBrief,
}: DirectionCanvasClientProps) {
  const [nodes, setNodes] = useState<ConceptNode[]>([])
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [brief] = useState(initialBrief)
  const [designSystemId, setDesignSystemId] = useState<string | null>(null)
  const [isExtractingDesignSystem, setIsExtractingDesignSystem] = useState(false)
  const [showGuideModal, setShowGuideModal] = useState(false)
  const canvasRef = useRef<InfiniteCanvasRef>(null)

  // Check if guide modal should be shown on first visit
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hasSeenGuide = localStorage.getItem(`direction-guide-seen-${projectSlug}`)
      if (!hasSeenGuide) {
        setShowGuideModal(true)
      }
    }
  }, [projectSlug])

  // Load existing concepts or generate new ones on mount
  useEffect(() => {
    const loadOrGenerateConcepts = async () => {
      try {
        // First, try to load existing concepts
        const loadResponse = await fetch(`/api/projects/${projectSlug}/ui-concepts`)

        if (loadResponse.ok) {
          const existingConcepts = await loadResponse.json()

          if (existingConcepts.concepts && existingConcepts.concepts.length > 0) {
            // Load existing concepts
            const loadedNodes: ConceptNode[] = existingConcepts.concepts.map((concept: {
              id: string
              direction: string
              html: string
              selected: boolean
            }) => ({
              id: concept.id,
              direction: concept.direction as 'minimal' | 'bold' | 'functional' | 'playful',
              html: concept.html,
              x: BASE_POSITIONS[concept.direction as keyof typeof BASE_POSITIONS].x,
              y: BASE_POSITIONS[concept.direction as keyof typeof BASE_POSITIONS].y,
              iteration_index: 0,
              loading: false,
            }))

            setNodes(loadedNodes)

            // Check if one is selected
            const selected = existingConcepts.concepts.find((c: { selected: boolean }) => c.selected)
            if (selected) {
              setSelectedNodeId(selected.id)
            }

            // Load design system if it exists
            if (existingConcepts.designSystemId) {
              setDesignSystemId(existingConcepts.designSystemId)
            }

            return // Exit early - concepts already exist
          }
        }

        // No existing concepts - generate all 4 directions
        const initialNodes: ConceptNode[] = DIRECTIONS.map((direction) => ({
          id: `${direction}-0-${Date.now()}`,
          direction,
          html: null,
          x: BASE_POSITIONS[direction].x,
          y: BASE_POSITIONS[direction].y,
          iteration_index: 0,
          loading: true,
        }))

        setNodes(initialNodes)

        // Generate all 4 in parallel
        const results = await Promise.all(
          DIRECTIONS.map(async (direction) => {
            const response = await fetch(`/api/projects/${projectSlug}/ui-concepts/generate`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                brief,
                direction,
                history: [],
              }),
            })

            if (!response.ok) throw new Error(`Failed to generate ${direction}`)

            const data = await response.json()
            return {
              direction,
              html: data.html,
              conceptId: data.id,
            }
          })
        )

        // Update nodes with generated HTML
        setNodes((prevNodes) =>
          prevNodes.map((node) => {
            const result = results.find((r) => r.direction === node.direction)
            if (result) {
              return {
                ...node,
                id: result.conceptId,
                html: result.html,
                loading: false,
              }
            }
            return node
          })
        )
      } catch (error) {
        console.error('Error loading/generating concepts:', error)
        // Reset loading state on error
        setNodes((prevNodes) =>
          prevNodes.map((node) => ({
            ...node,
            loading: false,
          }))
        )
      }
    }

    loadOrGenerateConcepts()
  }, [projectSlug, brief])


  const handleGenerate = async (nodeId: string) => {
    const node = nodes.find((n) => n.id === nodeId)
    if (!node) return

    // Set loading state
    setNodes((prevNodes) =>
      prevNodes.map((n) => (n.id === nodeId ? { ...n, loading: true } : n))
    )

    try {
      const response = await fetch(`/api/projects/${projectSlug}/ui-concepts/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief,
          direction: node.direction,
          history: [],
        }),
      })

      if (!response.ok) throw new Error('Failed to generate concept')

      const data = await response.json()

      // Update node with generated HTML
      setNodes((prevNodes) =>
        prevNodes.map((n) =>
          n.id === nodeId
            ? { ...n, id: data.id, html: data.html, loading: false }
            : n
        )
      )
    } catch (error) {
      console.error('Error generating concept:', error)
      // Reset loading state on error
      setNodes((prevNodes) =>
        prevNodes.map((n) => (n.id === nodeId ? { ...n, loading: false } : n))
      )
    }
  }

  const handleIterate = async (nodeId: string, feedback: string) => {
    const node = nodes.find((n) => n.id === nodeId)
    if (!node || !node.html) return

    try {
      const response = await fetch(`/api/projects/${projectSlug}/ui-concepts/iterate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conceptId: node.id,
          feedback,
          brief,
        }),
      })

      if (!response.ok) throw new Error('Failed to iterate concept')

      const data = await response.json()

      // Create new node positioned horizontally from parent
      const newNode: ConceptNode = {
        id: `${node.id}-iter-${Date.now()}`,
        direction: node.direction,
        html: data.html,
        x: node.x + HORIZONTAL_OFFSET,
        y: node.y,
        parent_id: node.id,
        iteration_index: node.iteration_index + 1,
        loading: false,
      }

      setNodes((prevNodes) => [...prevNodes, newNode])

      // Auto-pan to show the new iteration
      if (canvasRef.current) {
        // Pan to center the new node in view
        setTimeout(() => {
          canvasRef.current?.panTo(newNode.x + 960, newNode.y + 540, 0.75)
        }, 100)
      }
    } catch (error) {
      console.error('Error iterating concept:', error)
    }
  }

  const handleSelect = async (nodeId: string) => {
    const node = nodes.find((n) => n.id === nodeId)
    if (!node || !node.html) return

    setSelectedNodeId(nodeId)
    setIsExtractingDesignSystem(true)

    try {
      // Mark as selected in database
      await fetch(`/api/projects/${projectSlug}/ui-concepts/select`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conceptId: node.id,
        }),
      })

      // Trigger design system extraction
      const extractResponse = await fetch(`/api/projects/${projectSlug}/design-system/extract`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conceptId: node.id,
        }),
      })

      if (!extractResponse.ok) {
        throw new Error('Failed to extract design system')
      }

      const extractData = await extractResponse.json()
      setDesignSystemId(extractData.designSystemId)

      // Pan to show the design system node
      if (canvasRef.current) {
        setTimeout(() => {
          canvasRef.current?.panTo(DESIGN_SYSTEM_OFFSET.x + 480, DESIGN_SYSTEM_OFFSET.y + 304, 0.75)
        }, 500)
      }
    } catch (error) {
      console.error('Error selecting concept:', error)
      alert('Failed to process design. Please try again.')
      setSelectedNodeId(null)
    } finally {
      setIsExtractingDesignSystem(false)
    }
  }


  const handleToolSelect = (tool: 'board' | 'ui' | 'eye' | 'document') => {
    console.log('Tool selected:', tool)
    // TODO: Implement tool functionality
  }

  return (
    <div className="h-screen flex flex-col bg-[#f9f9f9]">
      {/* Header - Simplified to match Figma design */}
      <div className="bg-white border-b border-[#e4e4e4] px-4 py-2 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative w-5 h-5">
            <Image
              src="/canvas-icons/board-tasks.svg"
              alt="Board"
              width={20}
              height={20}
              className="w-full h-full"
            />
          </div>
          <p className="text-sm font-medium text-black">Canvas</p>
          <div className="w-1 h-1 bg-gray-400 rounded-full" />
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 relative">
        <InfiniteCanvas ref={canvasRef}>
          {nodes.map((node) => {
            const parentNode = node.parent_id
              ? nodes.find((n) => n.id === node.parent_id)
              : undefined

            return (
              <CanvasUiConceptNode
                key={node.id}
                node={node}
                projectSlug={projectSlug}
                initialBrief={brief}
                onIterate={handleIterate}
                onSelect={handleSelect}
                onGenerate={handleGenerate}
                isSelected={selectedNodeId === node.id}
                parentNode={parentNode}
              />
            )
          })}

          {/* Design System Node */}
          {(designSystemId || isExtractingDesignSystem) && (
            <CanvasDesignSystemNode
              designSystemId={designSystemId || ''}
              projectSlug={projectSlug}
              x={DESIGN_SYSTEM_OFFSET.x}
              y={DESIGN_SYSTEM_OFFSET.y}
              isLoading={isExtractingDesignSystem}
            />
          )}
        </InfiniteCanvas>

        {/* Floating Toolbar */}
        <CanvasToolbar onToolSelect={handleToolSelect} />
      </div>

      {/* Guide Modal */}
      {showGuideModal && (
        <DirectionGuideModal
          projectSlug={projectSlug}
          onClose={() => setShowGuideModal(false)}
        />
      )}
    </div>
  )
}
