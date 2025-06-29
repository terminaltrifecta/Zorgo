"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Welcome } from "@/components/onboarding/welcome"
import { IngredientSelection } from "@/components/onboarding/ingredient-selection"
import { ContainerCreation } from "@/components/onboarding/container-creation"
import { ComponentCreation } from "@/components/onboarding/component-creation"
import { MenuItemCreation } from "@/components/onboarding/menu-item-creation"
import { ModificationCreation } from "@/components/onboarding/modification-creation"
import { Completion } from "@/components/onboarding/completion"

type OnboardingStep = "welcome" | "ingredients" | "containers" | "components" | "items" | "modifications" | "complete"

export default function MenuOnboardingPage() {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState<OnboardingStep>("welcome")
  const [selectedIngredients, setSelectedIngredients] = useState<any[]>([])
  const [containers, setContainers] = useState<any[]>([])
  const [components, setComponents] = useState<any[]>([])
  const [menuItems, setMenuItems] = useState<any[]>([])
  const [modifications, setModifications] = useState<any[]>([])

  const handleStart = () => {
    setCurrentStep("ingredients")
  }

  const handleIngredientsNext = (ingredients: any[]) => {
    setSelectedIngredients(ingredients)
    setCurrentStep("containers")
  }

  const handleContainersNext = (newContainers: any[]) => {
    setContainers(newContainers)
    setCurrentStep("components")
  }

  const handleComponentsNext = (newComponents: any[]) => {
    setComponents(newComponents)
    setCurrentStep("items")
  }

  const handleMenuItemsComplete = (newMenuItems: any[]) => {
    setMenuItems(newMenuItems)
    setCurrentStep("modifications")
  }

  const handleModificationsComplete = (newModifications: any[]) => {
    setModifications(newModifications)
    setCurrentStep("complete")
  }

  const handleComplete = async () => {
    try {
      console.log("Saving ingredients:", selectedIngredients)
      console.log("Saving containers:", containers)
      console.log("Saving components:", components)
      console.log("Saving menu items:", menuItems)
      console.log("Saving modifications:", modifications)
      
      // Set menu onboarding completion flag
      localStorage.setItem('zorgo_menu_onboarding_completed', 'true')
      console.log("Menu onboarding completed")

      // Redirect to menu management
      router.push("/menu-management")
    } catch (error) {
      console.error("Error completing menu onboarding:", error)
    }
  }

  const handleBack = () => {
    switch (currentStep) {
      case "ingredients":
        setCurrentStep("welcome")
        break
      case "containers":
        setCurrentStep("ingredients")
        break
      case "components":
        setCurrentStep("containers")
        break
      case "items":
        setCurrentStep("components")
        break
      case "modifications":
        setCurrentStep("items")
        break
    }
  }

  return (
    <>
      {currentStep === "welcome" && <Welcome onStart={handleStart} />}
      {currentStep === "ingredients" && <IngredientSelection onNext={handleIngredientsNext} onBack={handleBack} />}
      {currentStep === "containers" && <ContainerCreation onNext={handleContainersNext} onBack={handleBack} />}
      {currentStep === "components" && (
        <ComponentCreation
          selectedIngredients={selectedIngredients}
          onNext={handleComponentsNext}
          onBack={handleBack}
        />
      )}
      {currentStep === "items" && (
        <MenuItemCreation 
          components={components}
          onComplete={handleMenuItemsComplete} 
          onBack={handleBack} 
        />
      )}
      {currentStep === "modifications" && (
        <ModificationCreation
          components={components}
          menuItems={menuItems}
          onComplete={handleModificationsComplete}
          onBack={handleBack}
        />
      )}
      {currentStep === "complete" && (
        <Completion
          onContinue={handleComplete}
          ingredientCount={selectedIngredients.length}
          containerCount={containers.length}
          componentCount={components.length}
          menuItemCount={menuItems.length}
          modificationCount={modifications.length}
        />
      )}
    </>
  )
} 