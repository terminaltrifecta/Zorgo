"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card } from "@/components/ui/card"
import { Trash2 } from "lucide-react"

interface SimpleMenuItemFormProps {
  availableComponents: Array<{id: number, name: string, component_type: string, serving_weight: number}>
  categories: Array<{id: number, name: string}>
  availableBaseItems: Array<{id: number, name: string}>
  initialData?: {
    id?: number
    name: string
    category_id: number | null
    base_item_id?: number | null
    price: number
    components?: Array<{id: number, name: string, servings: number}>
  }
  onSubmit: (data: {
    name: string
    category_id: number | null
    base_item_id: number | null
    price: number
    components: Array<{id: number, name: string, servings: number}>
  }) => void
  onCancel: () => void
}

export function SimpleMenuItemForm({
  availableComponents,
  categories,
  availableBaseItems,
  initialData,
  onSubmit,
  onCancel,
}: SimpleMenuItemFormProps) {
  const [name, setName] = useState(initialData?.name || "")
  const [categoryId, setCategoryId] = useState<number | null>(initialData?.category_id || null)
  const [baseItemId, setBaseItemId] = useState<number | null>(initialData?.base_item_id || null)
  const [price, setPrice] = useState(initialData?.price?.toString() || "")
  const [selectedComponents, setSelectedComponents] = useState<Array<{id: number, name: string, servings: number}>>(initialData?.components || [])

  const addComponent = (componentId: string) => {
    const component = availableComponents.find(c => c.id === parseInt(componentId))
    if (component && !selectedComponents.some(c => c.id === component.id)) {
      setSelectedComponents([...selectedComponents, {
        id: component.id,
        name: component.name,
        servings: 1
      }])
    }
  }

  const updateComponentServings = (componentId: number, servings: number) => {
    setSelectedComponents(selectedComponents.map(c => 
      c.id === componentId ? { ...c, servings } : c
    ))
  }

  const removeComponent = (componentId: number) => {
    setSelectedComponents(selectedComponents.filter(c => c.id !== componentId))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      name,
      category_id: categoryId,
      base_item_id: baseItemId,
      price: parseFloat(price),
      components: selectedComponents
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="menu-item-name">Menu Item Name</Label>
          <Input
            id="menu-item-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Chicken Gyro"
            required
          />
        </div>

        <div>
          <Label htmlFor="menu-item-price">Price ($)</Label>
          <Input
            id="menu-item-price"
            type="number"
            step="0.01"
            min="0"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="12.99"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="menu-item-category">Category</Label>
          <Select value={categoryId?.toString() || "placeholder"} onValueChange={(val) => setCategoryId(val === "placeholder" ? null : Number(val))}>
            <SelectTrigger>
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="placeholder" disabled>Select category</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id.toString()}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="base-item-select">Base Item (Optional)</Label>
          <Select value={baseItemId?.toString() || "none"} onValueChange={(val) => setBaseItemId(val === "none" ? null : Number(val))}>
            <SelectTrigger>
              <SelectValue placeholder="Select base item or leave blank" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None - Standalone Item</SelectItem>
              {availableBaseItems.map((baseItem) => (
                <SelectItem key={baseItem.id} value={baseItem.id.toString()}>
                  {baseItem.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <Label className="text-lg font-medium">Components</Label>
          <Select value="" onValueChange={addComponent}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Add component" />
            </SelectTrigger>
            <SelectContent>
              {availableComponents
                .filter(c => !selectedComponents.some(sc => sc.id === c.id))
                .map((component) => (
                  <SelectItem key={component.id} value={component.id.toString()}>
                    {component.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-3">
          {selectedComponents.map((component) => (
            <Card key={component.id} className="p-4">
              <div className="flex items-center space-x-4">
                <div className="flex-1">
                  <span className="font-medium">{component.name}</span>
                </div>
                <div className="w-32">
                  <Label>Servings</Label>
                  <Input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={component.servings}
                    onChange={(e) => updateComponentServings(component.id, parseFloat(e.target.value) || 1)}
                  />
                </div>
                <Button
                  type="button"
                  onClick={() => removeComponent(component.id)}
                  variant="destructive"
                  size="sm"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}

          {selectedComponents.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No components added yet. Select components from the dropdown above.
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white">
          {initialData ? "Update Menu Item" : "Create Menu Item"}
        </Button>
      </div>
    </form>
  )
} 