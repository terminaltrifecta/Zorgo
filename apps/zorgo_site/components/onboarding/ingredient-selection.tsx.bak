"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Search, Package, Plus, ArrowRight, ArrowLeft, X } from "lucide-react"
import { TutorialOverlay } from "@/components/tutorial/tutorial-overlay"

interface ZorgoIngredient {
  id: number
  name: string
  category: string
  description: string
}

interface ComponentIngredient {
  zorgo_ingredient_id: number
  name: string
  quantity: number
}

interface SelectedIngredient {
  id: string
  zorgo_ingredient_id?: number
  name: string
  is_processed: boolean
  is_custom: boolean
  cost_per_unit?: number
  low_stock_threshold?: number
  component_ingredients?: ComponentIngredient[]
}

interface IngredientSelectionProps {
  onNext: (selectedIngredients: SelectedIngredient[]) => void
  onBack: () => void
}

const mockZorgoIngredients: ZorgoIngredient[] = [
  // Proteins
  { id: 1, name: "Chicken Breast", category: "Protein", description: "Boneless, skinless chicken breast" },
  { id: 2, name: "Ground Beef", category: "Protein", description: "Fresh ground beef, 80/20 lean" },
  { id: 3, name: "Salmon Fillet", category: "Protein", description: "Fresh Atlantic salmon fillet" },
  { id: 4, name: "Shrimp", category: "Protein", description: "Large raw shrimp, peeled and deveined" },
  { id: 5, name: "Ground Turkey", category: "Protein", description: "Lean ground turkey" },
  { id: 6, name: "Bacon", category: "Protein", description: "Thick cut bacon strips" },
  { id: 7, name: "Eggs", category: "Protein", description: "Large fresh eggs" },

  // Vegetables
  { id: 8, name: "Tomatoes", category: "Vegetable", description: "Fresh Roma tomatoes" },
  { id: 9, name: "Onions", category: "Vegetable", description: "Yellow onions" },
  { id: 10, name: "Red Onions", category: "Vegetable", description: "Red onions" },
  { id: 11, name: "Bell Peppers", category: "Vegetable", description: "Mixed bell peppers" },
  { id: 12, name: "Mushrooms", category: "Vegetable", description: "Button mushrooms" },
  { id: 13, name: "Lettuce", category: "Vegetable", description: "Iceberg lettuce" },
  { id: 14, name: "Spinach", category: "Vegetable", description: "Fresh baby spinach" },
  { id: 15, name: "Carrots", category: "Vegetable", description: "Fresh carrots" },
  { id: 16, name: "Cilantro", category: "Vegetable", description: "Fresh cilantro" },
  { id: 17, name: "Basil", category: "Vegetable", description: "Fresh basil leaves" },
  { id: 18, name: "Garlic", category: "Vegetable", description: "Fresh garlic bulbs" },

  // Dairy
  { id: 19, name: "Mozzarella Cheese", category: "Dairy", description: "Whole milk mozzarella" },
  { id: 20, name: "Cheddar Cheese", category: "Dairy", description: "Sharp cheddar cheese" },
  { id: 21, name: "Parmesan Cheese", category: "Dairy", description: "Aged Parmesan cheese" },
  { id: 22, name: "Heavy Cream", category: "Dairy", description: "Heavy whipping cream" },
  { id: 23, name: "Butter", category: "Dairy", description: "Unsalted butter" },

  // Grains
  { id: 24, name: "Rice", category: "Grain", description: "Long grain white rice" },
  { id: 25, name: "Pasta", category: "Grain", description: "Various pasta shapes" },
  { id: 26, name: "Bread", category: "Grain", description: "Sandwich bread" },
  { id: 27, name: "Flour", category: "Grain", description: "All-purpose flour" },
  { id: 28, name: "Potatoes", category: "Grain", description: "Russet potatoes" },

  // Pantry
  { id: 29, name: "Olive Oil", category: "Pantry", description: "Extra virgin olive oil" },
  { id: 30, name: "Salt", category: "Pantry", description: "Kosher salt" },
  { id: 31, name: "Black Pepper", category: "Pantry", description: "Ground black pepper" },
  { id: 32, name: "Garlic Powder", category: "Pantry", description: "Granulated garlic powder" },
  { id: 33, name: "Oregano", category: "Pantry", description: "Dried oregano" },
  { id: 34, name: "Soy Sauce", category: "Pantry", description: "Low sodium soy sauce" },
  { id: 35, name: "Vinegar", category: "Pantry", description: "White wine vinegar" },
  { id: 36, name: "Honey", category: "Pantry", description: "Pure honey" },
  { id: 37, name: "Canned Tomatoes", category: "Pantry", description: "Crushed canned tomatoes" },
  { id: 38, name: "Chicken Stock", category: "Pantry", description: "Low sodium chicken stock" },
]

const tutorialSteps = [
  {
    id: "welcome",
    title: "Welcome to Ingredient Selection!",
    description:
      "This is where you'll choose all the ingredients your restaurant uses. Let's walk through how it works.",
    position: "center" as const,
  },
  {
    id: "search",
    title: "Search & Filter",
    description: "Use the search bar to find specific ingredients, or use the category filter to browse by type.",
    target: "[data-tutorial='search-bar']",
    position: "bottom" as const,
  },
  {
    id: "catalog",
    title: "Zorgo Ingredient Catalog",
    description: "Browse our extensive catalog of common restaurant ingredients. Simply check the box to select them.",
    target: "[data-tutorial='ingredient-catalog']",
    position: "right" as const,
  },
  {
    id: "custom",
    title: "Add Custom Ingredients",
    description: "Don't see what you need? Click 'Add Custom' to add your own unique ingredients.",
    target: "[data-tutorial='add-custom-btn']",
    position: "left" as const,
  },
  {
    id: "selected",
    title: "Selected Ingredients",
    description: "Your chosen ingredients appear here. You can remove them by clicking the X button.",
    target: "[data-tutorial='selected-ingredients']",
    position: "left" as const,
  },
]

export function IngredientSelection({ onNext, onBack }: IngredientSelectionProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [selectedIngredients, setSelectedIngredients] = useState<SelectedIngredient[]>([])
  const [showCustomModal, setShowCustomModal] = useState(false)
  const [showTutorial, setShowTutorial] = useState(true)
  const [customIngredientForm, setCustomIngredientForm] = useState({
    name: "",
    category: "",
    description: "",
    isMadeOfOtherIngredients: false,
  })
  const [componentIngredients, setComponentIngredients] = useState<ComponentIngredient[]>([])

  const categories = Array.from(new Set(mockZorgoIngredients.map((ing) => ing.category)))

  const filteredIngredients = mockZorgoIngredients.filter((ingredient) => {
    const matchesSearch = ingredient.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategory = categoryFilter === "all" || ingredient.category === categoryFilter
    return matchesSearch && matchesCategory
  })

  const handleIngredientToggle = (ingredient: ZorgoIngredient, checked: boolean) => {
    if (checked) {
      const newIngredient: SelectedIngredient = {
        id: Date.now().toString(),
        zorgo_ingredient_id: ingredient.id,
        name: ingredient.name,
        is_processed: false,
        is_custom: false,
        cost_per_unit: 0,
        low_stock_threshold: 1000,
      }
      setSelectedIngredients([...selectedIngredients, newIngredient])
    } else {
      setSelectedIngredients(selectedIngredients.filter((sel) => sel.zorgo_ingredient_id !== ingredient.id))
    }
  }

  const handleAddCustomIngredient = () => {
    if (!customIngredientForm.name) return

    const newIngredient: SelectedIngredient = {
      id: Date.now().toString(),
      name: customIngredientForm.name,
      is_processed: customIngredientForm.isMadeOfOtherIngredients,
      is_custom: true,
      cost_per_unit: 0,
      low_stock_threshold: customIngredientForm.isMadeOfOtherIngredients ? 5 : 1000,
      component_ingredients: customIngredientForm.isMadeOfOtherIngredients ? componentIngredients : undefined,
    }

    setSelectedIngredients([...selectedIngredients, newIngredient])
    setCustomIngredientForm({ name: "", category: "", description: "", isMadeOfOtherIngredients: false })
    setComponentIngredients([])
    setShowCustomModal(false)
  }

  const addComponentIngredient = (zorgoIngredient: ZorgoIngredient) => {
    const existing = componentIngredients.find((comp) => comp.zorgo_ingredient_id === zorgoIngredient.id)
    if (existing) {
      setComponentIngredients(
        componentIngredients.map((comp) =>
          comp.zorgo_ingredient_id === zorgoIngredient.id ? { ...comp, quantity: comp.quantity + 1 } : comp,
        ),
      )
    } else {
      setComponentIngredients([
        ...componentIngredients,
        {
          zorgo_ingredient_id: zorgoIngredient.id,
          name: zorgoIngredient.name,
          quantity: 1,
        },
      ])
    }
  }

  const removeComponentIngredient = (zorgoIngredientId: number) => {
    setComponentIngredients(componentIngredients.filter((comp) => comp.zorgo_ingredient_id !== zorgoIngredientId))
  }

  const updateComponentQuantity = (zorgoIngredientId: number, quantity: number) => {
    if (quantity <= 0) {
      removeComponentIngredient(zorgoIngredientId)
      return
    }
    setComponentIngredients(
      componentIngredients.map((comp) =>
        comp.zorgo_ingredient_id === zorgoIngredientId ? { ...comp, quantity } : comp,
      ),
    )
  }

  const isSelected = (ingredientId: number) => {
    return selectedIngredients.some((sel) => sel.zorgo_ingredient_id === ingredientId)
  }

  const handleNext = () => {
    if (selectedIngredients.length > 0) {
      onNext(selectedIngredients)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <TutorialOverlay
        steps={tutorialSteps}
        isActive={showTutorial}
        onComplete={() => setShowTutorial(false)}
        onSkip={() => setShowTutorial(false)}
      />

      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Select Your Ingredients</h1>
              <p className="text-gray-600 mt-2">
                Choose from our catalog or add your own. Mark processed items and specify their components.
              </p>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-500">Step 1 of 5</div>
              <div className="text-lg font-semibold text-purple-600">{selectedIngredients.length} selected</div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div className="bg-purple-600 h-2 rounded-full w-1/5"></div>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="flex items-center space-x-4 mb-6" data-tutorial="search-bar">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search ingredients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category} value={category}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            className="bg-purple-600 hover:bg-purple-700 text-white"
            onClick={() => setShowCustomModal(true)}
            data-tutorial="add-custom-btn"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Custom
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Ingredient Catalog */}
          <div className="lg:col-span-2" data-tutorial="ingredient-catalog">
            <Card>
              <CardHeader>
                <CardTitle>Zorgo Ingredient Catalog</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-96 overflow-y-auto">
                  {filteredIngredients.map((ingredient) => (
                    <div
                      key={ingredient.id}
                      className={`p-4 border rounded-lg cursor-pointer transition-all ${
                        isSelected(ingredient.id)
                          ? "border-purple-500 bg-purple-50"
                          : "border-gray-200 hover:border-purple-300"
                      }`}
                      onClick={() => handleIngredientToggle(ingredient, !isSelected(ingredient.id))}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <Checkbox checked={isSelected(ingredient.id)} readOnly />
                            <h4 className="font-medium">{ingredient.name}</h4>
                          </div>
                          <p className="text-sm text-gray-600 mb-2">{ingredient.description}</p>
                          <Badge variant="outline" className="text-xs">
                            {ingredient.category}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Selected Ingredients */}
          <div data-tutorial="selected-ingredients">
            <Card>
              <CardHeader>
                <CardTitle>Selected Ingredients ({selectedIngredients.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {selectedIngredients.map((ingredient) => (
                    <div key={ingredient.id} className="p-3 bg-gray-50 rounded border">
                      <div className="flex items-center justify-between mb-2">
                        <div className="font-medium">{ingredient.name}</div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setSelectedIngredients(selectedIngredients.filter((sel) => sel.id !== ingredient.id))
                          }
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      {ingredient.is_processed && ingredient.component_ingredients && (
                        <div className="text-xs text-gray-600 mt-1">
                          Components: {ingredient.component_ingredients.map((comp) => comp.name).join(", ")}
                        </div>
                      )}
                      {ingredient.is_custom && (
                        <Badge variant="secondary" className="text-xs mt-1">
                          Custom
                        </Badge>
                      )}
                    </div>
                  ))}
                  {selectedIngredients.length === 0 && (
                    <div className="text-center text-gray-500 py-8">
                      <Package className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                      <p>No ingredients selected yet</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex justify-between mt-8">
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <Button
            className="bg-purple-600 hover:bg-purple-700 text-white"
            onClick={handleNext}
            disabled={selectedIngredients.length === 0}
          >
            Next
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </div>

        {/* Custom Ingredient Modal */}
        <Dialog open={showCustomModal} onOpenChange={setShowCustomModal}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add Custom Ingredient</DialogTitle>
              <DialogDescription>Add an ingredient that's not in our catalog.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="custom-name">Ingredient Name</Label>
                <Input
                  id="custom-name"
                  value={customIngredientForm.name}
                  onChange={(e) => setCustomIngredientForm({ ...customIngredientForm, name: e.target.value })}
                  placeholder="e.g., House Special Sauce"
                />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="made-of-ingredients"
                  checked={customIngredientForm.isMadeOfOtherIngredients}
                  onCheckedChange={(checked) =>
                    setCustomIngredientForm({ ...customIngredientForm, isMadeOfOtherIngredients: checked as boolean })
                  }
                />
                <Label htmlFor="made-of-ingredients">This custom item is made of other ingredients</Label>
              </div>

              {customIngredientForm.isMadeOfOtherIngredients && (
                <div className="border-t pt-4">
                  <Label>Component Ingredients</Label>
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto mt-2">
                    {mockZorgoIngredients.map((ingredient) => (
                      <Button
                        key={ingredient.id}
                        variant="outline"
                        size="sm"
                        onClick={() => addComponentIngredient(ingredient)}
                        className="justify-start text-left"
                      >
                        <Plus className="h-3 w-3 mr-1" />
                        {ingredient.name}
                      </Button>
                    ))}
                  </div>

                  {componentIngredients.length > 0 && (
                    <div className="mt-4">
                      <Label>Selected Components</Label>
                      <div className="space-y-2 mt-2">
                        {componentIngredients.map((comp) => (
                          <div key={comp.zorgo_ingredient_id} className="flex items-center space-x-2">
                            <span className="flex-1">{comp.name}</span>
                            <Input
                              type="number"
                              value={comp.quantity}
                              onChange={(e) =>
                                updateComponentQuantity(comp.zorgo_ingredient_id, Number.parseInt(e.target.value) || 0)
                              }
                              className="w-20"
                              min="1"
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeComponentIngredient(comp.zorgo_ingredient_id)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowCustomModal(false)}>
                  Cancel
                </Button>
                <Button
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                  onClick={handleAddCustomIngredient}
                  disabled={
                    !customIngredientForm.name ||
                    (customIngredientForm.isMadeOfOtherIngredients && componentIngredients.length === 0)
                  }
                >
                  Add Ingredient
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
