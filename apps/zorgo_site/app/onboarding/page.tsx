"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Welcome } from "@/components/onboarding/welcome"
import { IngredientSelection } from "@/components/onboarding/ingredient-selection"
import { ContainerCreation } from "@/components/onboarding/container-creation"
import { ComponentCreation } from "@/components/onboarding/component-creation"
import { MenuItemCreation } from "@/components/onboarding/menu-item-creation"
import { Completion } from "@/components/onboarding/completion"
import { ModificationCreation } from "@/components/onboarding/modification-creation"

type OnboardingStep = "welcome" | "ingredients" | "containers" | "components" | "items" | "modifications" | "complete"

interface SelectedIngredient {
  zorgo_ingredient_id: number
  name: string
  is_processed: boolean
  cost_per_unit?: number
  low_stock_threshold?: number
}

interface Container {
  id: string
  name: string
  tare_weight_grams: number
}

interface Component {
  id: string
  name: string
  component_type: string
  serving_weight: number
  prep_time_minutes?: number
  shelf_life_hours?: number
  recipe_notes?: string
  ingredients: ComponentIngredient[]
}

interface ComponentIngredient {
  ingredient_id: number
  ingredient_name: string
  grams_per_serving: number
}

interface MenuItem {
  id: string
  name: string
  category: string
  price: number
  description?: string
  components: MenuItemComponent[]
}

interface MenuItemComponent {
  component_id: string
  component_name: string
  servings_per_item: number
}

interface Modification {
  id: string
  name: string
  price_impact: number
}

export default function OnboardingPage() {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState<OnboardingStep>("welcome")
  const [selectedIngredients, setSelectedIngredients] = useState<SelectedIngredient[]>([])
  const [containers, setContainers] = useState<Container[]>([])
  const [components, setComponents] = useState<Component[]>([])
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [modifications, setModifications] = useState<Modification[]>([])

  const handleStart = () => {
    setCurrentStep("ingredients")
  }

  const handleIngredientsNext = (ingredients: SelectedIngredient[]) => {
    setSelectedIngredients(ingredients)
    setCurrentStep("containers")
  }

  const handleContainersNext = (newContainers: Container[]) => {
    setContainers(newContainers)
    setCurrentStep("components")
  }

  const handleComponentsNext = (newComponents: Component[]) => {
    setComponents(newComponents)
    setCurrentStep("items")
  }

  const handleMenuItemsComplete = (newMenuItems: MenuItem[]) => {
    setMenuItems(newMenuItems)
    setCurrentStep("modifications")
  }

  const handleModificationsComplete = (newModifications: Modification[]) => {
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
      console.log("Onboarding completed")

      // Mark onboarding as completed
      localStorage.setItem('zorgo_onboarding_completed', 'true')
      
      // Redirect to inventory management
      router.push("/inventory-management")
    } catch (error) {
      console.error("Error completing onboarding:", error)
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
        <MenuItemCreation components={components} onComplete={handleMenuItemsComplete} onBack={handleBack} />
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
