'use client'

import { useState, useCallback, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { useT } from '@/i18n'
import { Button } from '@/components/ui/button'

const steps = [
  { emoji: '🎬', titleKey: 'onboarding.step1Title', descKey: 'onboarding.step1Desc' },
  { emoji: '✏️', titleKey: 'onboarding.step2Title', descKey: 'onboarding.step2Desc' },
  { emoji: '👥', titleKey: 'onboarding.step3Title', descKey: 'onboarding.step3Desc' },
] as const

const totalSteps = steps.length

const backdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
  exit: { opacity: 0 },
}

const cardVariants = {
  hidden: { opacity: 0, scale: 0.95, y: 24 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 350, damping: 28 },
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: 24,
    transition: { duration: 0.15 },
  },
}

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 80 : -80,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
    transition: { type: 'spring' as const, stiffness: 300, damping: 30 },
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -80 : 80,
    opacity: 0,
    transition: { duration: 0.15 },
  }),
}

export function OnboardingFlow() {
  const {
    showOnboarding,
    setShowOnboarding,
    onboardingStep,
    setOnboardingStep,
  } = useAppStore()
  const { t } = useT()
  const [slideDirection, setSlideDirection] = useState(0)
  const prevStepRef = useRef(onboardingStep)

  const finish = useCallback(() => {
    localStorage.setItem('annotube_onboarded', 'true')
    setShowOnboarding(false)
  }, [setShowOnboarding])

  const handleNext = useCallback(() => {
    if (onboardingStep < totalSteps - 1) {
      setSlideDirection(1)
      setOnboardingStep(onboardingStep + 1)
    } else {
      finish()
    }
  }, [onboardingStep, setOnboardingStep, finish])

  const handleBack = useCallback(() => {
    if (onboardingStep > 0) {
      setSlideDirection(-1)
      setOnboardingStep(onboardingStep - 1)
    }
  }, [onboardingStep, setOnboardingStep])

  const currentStep = steps[onboardingStep]
  const isLast = onboardingStep === totalSteps - 1

  return (
    <AnimatePresence>
      {showOnboarding && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
            aria-hidden="true"
          />

          {/* Card */}
          <motion.div
            className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-background p-8 shadow-2xl shadow-violet-500/10"
            variants={cardVariants}
            role="dialog"
            aria-modal="true"
          >
            {/* Step indicators */}
            <div className="flex justify-center gap-2 mb-8">
              {steps.map((_, i) => (
                <div
                  key={i}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    i === onboardingStep
                      ? 'w-6 bg-violet-500'
                      : i < onboardingStep
                        ? 'w-2 bg-violet-400'
                        : 'w-2 bg-muted'
                  }`}
                />
              ))}
            </div>

            {/* Content area with slide animation */}
            <div className="relative overflow-hidden min-h-[200px] flex items-center justify-center">
              <AnimatePresence mode="wait" custom={slideDirection}>
                <motion.div
                  key={onboardingStep}
                  custom={slideDirection}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="flex flex-col items-center text-center"
                >
                  {/* Emoji illustration */}
                  <div className="text-6xl mb-6">{currentStep.emoji}</div>

                  {/* Title */}
                  <h2 className="text-xl font-semibold text-foreground mb-2">
                    {t(currentStep.titleKey)}
                  </h2>

                  {/* Description */}
                  <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
                    {t(currentStep.descKey)}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Navigation buttons */}
            <div className="flex items-center justify-between mt-8">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleBack}
                disabled={onboardingStep === 0}
                className="text-muted-foreground"
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                {t('onboarding.back')}
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={finish}
                className="text-muted-foreground"
              >
                {t('onboarding.skip')}
              </Button>

              <Button
                size="sm"
                onClick={handleNext}
                className="bg-violet-600 hover:bg-violet-700 text-white"
              >
                {isLast ? t('onboarding.getStarted') : t('onboarding.next')}
                {!isLast && <ChevronRight className="h-4 w-4 ml-1" />}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}