"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ChefHat, Plus, ArrowRight, ArrowLeft, Edit, Trash2 } from "lucide-react"

interface SelectedIngredient {
  zorgo_ingredient_id: number
  name: string
  is_processed: boolean
  cost_per_unit?: number
  low_stock_threshold?: number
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

interface ComponentCreationProps {
  selectedIngredients: SelectedIngredient[]
  onNext: (components: Component[]) => void
  onBack: () => void
}

const componentTypes = ["Sauce", "Protein", "Vegetable", "Grain", "Dairy", "Garnish", "Side"]

export function ComponentCreation({ selectedIngredients, onNext, onBack }: ComponentCreationProps) {
  const [components, setComponents] = useState<Component[]>([])
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingComponent, setEditingComponent] = useState<Component | null>(null)

  const [formData, setFormData] = useState({
    name: "",
    component_type: "",
    serving_weight: "",
    prep_time_minutes: "",
    shelf_life_hours: "",
    recipe_notes: "",
    ingredients: [] as ComponentIngredient[],
  })

  const rawIngredients = selectedIngredients.filter((ing) => !ing.is_processed)

  const handleCreateComponent = () => {
    setFormData({
      name: "",
      component_type: "",
      serving_weight: "",
      prep_time_minutes: "",
      shelf_life_hours: "",
      recipe_notes: "",
      ingredients: [],
    })
    setEditingComponent(null)
    setShowCreateModal(true)
  }

  const handleEditComponent = (component: Component) => {
    setFormData({
      name: component.name,
      component_type: component.component_type,
      serving_weight: component.serving_weight.toString(),
      prep_time_minutes: component.prep_time_minutes?.toString() || "",
      shelf_life_hours: component.shelf_life_hours?.toString() || "",
      recipe_notes: component.recipe_notes || "",
      ingredients: component.ingredients,
    })
    setEditingComponent(component)
    setShowCreateModal(true)
  }

  const handleDeleteComponent = (componentId: string) => {
    setComponents(components.filter((comp) => comp.id !== componentId))
  }

  const handleSaveComponent = () => {
    if (!formData.name || !formData.component_type || !formData.serving_weight) return

    const newComponent: Component = {
      id: editingComponent?.id || Date.now().toString(),
      name: formData.name,
      component_type: formData.component_type,
      serving_weight: Number.parseFloat(formData.serving_weight),
      prep_time_minutes: formData.prep_time_minutes ? Number.parseInt(formData.prep_time_minutes) : undefined,
      shelf_life_hours: formData.shelf_life_hours ? Number.parseInt(formData.shelf_life_hours) : undefined,
      recipe_notes: formData.recipe_notes,
      ingredients: formData.ingredients,
    }

    if (editingComponent) {
      setComponents(components.map((comp) => (comp.id === editingComponent.id ? newComponent : comp)))
    } else {
      setComponents([...components, newComponent])
    }

    setShowCreateModal(false)
    setEditingComponent(null)
  }

  const handleAddIngredient = (ingredientId: number, ingredientName: string) => {
    const newIngredient: ComponentIngredient = {
      ingredient_id: ingredientId,
      ingredient_name: ingredientName,
      grams_per_serving: 0,
    }
    setFormData({
      ...formData,
      ingredients: [...formData.ingredients, newIngredient],
    })
  }

  const handleUpdateIngredientAmount = (index: number, amount: number) => {
    const updatedIngredients = [...formData.ingredients]
    if (updatedIngredients[index] !== undefined) {
      updatedIngredients[index].grams_per_serving = amount
    }
    setFormData({
      ...formData,
      ingredients: updatedIngredients,
    })
  }

  const handleRemoveIngredient = (index: number) => {
    setFormData({
      ...formData,
      ingredients: formData.ingredients.filter((_, i) => i !== index),
    })
  }

  const handleNext = () => {
    if (components.length > 0) {
      onNext(components)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Create Your Components</h1>
              <p className="text-gray-600 mt-2">
                Build prep components using your selected ingredients. These can be sauces, portioned items, or prepared
                dishes.
              </p>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-500">Step 3 of 5</div>
              <div className="text-lg font-semibold text-purple-600">{components.length} components</div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div className="bg-purple-600 h-2 rounded-full w-3/5"></div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Available Ingredients */}
          <div>
            <Card>
              <CardHeader>
                <CardTitle>Available Ingredients</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {rawIngredients.map((ingredient) => (
                    <div key={ingredient.zorgo_ingredient_id} className="p-3 bg-gray-50 rounded">
                      <div className="font-medium">{ingredient.name}</div>
                      <div className="text-sm text-gray-600">Raw ingredient</div>
                    </div>
                  ))}
                  {rawIngredients.length === 0 && (
                    <div className="text-center text-gray-500 py-8">
                      <p>No raw ingredients available</p>
                      <p className="text-sm">Go back to add some raw ingredients</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Created Components */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Your Components ({components.length})</CardTitle>
                  <Button className="bg-purple-600 hover:bg-purple-700 text-white" onClick={handleCreateComponent}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Component
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {components.map((component) => (
                    <div key={component.id} className="p-4 border rounded-lg">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <h4 className="font-medium">{component.name}</h4>
                            <Badge variant="outline">{component.component_type}</Badge>
                          </div>
                          <div className="text-sm text-gray-600 mb-2">
                            {component.serving_weight}g per serving
                            {component.prep_time_minutes && ` • ${component.prep_time_minutes} min prep`}
                            {component.shelf_life_hours && ` • ${component.shelf_life_hours}h shelf life`}
                          </div>
                          <div className="text-sm text-gray-600">
                            Ingredients: {component.ingredients.map((ing) => ing.ingredient_name).join(", ")}
                          </div>
                        </div>
                        <div className="flex space-x-2">
                          <Button variant="ghost" size="sm" onClick={() => handleEditComponent(component)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteComponent(component.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {components.length === 0 && (
                    <div className="text-center text-gray-500 py-12">
                      <ChefHat className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                      <p className="text-lg font-medium">No components created yet</p>
                      <p className="text-sm">Create your first component to get started</p>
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
            Back to Containers
          </Button>
          <Button
            className="bg-purple-600 hover:bg-purple-700 text-white"
            onClick={handleNext}
            disabled={components.length === 0}
          >
            Continue to Menu Items
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </div>

        {/* Create/Edit Component Modal */}
        <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingComponent ? "Edit Component" : "Create New Component"}</DialogTitle>
              <DialogDescription>
                Define your component details and select the ingredients needed per serving.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="component-name">Component Name</Label>
                  <Input
                    id="component-name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Marinara Sauce, Portioned Cilantro"
                  />
                </div>
                <div>
                  <Label htmlFor="component-type">Component Type</Label>
                  <Select
                    value={formData.component_type}
                    onValueChange={(value) => setFormData({ ...formData, component_type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {componentTypes.map((type) => (
                        <SelectItem key={type} value={type}>
                          {type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="serving-weight">Serving Weight (grams)</Label>
                  <Input
                    id="serving-weight"
                    type="number"
                    value={formData.serving_weight}
                    onChange={(e) => setFormData({ ...formData, serving_weight: e.target.value })}
                    placeholder="120"
                  />
                </div>
                <div>
                  <Label htmlFor="prep-time">Prep Time (minutes)</Label>
                  <Input
                    id="prep-time"
                    type="number"
                    value={formData.prep_time_minutes}
                    onChange={(e) => setFormData({ ...formData, prep_time_minutes: e.target.value })}
                    placeholder="30"
                  />
                </div>
                <div>
                  <Label htmlFor="shelf-life">Shelf Life (hours)</Label>
                  <Input
                    id="shelf-life"
                    type="number"
                    value={formData.shelf_life_hours}
                    onChange={(e) => setFormData({ ...formData, shelf_life_hours: e.target.value })}
                    placeholder="72"
                  />
                </div>
              </div>

              <div>
                <Label>Recipe Ingredients</Label>
                <div className="space-y-2 mt-2">
                  {formData.ingredients.map((ingredient, index) => (
                    <div key={index} className="flex items-center space-x-2 p-2 bg-gray-50 rounded">
                      <span className="flex-1 font-medium">{ingredient.ingredient_name}</span>
                      <Input
                        type="number"
                        value={ingredient.grams_per_serving}
                        onChange={(e) => handleUpdateIngredientAmount(index, Number.parseFloat(e.target.value) || 0)}
                        placeholder="grams"
                        className="w-24"
                      />
                      <span className="text-sm text-gray-600">g</span>
                      <Button variant="ghost" size="sm" onClick={() => handleRemoveIngredient(index)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <Select
                    onValueChange={(value) => {
                      const ingredient = rawIngredients.find((ing) => ing.zorgo_ingredient_id.toString() === value)
                      if (ingredient) {
                        handleAddIngredient(ingredient.zorgo_ingredient_id, ingredient.name)
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Add ingredient" />
                    </SelectTrigger>
                    <SelectContent>
                      {rawIngredients
                        .filter(
                          (ing) =>
                            !formData.ingredients.some((formIng) => formIng.ingredient_id === ing.zorgo_ingredient_id),
                        )
                        .map((ingredient) => (
                          <SelectItem
                            key={ingredient.zorgo_ingredient_id}
                            value={ingredient.zorgo_ingredient_id.toString()}
                          >
                            {ingredient.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="recipe-notes">Recipe Notes (Optional)</Label>
                <Textarea
                  id="recipe-notes"
                  value={formData.recipe_notes}
                  onChange={(e) => setFormData({ ...formData, recipe_notes: e.target.value })}
                  placeholder="Preparation instructions and notes..."
                  rows={3}
                />
              </div>

              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </Button>
                <Button
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                  onClick={handleSaveComponent}
                  disabled={!formData.name || !formData.component_type || !formData.serving_weight}
                >
                  {editingComponent ? "Update Component" : "Create Component"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
