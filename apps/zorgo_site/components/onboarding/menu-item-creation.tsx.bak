"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Menu, Plus, ArrowLeft, Edit, Trash2, ArrowRight } from "lucide-react"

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

interface MenuItemCreationProps {
  components: Component[]
  onComplete: (menuItems: MenuItem[]) => void
  onBack: () => void
}

const menuCategories = ["Pizza", "Pasta", "Salads", "Appetizers", "Entrees", "Desserts", "Beverages", "Sides"]

export function MenuItemCreation({ components, onComplete, onBack }: MenuItemCreationProps) {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingMenuItem, setEditingMenuItem] = useState<MenuItem | null>(null)

  const [formData, setFormData] = useState({
    name: "",
    category: "",
    price: "",
    description: "",
    components: [] as MenuItemComponent[],
  })

  const handleCreateMenuItem = () => {
    setFormData({
      name: "",
      category: "",
      price: "",
      description: "",
      components: [],
    })
    setEditingMenuItem(null)
    setShowCreateModal(true)
  }

  const handleEditMenuItem = (menuItem: MenuItem) => {
    setFormData({
      name: menuItem.name,
      category: menuItem.category,
      price: menuItem.price.toString(),
      description: menuItem.description || "",
      components: menuItem.components,
    })
    setEditingMenuItem(menuItem)
    setShowCreateModal(true)
  }

  const handleDeleteMenuItem = (menuItemId: string) => {
    setMenuItems(menuItems.filter((item) => item.id !== menuItemId))
  }

  const handleSaveMenuItem = () => {
    if (!formData.name || !formData.category || !formData.price) return

    const newMenuItem: MenuItem = {
      id: editingMenuItem?.id || Date.now().toString(),
      name: formData.name,
      category: formData.category,
      price: Number.parseFloat(formData.price),
      description: formData.description,
      components: formData.components,
    }

    if (editingMenuItem) {
      setMenuItems(menuItems.map((item) => (item.id === editingMenuItem.id ? newMenuItem : item)))
    } else {
      setMenuItems([...menuItems, newMenuItem])
    }

    setShowCreateModal(false)
    setEditingMenuItem(null)
  }

  const handleAddComponent = (componentId: string, componentName: string) => {
    const newComponent: MenuItemComponent = {
      component_id: componentId,
      component_name: componentName,
      servings_per_item: 1,
    }
    setFormData({
      ...formData,
      components: [...formData.components, newComponent],
    })
  }

  const handleUpdateComponentServings = (index: number, servings: number) => {
    const updatedComponents = [...formData.components]
    if (updatedComponents[index] !== undefined) {
      updatedComponents[index].servings_per_item = servings
    }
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

  const handleComplete = () => {
    onComplete(menuItems)
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Create Your Menu Items</h1>
              <p className="text-gray-600 mt-2">
                Build your menu items using the components you've created. Set prices and descriptions.
              </p>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-500">Step 4 of 5</div>
              <div className="text-lg font-semibold text-purple-600">{menuItems.length} menu items</div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div className="bg-purple-600 h-2 rounded-full w-4/5"></div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Available Components */}
          <div>
            <Card>
              <CardHeader>
                <CardTitle>Available Components</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {components.map((component) => (
                    <div key={component.id} className="p-3 bg-gray-50 rounded">
                      <div className="font-medium">{component.name}</div>
                      <div className="text-sm text-gray-600">
                        {component.component_type} • {component.serving_weight}g
                      </div>
                    </div>
                  ))}
                  {components.length === 0 && (
                    <div className="text-center text-gray-500 py-8">
                      <p>No components available</p>
                      <p className="text-sm">Go back to create some components</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Created Menu Items */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Your Menu Items ({menuItems.length})</CardTitle>
                  <Button className="bg-purple-600 hover:bg-purple-700 text-white" onClick={handleCreateMenuItem}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Menu Item
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {menuItems.map((menuItem) => (
                    <div key={menuItem.id} className="p-4 border rounded-lg">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <h4 className="font-medium">{menuItem.name}</h4>
                            <Badge variant="outline">{menuItem.category}</Badge>
                            <span className="text-lg font-bold text-purple-600">${menuItem.price.toFixed(2)}</span>
                          </div>
                          {menuItem.description && <p className="text-sm text-gray-600 mb-2">{menuItem.description}</p>}
                          <div className="text-sm text-gray-600">
                            Components:{" "}
                            {menuItem.components
                              .map((comp) => `${comp.component_name} (${comp.servings_per_item})`)
                              .join(", ")}
                          </div>
                        </div>
                        <div className="flex space-x-2">
                          <Button variant="ghost" size="sm" onClick={() => handleEditMenuItem(menuItem)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteMenuItem(menuItem.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {menuItems.length === 0 && (
                    <div className="text-center text-gray-500 py-12">
                      <Menu className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                      <p className="text-lg font-medium">No menu items created yet</p>
                      <p className="text-sm">Create your first menu item to get started</p>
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
            Back to Components
          </Button>
          <Button className="bg-purple-600 hover:bg-purple-700 text-white" onClick={handleComplete}>
            Continue to Modifications
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </div>

        {/* Create/Edit Menu Item Modal */}
        <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingMenuItem ? "Edit Menu Item" : "Create New Menu Item"}</DialogTitle>
              <DialogDescription>Define your menu item details and select the components needed.</DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="item-name">Menu Item Name</Label>
                  <Input
                    id="item-name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Margherita Pizza"
                  />
                </div>
                <div>
                  <Label htmlFor="item-category">Category</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) => setFormData({ ...formData, category: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {menuCategories.map((category) => (
                        <SelectItem key={category} value={category}>
                          {category}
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
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  placeholder="12.99"
                />
              </div>

              <div>
                <Label htmlFor="item-description">Description (Optional)</Label>
                <Input
                  id="item-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Brief description of the menu item"
                />
              </div>

              <div>
                <Label>Components</Label>
                <div className="space-y-2 mt-2">
                  {formData.components.map((component, index) => (
                    <div key={index} className="flex items-center space-x-2 p-2 bg-gray-50 rounded">
                      <span className="flex-1 font-medium">{component.component_name}</span>
                      <Input
                        type="number"
                        step="0.1"
                        value={component.servings_per_item}
                        onChange={(e) => handleUpdateComponentServings(index, Number.parseFloat(e.target.value) || 0)}
                        placeholder="servings"
                        className="w-24"
                      />
                      <span className="text-sm text-gray-600">servings</span>
                      <Button variant="ghost" size="sm" onClick={() => handleRemoveComponent(index)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <Select
                    onValueChange={(value) => {
                      const component = components.find((comp) => comp.id === value)
                      if (component) {
                        handleAddComponent(component.id, component.name)
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Add component" />
                    </SelectTrigger>
                    <SelectContent>
                      {components
                        .filter((comp) => !formData.components.some((formComp) => formComp.component_id === comp.id))
                        .map((component) => (
                          <SelectItem key={component.id} value={component.id}>
                            {component.name} ({component.component_type})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </Button>
                <Button
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                  onClick={handleSaveMenuItem}
                  disabled={!formData.name || !formData.category || !formData.price}
                >
                  {editingMenuItem ? "Update Menu Item" : "Create Menu Item"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
