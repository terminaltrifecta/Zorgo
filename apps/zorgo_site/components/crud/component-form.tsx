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
import { Trash2 } from "lucide-react"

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
  prep_time_minutes?: number
  shelf_life_hours?: number
  recipe_notes?: string
  ingredients: ComponentIngredient[]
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
  onSubmit: (data: ComponentFormData) => void
  onCancel: () => void
}

/* ---------- static ---------- */
const componentTypes = [
  { id: 1, name: "Sauce" },
  { id: 2, name: "Protein" },
  { id: 3, name: "Vegetable" },
  { id: 4, name: "Grain" },
  { id: 5, name: "Dairy" },
  { id: 6, name: "Garnish" },
  { id: 7, name: "Side" },
]

/* ---------- component ---------- */
export function ComponentForm({ mode, initialData, availableIngredients, onSubmit, onCancel }: ComponentFormProps) {
  /* ----- state ----- */
  const [formData, setFormData] = useState<ComponentFormData>({
    name: "",
    component_type_id: 1,
    component_type_name: "Sauce",
    serving_weight: 0,
    prep_time_minutes: undefined,
    shelf_life_hours: undefined,
    recipe_notes: "",
    ingredients: [],
  })

  /* ----- effects ----- */
  useEffect(() => {
    if (initialData) setFormData(initialData)
  }, [initialData])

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
      copy[idx].grams_per_serving = amt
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
    onSubmit(formData)
  }

  /* ----- UI ----- */
  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* top row */}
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

      {/* numeric row */}
      <div className="grid grid-cols-3 gap-4">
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
        </div>

        <div>
          <Label htmlFor="prep-time">Prep Time (min)</Label>
          <Input
            id="prep-time"
            type="number"
            value={formData.prep_time_minutes !== undefined ? formData.prep_time_minutes : ""}
            onChange={(e) =>
              setFormData({
                ...formData,
                prep_time_minutes: e.target.value === "" ? undefined : Number.parseInt(e.target.value),
              })
            }
            placeholder="30"
          />
        </div>

        <div>
          <Label htmlFor="shelf-life">Shelf Life (hrs)</Label>
          <Input
            id="shelf-life"
            type="number"
            value={formData.shelf_life_hours !== undefined ? formData.shelf_life_hours : ""}
            onChange={(e) =>
              setFormData({
                ...formData,
                shelf_life_hours: e.target.value === "" ? undefined : Number.parseInt(e.target.value),
              })
            }
            placeholder="72"
          />
        </div>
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

          <Select onValueChange={handleAddIngredient}>
            <SelectTrigger>
              <SelectValue placeholder="Add ingredient to recipe" />
            </SelectTrigger>
            <SelectContent>
              {rawIngredients
                .filter((raw) => !formData.ingredients.some((f) => f.ingredient_id === raw.id))
                .map((raw) => (
                  <SelectItem key={raw.id} value={String(raw.id)}>
                    {raw.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* notes */}
      <div>
        <Label htmlFor="recipe-notes">Recipe Notes (optional)</Label>
        <Textarea
          id="recipe-notes"
          rows={3}
          value={formData.recipe_notes}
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
          disabled={!formData.name || !formData.serving_weight}
        >
          {mode === "create" ? "Create Component" : "Update Component"}
        </Button>
      </div>
    </form>
  )
}
