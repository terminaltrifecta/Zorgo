"use client"

import type React from "react"
import { useState, useEffect } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Trash2, Plus } from "lucide-react"

/* ---------- types ---------- */
interface ComponentIngredient {
  ingredient_id: number
  ingredient_name: string
  grams_per_serving: number
}

interface ComponentFormData {
  name: string
  component_type_id: number
  component_type_name: string
  serving_weight: number
  recipe_notes?: string
  ingredients: ComponentIngredient[]
  stored_in_container: boolean
  container_id?: number | null
  servings_per_container?: number
  low_threshold_containers?: number
  current_quantity_containers?: number
  current_quantity_grams?: number
  low_threshold_grams?: number
}

interface AvailableIngredient {
  id: number
  name: string
  is_processed: boolean
}

interface ComponentFormProps {
  mode: "create" | "edit"
  initialData?: ComponentFormData
  availableIngredients: AvailableIngredient[]
  availableContainers?: { id: number; name: string }[]
  componentTypes: { id: number; name: string }[]
  onSubmit: (data: ComponentFormData) => void
  onCancel: () => void
  onManageContainers?: () => void
}

/* ---------- component ---------- */
export function ComponentForm({ mode, initialData, availableIngredients, availableContainers = [], componentTypes, onSubmit, onCancel, onManageContainers }: ComponentFormProps) {
  /* ----- state ----- */
  const [formData, setFormData] = useState<ComponentFormData>({
    name: "",
    component_type_id: componentTypes[0]?.id ?? 0,
    component_type_name: componentTypes[0]?.name ?? "",
    serving_weight: 0,
    recipe_notes: "",
    ingredients: [],
    stored_in_container: false,
    container_id: null,
    servings_per_container: 0,
    low_threshold_containers: 0,
    current_quantity_containers: 0,
    current_quantity_grams: 0,
    low_threshold_grams: 0,
  })

  /* ----- effects ----- */
  useEffect(() => {
    if (initialData) {
      setFormData({
        ...initialData,
        ingredients: initialData.ingredients ?? [],
      })
    }
  }, [initialData])

  // update defaults when component types loaded
  useEffect(() => {
    if (componentTypes.length > 0 && formData.component_type_id === 0) {
      setFormData((d) => ({ ...d, component_type_id: componentTypes[0]?.id ?? 0, component_type_name: componentTypes[0]?.name ?? "" }))
    }
  }, [componentTypes])

  /* ----- helpers ----- */
  const rawIngredients = availableIngredients.filter((i) => !i.is_processed)

  const handleComponentTypeChange = (id: string) => {
    const type = componentTypes.find((t) => t.id === Number(id))
    if (type)
      setFormData((d) => ({
        ...d,
        component_type_id: type.id,
        component_type_name: type.name,
      }))
  }

  const handleAddIngredient = (id: string) => {
    const ing = rawIngredients.find((i) => i.id === Number(id))
    if (ing && !formData.ingredients.some((f) => f.ingredient_id === ing.id)) {
      setFormData((d) => ({
        ...d,
        ingredients: [...d.ingredients, { ingredient_id: ing.id, ingredient_name: ing.name, grams_per_serving: 0 }],
      }))
    }
  }

  const handleUpdateIngredientAmount = (idx: number, amt: number) => {
    setFormData((d) => {
      const copy = [...d.ingredients]
      if (copy[idx] !== undefined) {
        copy[idx].grams_per_serving = amt
      }
      return { ...d, ingredients: copy }
    })
  }

  const handleRemoveIngredient = (idx: number) =>
    setFormData((d) => ({
      ...d,
      ingredients: d.ingredients.filter((_, i) => i !== idx),
    }))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const hasInvalid = formData.ingredients.some((ing) => !ing.grams_per_serving || ing.grams_per_serving <= 0)
    if (hasInvalid) {
      alert('Each recipe ingredient must have a positive gram amount.')
      return
    }
    onSubmit(formData)
  }

  /* ----- derived ----- */
  const remainingIngredients = rawIngredients.filter(
    (raw) => !formData.ingredients.some((f) => f.ingredient_id === raw.id),
  )

  const totalIngredientWeight = formData.ingredients.reduce((sum, ing) => sum + (ing.grams_per_serving || 0), 0)
  const gramsExceed = totalIngredientWeight > formData.serving_weight

  const hasInvalidAmounts = formData.ingredients.some((ing) => !ing.grams_per_serving || ing.grams_per_serving <= 0)

  /* ----- UI ----- */
  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* name & type */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="component-name">Component Name</Label>
          <Input
            id="component-name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g., Marinara Sauce"
            required
          />
        </div>
        <div>
          <Label htmlFor="component-type">Component Type</Label>
          <Select value={String(formData.component_type_id)} onValueChange={handleComponentTypeChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {componentTypes.map((t) => (
                <SelectItem key={t.id} value={String(t.id)}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* serving weight */}
      <div>
        <Label htmlFor="serving-weight">Serving Weight (g)</Label>
        <Input
          id="serving-weight"
          type="number"
          value={formData.serving_weight}
          onChange={(e) =>
            setFormData({
              ...formData,
              serving_weight: Number(e.target.value) || 0,
            })
          }
          placeholder="120"
          required
        />
        <p className={`text-xs mt-1 ${gramsExceed ? 'text-red-600' : 'text-gray-500'}`}>
          Total ingredient weight: {totalIngredientWeight} g / {formData.serving_weight || 0} g
        </p>
      </div>

      {/* ingredients list */}
      <div>
        <Label>Recipe Ingredients</Label>
        <div className="space-y-3 mt-2">
          {formData.ingredients.map((ing, i) => (
            <Card key={ing.ingredient_id}>
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <div className="flex-1">
                    <div className="font-medium">{ing.ingredient_name}</div>
                    <Badge variant="outline" className="text-xs mt-1">
                      Raw Ingredient
                    </Badge>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Input
                      type="number"
                      step="0.1"
                      value={ing.grams_per_serving}
                      onChange={(e) => handleUpdateIngredientAmount(i, Number(e.target.value) || 0)}
                      className="w-24"
                    />
                    <span className="text-sm text-gray-600">g</span>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => handleRemoveIngredient(i)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}

          {remainingIngredients.length > 0 && (
            <Select onValueChange={handleAddIngredient}>
              <SelectTrigger>
                <SelectValue placeholder="Add ingredient to recipe" />
              </SelectTrigger>
              <SelectContent>
                {remainingIngredients.map((raw) => (
                  <SelectItem key={raw.id} value={String(raw.id)}>
                    {raw.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {remainingIngredients.length === 0 && formData.ingredients.length === 0 && (
            <p className="text-sm text-gray-500">Add an ingredient first before creating components.</p>
          )}
        </div>
      </div>

      {/* Container toggle */}
      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          id="stored-in-container"
          checked={formData.stored_in_container}
          onChange={(e) => setFormData({ ...formData, stored_in_container: e.target.checked })}
        />
        <Label htmlFor="stored-in-container">This component is stored in a container</Label>
      </div>

      {formData.stored_in_container ? (
        <div className="space-y-4">
          <div>
            <Label htmlFor="container-select">Container</Label>
            <Select
              value={formData.container_id?.toString() ?? ""}
              onValueChange={(val) => setFormData({ ...formData, container_id: Number(val) })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select container" />
              </SelectTrigger>
              <SelectContent>
                {availableContainers.length === 0 ? (
                  <div className="p-2 text-sm text-gray-500 space-y-2">
                    <p>No containers available</p>
                    {onManageContainers && (
                      <Button size="sm" variant="outline" onClick={onManageContainers} className="w-full">
                        <Plus className="h-3 w-3 mr-1" /> Manage Containers
                      </Button>
                    )}
                  </div>
                ) : (
                  availableContainers.map((c) => (
                    <SelectItem key={c.id} value={c.id.toString()}>
                      {c.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="servings-per-container">Quantity per Container (servings)</Label>
              <Input
                id="servings-per-container"
                type="number"
                value={formData.servings_per_container ?? 0}
                onChange={(e) => setFormData({ ...formData, servings_per_container: Number(e.target.value) || 0 })}
                required
              />
            </div>
            <div>
              <Label htmlFor="current-containers">Current Quantity (containers)</Label>
              <Input
                id="current-containers"
                type="number"
                value={formData.current_quantity_containers ?? 0}
                onChange={(e) => setFormData({ ...formData, current_quantity_containers: Number(e.target.value) || 0 })}
                required
              />
            </div>
            <div>
              <Label htmlFor="lt-containers">Low Threshold (containers)</Label>
              <Input
                id="lt-containers"
                type="number"
                value={formData.low_threshold_containers ?? 0}
                onChange={(e) => setFormData({ ...formData, low_threshold_containers: Number(e.target.value) || 0 })}
                required
              />
            </div>
          </div>
          {onManageContainers && (
            <Button size="sm" variant="link" onClick={onManageContainers} className="mt-2 px-0 text-purple-600">
              Manage Containers
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="current-qty-grams">Current Quantity (g)</Label>
            <Input
              id="current-qty-grams"
              type="number"
              value={formData.current_quantity_grams ?? 0}
              onChange={(e) => setFormData({ ...formData, current_quantity_grams: Number(e.target.value) || 0 })}
              required
            />
          </div>
          <div>
            <Label htmlFor="low-threshold-grams">Low Threshold (g)</Label>
            <Input
              id="low-threshold-grams"
              type="number"
              value={formData.low_threshold_grams ?? 0}
              onChange={(e) => setFormData({ ...formData, low_threshold_grams: Number(e.target.value) || 0 })}
              required
            />
          </div>
        </div>
      )}

      {/* notes */}
      <div>
        <Label htmlFor="recipe-notes">Recipe Notes (optional)</Label>
        <Textarea
          id="recipe-notes"
          rows={3}
          value={formData.recipe_notes ?? ""}
          onChange={(e) => setFormData({ ...formData, recipe_notes: e.target.value })}
          placeholder="Preparation instructions…"
        />
      </div>

      {/* actions */}
      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-purple-600 hover:bg-purple-700 text-white"
          disabled={
            !formData.name ||
            !formData.serving_weight ||
            formData.ingredients.length === 0 ||
            gramsExceed ||
            (formData.stored_in_container
              ? !formData.container_id || !formData.servings_per_container || !formData.current_quantity_containers
              : !formData.current_quantity_grams) ||
            hasInvalidAmounts
          }
        >
          {mode === "create" ? "Create Component" : "Update Component"}
        </Button>
      </div>
    </form>
  )
}
