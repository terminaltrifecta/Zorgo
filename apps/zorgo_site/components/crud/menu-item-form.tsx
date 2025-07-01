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

interface MenuItemComponent {
  component_id: number
  component_name: string
  component_type: string
  servings_per_item: number
}

interface MenuItemFormData {
  name: string
  category_id: number
  category_name: string
  price: number
  description?: string
  components: MenuItemComponent[]
}

interface AvailableComponent {
  id: number
  name: string
  component_type: string
  serving_weight: number
}

interface MenuItemFormProps {
  mode: "create" | "edit"
  initialData?: MenuItemFormData
  availableComponents: AvailableComponent[]
  onSubmit: (data: MenuItemFormData) => void
  onCancel: () => void
}

const menuCategories = [
  { id: 1, name: "Pizza" },
  { id: 2, name: "Pasta" },
  { id: 3, name: "Salads" },
  { id: 4, name: "Appetizers" },
  { id: 5, name: "Entrees" },
  { id: 6, name: "Desserts" },
  { id: 7, name: "Beverages" },
  { id: 8, name: "Sides" },
]

export function MenuItemForm({ mode, initialData, availableComponents, onSubmit, onCancel }: MenuItemFormProps) {
  const [formData, setFormData] = useState<MenuItemFormData>({
    name: "",
    category_id: 1,
    category_name: "Pizza",
    price: 0,
    description: "",
    components: [],
  })

  useEffect(() => {
    if (initialData) {
      setFormData(initialData)
    }
  }, [initialData])

  const handleCategoryChange = (categoryId: string) => {
    const category = menuCategories.find((c) => c.id === Number.parseInt(categoryId))
    if (category) {
      setFormData({
        ...formData,
        category_id: category.id,
        category_name: category.name,
      })
    }
  }

  const handleAddComponent = (componentId: string) => {
    const component = availableComponents.find((comp) => comp.id === Number.parseInt(componentId))
    if (component && !formData.components.some((comp) => comp.component_id === component.id)) {
      const newComponent: MenuItemComponent = {
        component_id: component.id,
        component_name: component.name,
        component_type: component.component_type,
        servings_per_item: 1,
      }
      setFormData({
        ...formData,
        components: [...formData.components, newComponent],
      })
    }
  }

  const handleUpdateComponentServings = (index: number, servings: number) => {
    const updatedComponents = [...formData.components]
    updatedComponents[index].servings_per_item = servings
    setFormData({
      ...formData,
      components: updatedComponents,
    })
  }

  const handleRemoveComponent = (index: number) => {
    setFormData({
      ...formData,
      components: formData.components.filter((_, i) => i !== index),
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(formData)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="item-name">Menu Item Name</Label>
          <Input
            id="item-name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g., Margherita Pizza"
            required
          />
        </div>
        <div>
          <Label htmlFor="item-category">Category</Label>
          <Select value={formData.category_id.toString()} onValueChange={handleCategoryChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {menuCategories.map((category) => (
                <SelectItem key={category.id} value={category.id.toString()}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="item-price">Price ($)</Label>
        <Input
          id="item-price"
          type="number"
          step="0.01"
          value={formData.price}
          onChange={(e) => setFormData({ ...formData, price: Number.parseFloat(e.target.value) || 0 })}
          placeholder="12.99"
          required
        />
      </div>

      <div>
        <Label htmlFor="item-description">Description (Optional)</Label>
        <Textarea
          id="item-description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Brief description of the menu item"
          rows={2}
        />
      </div>

      <div>
        <Label>Components</Label>
        <div className="space-y-3 mt-2">
          {formData.components.map((component, index) => (
            <Card key={index}>
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <div className="flex-1">
                    <div className="font-medium">{component.component_name}</div>
                    <Badge variant="outline" className="text-xs mt-1">
                      {component.component_type}
                    </Badge>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Input
                      type="number"
                      step="0.1"
                      value={component.servings_per_item}
                      onChange={(e) => handleUpdateComponentServings(index, Number.parseFloat(e.target.value) || 0)}
                      placeholder="servings"
                      className="w-24"
                    />
                    <span className="text-sm text-gray-600">servings</span>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => handleRemoveComponent(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}

          <Select onValueChange={handleAddComponent}>
            <SelectTrigger>
              <SelectValue placeholder="Add component to menu item" />
            </SelectTrigger>
            <SelectContent>
              {availableComponents
                .filter((comp) => !formData.components.some((formComp) => formComp.component_id === comp.id))
                .map((component) => (
                  <SelectItem key={component.id} value={component.id.toString()}>
                    {component.name} ({component.component_type})
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-purple-600 hover:bg-purple-700 text-white"
          disabled={!formData.name || !formData.price || formData.components.length === 0}
        >
          {mode === "create" ? "Create Menu Item" : "Update Menu Item"}
        </Button>
      </div>
    </form>
  )
}
