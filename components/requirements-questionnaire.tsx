'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { generateQuestions, generateTickets } from '@/app/actions/tickets'

interface Question {
  question: string
  context?: string
}

interface RequirementsQuestionnaireProps {
  projectId: string
  projectSlug: string
  onComplete: () => void
}

export default function RequirementsQuestionnaire({
  projectId,
  projectSlug,
  onComplete,
}: RequirementsQuestionnaireProps) {
  const router = useRouter()
  const [questions, setQuestions] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadQuestions()
  }, [projectId])

  const loadQuestions = async () => {
    setIsLoading(true)
    setError(null)

    const result = await generateQuestions(projectId)
    if (result.success && result.questions) {
      setQuestions(result.questions)
    } else {
      setError(result.error || 'Failed to load questions')
    }

    setIsLoading(false)
  }

  const handleAnswer = (answer: string) => {
    const currentQuestion = questions[currentQuestionIndex]
    setAnswers(prev => ({
      ...prev,
      [currentQuestion.question]: answer,
    }))
  }

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1)
    }
  }

  const handleBack = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1)
    }
  }

  const handleSubmit = async () => {
    setIsGenerating(true)
    setError(null)

    const result = await generateTickets({
      projectId,
      answers,
    })

    if (result.success) {
      // Route to UI direction page
      router.push(`/projects/${projectSlug}/ui/direction`)
    } else {
      setError(result.error || 'Failed to generate tickets')
      setIsGenerating(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Preparing questions...</p>
        </div>
      </div>
    )
  }

  if (isGenerating) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Generating your backlog and PRD...</p>
          <p className="text-sm text-gray-500 mt-2">This may take a moment</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow p-8">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={loadQuestions}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Try Again
          </button>
        </div>
      </div>
    )
  }

  if (questions.length === 0) {
    return null
  }

  const currentQuestion = questions[currentQuestionIndex]
  const currentAnswer = answers[currentQuestion.question] || ''
  const isLastQuestion = currentQuestionIndex === questions.length - 1

  return (
    <div className="min-h-screen bg-[#f9f9f9] relative flex flex-col">
      {/* Logo */}
      <div className="absolute left-7 top-6 w-6 h-8">
        <Image
          src="/canvas-icons/logo-new.svg"
          alt="Logo"
          width={24}
          height={31}
          className="w-full h-full"
        />
      </div>

      {/* Progress indicators at top */}
      <div className="absolute left-1/2 -translate-x-1/2 top-[137px] flex gap-3">
        {questions.map((q, idx) => (
          <div key={idx} className="flex flex-col gap-4 items-center w-[318px]">
            <p className="text-base text-black overflow-hidden text-ellipsis whitespace-nowrap w-[247px]">
              {q.question}
            </p>
            <div
              className={`h-3 rounded-lg w-full ${
                idx === currentQuestionIndex
                  ? 'bg-black'
                  : idx < currentQuestionIndex
                  ? 'bg-gray-400'
                  : 'bg-[#f2f2f2]'
              }`}
            />
          </div>
        ))}
      </div>

      {/* Main content */}
      <div className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-[934px] flex flex-col gap-6">
          {/* Back button */}
          {currentQuestionIndex > 0 && (
            <button
              onClick={handleBack}
              className="flex items-center gap-2 self-start"
            >
              <Image
                src="/canvas-icons/arrow-left.svg"
                alt="Back"
                width={24}
                height={24}
              />
              <span className="text-base font-medium text-black">Back</span>
            </button>
          )}

          {/* Question */}
          <h2 className="text-[32px] font-normal text-black max-w-[638px]">
            {currentQuestion.question}
          </h2>

          {/* Context */}
          {currentQuestion.context && (
            <p className="text-[21px] font-normal text-[#75757c]">
              {currentQuestion.context}
            </p>
          )}

          {/* Answer Input */}
          <div className="bg-white border border-[#e4e4e4] rounded-2xl p-8 min-h-[171px]">
            <textarea
              value={currentAnswer}
              onChange={(e) => handleAnswer(e.target.value)}
              rows={4}
              className="w-full text-base text-black placeholder-gray-400 focus:outline-none resize-none bg-transparent"
              placeholder="Type your answer here..."
            />
          </div>

          {/* Next button */}
          {!isLastQuestion ? (
            <button
              onClick={handleNext}
              disabled={!currentAnswer.trim()}
              className="self-start px-6 py-4 bg-black text-white text-base font-medium rounded-[40px] hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Next
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={!currentAnswer.trim()}
              className="self-start px-6 py-4 bg-black text-white text-base font-medium rounded-[40px] hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Continue to UI Concepts
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
