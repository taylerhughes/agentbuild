'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'

interface DirectionGuideModalProps {
  projectSlug: string
  onClose: () => void
}

const STEPS = [
  {
    title: "Let's start defining the task apps visual direction",
    subtitle: "Determines the technology stack, development complexity, and whether we need native apps, PWA, or responsive web",
    description: "Let's start defining the task apps visual direction",
    details: "Determines the technology stack, development complexity, and whether we need native apps, PWA, or responsive web",
    image: null, // Placeholder for future video/image
  },
  // Add more steps here if needed
]

export default function DirectionGuideModal({ projectSlug, onClose }: DirectionGuideModalProps) {
  const [currentStep, setCurrentStep] = useState(0)

  const handleNext = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1)
    } else {
      // Mark as seen and close
      localStorage.setItem(`direction-guide-seen-${projectSlug}`, 'true')
      onClose()
    }
  }

  const handleClose = () => {
    localStorage.setItem(`direction-guide-seen-${projectSlug}`, 'true')
    onClose()
  }

  const step = STEPS[currentStep]

  return (
    <div className="fixed inset-0 bg-[rgba(34,34,34,0.84)] z-50 flex items-center justify-center">
      <div className="relative bg-[#2c2c2c] w-[877px] h-[529px] rounded-2xl overflow-hidden">
        {/* Close button */}
        <button
          onClick={handleClose}
          className="absolute right-4 top-4 w-6 h-6 flex items-center justify-center text-white hover:text-gray-300 transition-colors z-10"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        {/* Left sidebar - Introduction */}
        <div className="absolute left-0 top-0 w-[299px] h-full border-r border-[#393939] p-10 flex flex-col gap-6">
          <h2 className="text-white text-[32px] font-normal leading-normal">
            {step.title}
          </h2>
          <p className="text-[#75757c] text-base">
            {step.subtitle}
          </p>
        </div>

        {/* Main content area */}
        <div className="absolute left-[299px] top-0 w-[578px] h-full flex flex-col">
          {/* Image/Video placeholder */}
          <div className="w-full h-[336px] bg-black flex items-center justify-center">
            {step.image ? (
              <Image src={step.image} alt="Guide" fill className="object-cover" />
            ) : (
              <div className="text-gray-600 text-sm">Content placeholder</div>
            )}
          </div>

          {/* Description and CTA */}
          <div className="flex-1 border-r border-[#393939] p-8 flex flex-col justify-between">
            <div className="flex flex-col gap-2">
              <p className="text-white text-base">
                {step.description}
              </p>
              <p className="text-[#75757c] text-sm">
                {step.details}
              </p>
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleNext}
                className="bg-black text-white px-6 py-4 rounded-[40px] text-base font-medium hover:bg-gray-900 transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
