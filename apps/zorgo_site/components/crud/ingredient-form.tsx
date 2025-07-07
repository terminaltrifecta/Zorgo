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
  category: string
  description: string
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

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <Label htmlFor="zorgo-ingredient">Select Ingredient</Label>
        <Select
          value={formData.zorgo_ingredient_id.toString()}
          onValueChange={handleZorgoIngredientChange}
          disabled={mode === "edit"}
        >
          <SelectTrigger>
            <SelectValue placeholder="Choose an ingredient from catalog" />
          </SelectTrigger>
          <SelectContent>
            {availableZorgoIngredients.length === 0 ? (
              <div className="p-2 text-sm text-gray-500">No ingredients available to add</div>
            ) : (
              availableZorgoIngredients.map((ingredient) => (
                <SelectItem key={ingredient.id} value={ingredient.id.toString()}>
                  <div className="flex flex-col">
                    <span className="font-medium">{ingredient.name}</span>
                    <span className="text-xs text-gray-500">
                      {ingredient.category} • {ingredient.description}
                    </span>
                  </div>
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
        {mode === "edit" && <p className="text-xs text-gray-500 mt-1">Ingredient cannot be changed in edit mode</p>}
      </div>

      {selectedIngredient && (
        <div className="bg-gray-50 p-4 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <h4 className="font-medium">{selectedIngredient.name}</h4>
            <Badge variant="outline">{selectedIngredient.category}</Badge>
          </div>
          <p className="text-sm text-gray-600">{selectedIngredient.description}</p>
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

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="cost-per-unit">Cost per Unit</Label>
          <Input
            id="cost-per-unit"
            type="number"
            step="0.01"
            value={formData.cost_per_unit}
            onChange={(e) =>
              setFormData({
                ...formData,
                cost_per_unit: Number.parseFloat(e.target.value) || 0,
              })
            }
            placeholder="5.99"
            required
          />
          <p className="text-xs text-gray-500 mt-1">Cost per {formData.is_processed ? "serving" : "kilogram"}</p>
        </div>
        <div>
          <Label htmlFor="supplier">Supplier (Optional)</Label>
          <Select
            value={formData.supplier_id?.toString() || "0"}
            onValueChange={(value) =>
              setFormData({
                ...formData,
                supplier_id: value ? Number.parseInt(value) : undefined,
              })
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select supplier" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">No supplier</SelectItem>
              {suppliers.map((supplier) => (
                <SelectItem key={supplier.id} value={supplier.id.toString()}>
                  {supplier.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
            })
          }
          className="rounded border-gray-300"
          disabled={mode === "edit"}
        />
        <Label htmlFor="is-processed" className="text-sm">
          This is a processed ingredient (measured in servings instead of weight)
        </Label>
      </div>

      <div>
        <Label htmlFor="notes">Notes (Optional)</Label>
        <Textarea
          id="notes"
          value={formData.notes}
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
          disabled={!formData.zorgo_ingredient_id || !formData.current_quantity || !formData.cost_per_unit}
        >
          {mode === "create" ? "Add Ingredient" : "Update Ingredient"}
        </Button>
      </div>
    </form>
  )
}
