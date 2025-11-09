"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { X, ArrowRight } from "lucide-react"

interface TutorialStep {
  id: string
  title: string
  description: string
  target?: string
  position: "top" | "bottom" | "left" | "right" | "center"
}

interface TutorialOverlayProps {
  steps: TutorialStep[]
  isActive: boolean
  onComplete: () => void
  onSkip: () => void
}

export function TutorialOverlay({ steps, isActive, onComplete, onSkip }: TutorialOverlayProps) {
  const [currentStep, setCurrentStep] = useState(0)
  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null)
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null)
  const [cardPosition, setCardPosition] = useState({ top: "50%", left: "50%", transform: "translate(-50%, -50%)" })

  useEffect(() => {
    if (isActive && steps[currentStep]?.target) {
      const element = document.querySelector(steps[currentStep].target) as HTMLElement
      setTargetElement(element)

      if (element) {
        const rect = element.getBoundingClientRect()
        setTargetRect(rect)

        // Scroll element into view if needed
        element.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" })

        // Add a small delay to ensure scrolling is complete
        setTimeout(() => {
          const updatedRect = element.getBoundingClientRect()
          setTargetRect(updatedRect)

          // Calculate optimal dialog position
          const windowHeight = window.innerHeight
          const windowWidth = window.innerWidth
          const cardWidth = 400
          const cardHeight = 250
          const padding = 20

          let newPosition = { top: "50%", left: "50%", transform: "translate(-50%, -50%)" }
          const currentStepData = steps[currentStep]
          if (!currentStepData) return
          let actualPosition = currentStepData.position

          // Auto-adjust position if there's not enough space
          switch (actualPosition) {
            case "top":
              if (updatedRect.top < cardHeight + padding) {
                actualPosition = "bottom"
              }
              break
            case "bottom":
              if (updatedRect.bottom + cardHeight + padding > windowHeight) {
                actualPosition = "top"
              }
              break
            case "left":
              if (updatedRect.left < cardWidth + padding) {
                actualPosition = "right"
              }
              break
            case "right":
              if (updatedRect.right + cardWidth + padding > windowWidth) {
                actualPosition = "left"
              }
              break
          }

          // Calculate final position
          switch (actualPosition) {
            case "top":
              newPosition = {
                top: `${Math.max(padding, updatedRect.top - cardHeight - 20)}px`,
                left: `${Math.max(padding, Math.min(windowWidth - cardWidth - padding, updatedRect.left + updatedRect.width / 2 - cardWidth / 2))}px`,
                transform: "none",
              }
              break
            case "bottom":
              newPosition = {
                top: `${Math.min(windowHeight - cardHeight - padding, updatedRect.bottom + 20)}px`,
                left: `${Math.max(padding, Math.min(windowWidth - cardWidth - padding, updatedRect.left + updatedRect.width / 2 - cardWidth / 2))}px`,
                transform: "none",
              }
              break
            case "left":
              newPosition = {
                top: `${Math.max(padding, Math.min(windowHeight - cardHeight - padding, updatedRect.top + updatedRect.height / 2 - cardHeight / 2))}px`,
                left: `${Math.max(padding, updatedRect.left - cardWidth - 20)}px`,
                transform: "none",
              }
              break
            case "right":
              newPosition = {
                top: `${Math.max(padding, Math.min(windowHeight - cardHeight - padding, updatedRect.top + updatedRect.height / 2 - cardHeight / 2))}px`,
                left: `${Math.min(windowWidth - cardWidth - padding, updatedRect.right + 20)}px`,
                transform: "none",
              }
              break
          }

          setCardPosition(newPosition)
        }, 300)
      }
    } else {
      setTargetElement(null)
      setTargetRect(null)
      // Center position for non-targeted steps
      setCardPosition({ top: "50%", left: "50%", transform: "translate(-50%, -50%)" })
    }
  }, [currentStep, isActive, steps])

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1)
    } else {
      onComplete()
    }
  }

  const handleSkip = () => {
    onSkip()
  }

  if (!isActive) return null

  const step = steps[currentStep]
  if (!step) return null

  return (
    <>
      {/* Custom overlay with spotlight effect */}
      <div className="fixed inset-0" style={{ zIndex: 999998 }}>
        {targetRect ? (
          // SVG overlay with cutout for highlighted element
          <svg className="w-full h-full">
            <defs>
              <mask id="spotlight">
                <rect width="100%" height="100%" fill="white" />
                <rect
                  x={targetRect.left - 8}
                  y={targetRect.top - 8}
                  width={targetRect.width + 16}
                  height={targetRect.height + 16}
                  rx="12"
                  fill="black"
                />
              </mask>
            </defs>
            <rect width="100%" height="100%" fill="rgba(0, 0, 0, 0.5)" mask="url(#spotlight)" />
            {/* Highlight border around target */}
            <rect
              x={targetRect.left - 4}
              y={targetRect.top - 4}
              width={targetRect.width + 8}
              height={targetRect.height + 8}
              rx="8"
              fill="none"
              stroke="rgb(139, 92, 246)"
              strokeWidth="3"
              className="animate-pulse"
            />
          </svg>
        ) : (
          // Solid overlay for center-positioned steps
          <div className="w-full h-full bg-black bg-opacity-50" />
        )}
      </div>

      {/* Tutorial Card */}
      <div
        className="fixed w-96"
        style={{
          ...cardPosition,
          zIndex: 999999,
          pointerEvents: "auto",
        }}
      >
        <Card className="shadow-2xl border-2 border-purple-200 bg-white relative">
          {/* Arrow pointer when positioned relative to target */}
          {targetRect && (
            <div className="absolute">
              {/* Top arrow */}
              {cardPosition.top && Number.parseInt(cardPosition.top) > targetRect.bottom && (
                <div
                  className="absolute w-0 h-0 border-l-8 border-r-8 border-t-8 border-l-transparent border-r-transparent border-t-purple-200"
                  style={{
                    bottom: "-8px",
                    left: "50%",
                    transform: "translateX(-50%)",
                  }}
                />
              )}
              {/* Bottom arrow */}
              {cardPosition.top && Number.parseInt(cardPosition.top) < targetRect.top && (
                <div
                  className="absolute w-0 h-0 border-l-8 border-r-8 border-b-8 border-l-transparent border-r-transparent border-b-purple-200"
                  style={{
                    top: "-8px",
                    left: "50%",
                    transform: "translateX(-50%)",
                  }}
                />
              )}
              {/* Left arrow */}
              {cardPosition.left && Number.parseInt(cardPosition.left) > targetRect.right && (
                <div
                  className="absolute w-0 h-0 border-t-8 border-b-8 border-l-8 border-t-transparent border-b-transparent border-l-purple-200"
                  style={{
                    right: "-8px",
                    top: "50%",
                    transform: "translateY(-50%)",
                  }}
                />
              )}
              {/* Right arrow */}
              {cardPosition.left && Number.parseInt(cardPosition.left) < targetRect.left && (
                <div
                  className="absolute w-0 h-0 border-t-8 border-b-8 border-r-8 border-t-transparent border-b-transparent border-r-purple-200"
                  style={{
                    left: "-8px",
                    top: "50%",
                    transform: "translateY(-50%)",
                  }}
                />
              )}
            </div>
          )}

          <CardContent className="p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">{step.title}</h3>
                <div className="text-sm text-gray-500 mt-1">
                  Step {currentStep + 1} of {steps.length}
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={handleSkip}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <p className="text-gray-600 mb-6">{step.description}</p>

            <div className="flex items-center justify-between">
              <Button variant="outline" onClick={handleSkip}>
                Skip Tutorial
              </Button>
              <Button className="bg-purple-600 hover:bg-purple-700 text-white" onClick={handleNext}>
                {currentStep < steps.length - 1 ? "Next" : "Got it!"}
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
