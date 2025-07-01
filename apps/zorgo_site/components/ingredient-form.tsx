"use client"

import type React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"

interface IngredientFormProps {
  mode: "create" | "edit"
  ingredient?: any
  onClose: () => void
}

export function IngredientForm({ mode, ingredient, onClose }: IngredientFormProps) {
  const [formData, setFormData] = useState({
    name: ingredient?.ingredient || "",
    unit: ingredient?.unit || "lbs",
    costPerUnit: ingredient?.costPerUnit?.toString() || "",
    threshold: ingredient?.threshold?.toString() || "",
    supplier: ingredient?.supplier || "",
    category: ingredient?.category || "",
    description: ingredient?.description || "",
  })

  const units = ["lbs", "kg", "oz", "each", "pint", "gram"]
  const suppliers = ["Fresh Farm Co", "Valley Produce", "Prime Meats Ltd", "Dairy Fresh"]
  const categories = ["Produce", "Meat", "Dairy", "Pantry", "Spices", "Beverages"]

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    console.log(`${mode === "create" ? "Creating" : "Updating"} ingredient:`, formData)
    onClose()
  }

  const handleDelete = () => {
    if (mode === "edit" && ingredient) {
      console.log("Deleting ingredient:", ingredient.ingredient)
      onClose()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="ingredient-name">Ingredient Name</Label>
          <Input
            id="ingredient-name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g., Tomatoes"
            required
          />
        </div>
        <div>
          <Label htmlFor="unit">Unit of Measurement</Label>
          <Select value={formData.unit} onValueChange={(value) => setFormData({ ...formData, unit: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {units.map((unit) => (
                <SelectItem key={unit} value={unit}>
                  {unit}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="cost-per-unit">Cost per Unit ($)</Label>
          <Input
            id="cost-per-unit"
            type="number"
            step="0.01"
            value={formData.costPerUnit}
            onChange={(e) => setFormData({ ...formData, costPerUnit: e.target.value })}
            placeholder="0.00"
            required
          />
        </div>
        <div>
          <Label htmlFor="threshold">Reorder Threshold</Label>
          <Input
            id="threshold"
            type="number"
            step="0.1"
            value={formData.threshold}
            onChange={(e) => setFormData({ ...formData, threshold: e.target.value })}
            placeholder="10"
            required
          />
        </div>
        <div>
          <Label htmlFor="supplier">Primary Supplier</Label>
          <Select value={formData.supplier} onValueChange={(value) => setFormData({ ...formData, supplier: value })}>
            <SelectTrigger>
              <SelectValue placeholder="Select supplier" />
            </SelectTrigger>
            <SelectContent>
              {suppliers.map((supplier) => (
                <SelectItem key={supplier} value={supplier}>
                  {supplier}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="category">Category</Label>
          <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
            <SelectTrigger>
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category} value={category}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="description">Description (Optional)</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Additional notes about this ingredient..."
          rows={3}
        />
      </div>

      <div className="flex justify-between">
        <div>
          {mode === "edit" && (
            <Button type="button" variant="destructive" onClick={handleDelete}>
              Delete Ingredient
            </Button>
          )}
        </div>
        <div className="flex space-x-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{mode === "create" ? "Create Ingredient" : "Update Ingredient"}</Button>
        </div>
      </div>
    </form>
  )
} 