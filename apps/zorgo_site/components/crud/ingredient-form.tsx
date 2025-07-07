"use client"

import type React from "react"
import { useState, useEffect } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"

interface ZorgoIngredient {
  id: number
  name: string
  category?: string | null
  description?: string | null
}

interface Supplier {
  id: number
  name: string
}

interface IngredientFormData {
  zorgo_ingredient_id: number
  zorgo_ingredient_name: string
  is_processed: boolean
  current_quantity: number
  low_threshold: number
  cost_per_unit: number
  supplier_id?: number
  notes?: string
  constituents_data?: Array<{ constituent_ingredient_id: number; percentage: number }>
}

interface IngredientFormProps {
  mode: "create" | "edit"
  initialData?: IngredientFormData
  availableZorgoIngredients: ZorgoIngredient[]
  suppliers: Supplier[]
  onSubmit: (data: IngredientFormData) => void
  onCancel: () => void
}

export function IngredientForm({
  mode,
  initialData,
  availableZorgoIngredients,
  suppliers,
  onSubmit,
  onCancel,
}: IngredientFormProps) {
  const [formData, setFormData] = useState<IngredientFormData>({
    zorgo_ingredient_id: 0,
    zorgo_ingredient_name: "",
    is_processed: false,
    current_quantity: 0,
    low_threshold: 0,
    cost_per_unit: 0,
    supplier_id: undefined,
    notes: "",
    constituents_data: [],
  })

  useEffect(() => {
    if (initialData) {
      setFormData(initialData)
    }
  }, [initialData])

  const handleZorgoIngredientChange = (ingredientId: string) => {
    const ingredient = availableZorgoIngredients.find((ing) => ing.id === Number.parseInt(ingredientId))
    if (ingredient) {
      setFormData({
        ...formData,
        zorgo_ingredient_id: ingredient.id,
        zorgo_ingredient_name: ingredient.name,
      })
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(formData)
  }

  const selectedIngredient = availableZorgoIngredients.find((ing) => ing.id === formData.zorgo_ingredient_id)

  // Full catalog list; Radix Select provides typeahead search automatically.
  const filteredZorgoIngredients = availableZorgoIngredients

  // -----------------------
  // Constituent helpers (for processed ingredients)
  // -----------------------
  const handleAddConstituent = () => {
    setFormData({
      ...formData,
      constituents_data: [...(formData.constituents_data ?? []), { constituent_ingredient_id: 0, percentage: 0 }],
    })
  }

  const handleConstituentChange = (index: number, field: "id" | "percentage", value: string) => {
    const updated = (formData.constituents_data ?? []).map((c, i) =>
      i === index
        ? field === "id"
          ? { ...c, constituent_ingredient_id: Number.parseInt(value) }
          : { ...c, percentage: Number.parseFloat(value) || 0 }
        : c,
    )
    setFormData({ ...formData, constituents_data: updated })
  }

  const handleRemoveConstituent = (index: number) => {
    const updated = (formData.constituents_data ?? []).filter((_, i) => i !== index)
    setFormData({ ...formData, constituents_data: updated })
  }

  const totalPercentage = (formData.constituents_data ?? []).reduce((sum, c) => sum + c.percentage, 0)

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {mode === "create" && (
        <div>
          <Label htmlFor="zorgo-ingredient">Select Ingredient</Label>
          <Select
            value={formData.zorgo_ingredient_id.toString()}
            onValueChange={handleZorgoIngredientChange}
          >
            <SelectTrigger>
              <SelectValue placeholder="Choose an ingredient from catalog" />
            </SelectTrigger>
            <SelectContent className="max-h-60 overflow-y-auto max-w-lg">
              {/* Built-in typeahead: start typing to search */}
              {filteredZorgoIngredients.length === 0 ? (
                <div className="p-2 text-sm text-gray-500">No results</div>
              ) : (
                filteredZorgoIngredients.map((ingredient) => (
                  <SelectItem key={ingredient.id} value={ingredient.id.toString()}>
                    <div className="flex flex-col">
                      <span className="font-medium">{ingredient.name}</span>
                      {(ingredient.category || ingredient.description) && (
                        <span className="text-xs text-gray-500">
                          {ingredient.category ?? ""}{ingredient.category && ingredient.description ? " • " : ""}{
                            ingredient.description ?? ""
                          }
                        </span>
                      )}
                    </div>
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>
      )}

      {selectedIngredient && (
        <div className="bg-gray-50 p-4 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <h4 className="font-medium">{selectedIngredient.name}</h4>
            {selectedIngredient.category && <Badge variant="outline">{selectedIngredient.category}</Badge>}
          </div>
          {selectedIngredient.description && (
            <p className="text-sm text-gray-600">{selectedIngredient.description}</p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="current-quantity">Current Quantity</Label>
          <Input
            id="current-quantity"
            type="number"
            value={formData.current_quantity}
            onChange={(e) =>
              setFormData({
                ...formData,
                current_quantity: Number.parseInt(e.target.value) || 0,
              })
            }
            placeholder="1000"
            required
          />
          <p className="text-xs text-gray-500 mt-1">
            {formData.is_processed ? "Number of servings" : "Grams available"}
          </p>
        </div>
        <div>
          <Label htmlFor="low-threshold">Low Stock Threshold</Label>
          <Input
            id="low-threshold"
            type="number"
            value={formData.low_threshold}
            onChange={(e) =>
              setFormData({
                ...formData,
                low_threshold: Number.parseInt(e.target.value) || 0,
              })
            }
            placeholder="100"
            required
          />
          <p className="text-xs text-gray-500 mt-1">Alert when stock falls below this amount</p>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          id="is-processed"
          checked={formData.is_processed}
          onChange={(e) =>
            setFormData({
              ...formData,
              is_processed: e.target.checked,
              constituents_data: [], // reset when toggling
            })
          }
          className="rounded border-gray-300"
          /* checkbox should be editable in both modes */
        />
        <Label htmlFor="is-processed" className="text-sm">
          This is a processed ingredient (measured in servings instead of weight)
        </Label>
      </div>

      {/* Constituents section */}
      {formData.is_processed && (
        <div className="space-y-4 border rounded-lg p-4 bg-gray-50">
          <div className="flex items-center justify-between">
            <h4 className="font-medium">Processed Ingredient Composition</h4>
            <Button type="button" size="sm" onClick={handleAddConstituent}>
              + Add Constituent
            </Button>
          </div>

          {(formData.constituents_data ?? []).length === 0 && (
            <p className="text-sm text-gray-500">No constituents added yet.</p>
          )}

          {(formData.constituents_data ?? []).map((c, index) => (
            <div key={index} className="grid grid-cols-3 gap-2 items-center">
              <Select
                value={c.constituent_ingredient_id ? c.constituent_ingredient_id.toString() : ""}
                onValueChange={(val) => handleConstituentChange(index, "id", val)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select ingredient" />
                </SelectTrigger>
                <SelectContent className="max-h-48 overflow-y-auto">
                  {filteredZorgoIngredients.map((ing) => (
                    <SelectItem key={ing.id} value={ing.id.toString()}>{ing.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={c.percentage}
                onChange={(e) => handleConstituentChange(index, "percentage", e.target.value)}
                placeholder="%"
              />
              <Button type="button" variant="ghost" onClick={() => handleRemoveConstituent(index)}>
                Remove
              </Button>
            </div>
          ))}

          <p className={`text-sm ${totalPercentage === 100 ? "text-green-600" : "text-red-600"}`}>
            Total percentage: {totalPercentage}%
          </p>
        </div>
      )}

      <div>
        <Label htmlFor="notes">Notes (Optional)</Label>
        <Textarea
          id="notes"
          value={formData.notes ?? ""}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          placeholder="Special handling instructions, preferred brands, etc."
          rows={3}
        />
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-purple-600 hover:bg-purple-700 text-white"
          disabled={
            !formData.zorgo_ingredient_id ||
            !formData.current_quantity ||
            (formData.is_processed && totalPercentage !== 100)
          }
        >
          {mode === "create" ? "Add Ingredient" : "Update Ingredient"}
        </Button>
      </div>
    </form>
  )
}
