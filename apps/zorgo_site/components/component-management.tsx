"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Trash2, Edit, Plus, ChefHat, Clock, Users } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface Component {
  id: number
  franchise_id: number
  name: string
  component_type_id: number
  component_type: string
  current_quantity: number
  low_stock_threshold?: number
  serving_weight?: number
  prep_time_minutes?: number
  shelf_life_hours?: number
  recipe_notes?: string
  created_at: Date
}

interface ComponentIngredient {
  id: number
  component_id: number
  ingredient_id: number
  ingredient_name: string
  quantity_needed: number
  unit: string
}

const mockComponents: Component[] = [
  {
    id: 1,
    franchise_id: 1,
    name: "Marinara Sauce",
    component_type_id: 1,
    component_type: "Sauce",
    current_quantity: 10.5,
    low_stock_threshold: 5.0,
    serving_weight: 120.0,
    prep_time_minutes: 45,
    shelf_life_hours: 72,
    recipe_notes: "Simmer for 30 minutes, season to taste",
    created_at: new Date(),
  },
  {
    id: 2,
    franchise_id: 1,
    name: "House Salad Mix",
    component_type_id: 2,
    component_type: "Vegetable",
    current_quantity: 8.2,
    low_stock_threshold: 3.0,
    serving_weight: 150.0,
    prep_time_minutes: 15,
    shelf_life_hours: 24,
    recipe_notes: "Wash and chop fresh daily",
    created_at: new Date(),
  },
  {
    id: 3,
    franchise_id: 1,
    name: "Beef Patty",
    component_type_id: 3,
    component_type: "Protein",
    current_quantity: 15.0,
    low_stock_threshold: 8.0,
    serving_weight: 200.0,
    prep_time_minutes: 5,
    shelf_life_hours: 48,
    recipe_notes: "Form patties, season with house blend",
    created_at: new Date(),
  },
]

const mockComponentIngredients: ComponentIngredient[] = [
  { id: 1, component_id: 1, ingredient_id: 1, ingredient_name: "Tomatoes", quantity_needed: 2.0, unit: "lbs" },
  { id: 2, component_id: 1, ingredient_id: 2, ingredient_name: "Onions", quantity_needed: 0.5, unit: "lbs" },
  { id: 3, component_id: 2, ingredient_id: 6, ingredient_name: "Lettuce", quantity_needed: 1.0, unit: "lbs" },
  { id: 4, component_id: 2, ingredient_id: 7, ingredient_name: "Carrots", quantity_needed: 0.3, unit: "lbs" },
  { id: 5, component_id: 3, ingredient_id: 3, ingredient_name: "Beef", quantity_needed: 1.0, unit: "lbs" },
]

const componentTypes = [
  { id: 1, name: "Sauce" },
  { id: 2, name: "Vegetable" },
  { id: 3, name: "Protein" },
  { id: 4, name: "Grain" },
  { id: 5, name: "Dairy" },
]

export function ComponentManagement({ onClose }: { onClose: () => void }) {
  const [components, setComponents] = useState<Component[]>(mockComponents)
  const [componentIngredients, setComponentIngredients] = useState<ComponentIngredient[]>(mockComponentIngredients)
  const [editingComponent, setEditingComponent] = useState<Component | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [viewingRecipe, setViewingRecipe] = useState<Component | null>(null)
  const [prepModal, setPrepModal] = useState<Component | null>(null)

  const [formData, setFormData] = useState({
    name: "",
    component_type_id: 1,
    serving_weight: "",
    low_stock_threshold: "",
    prep_time_minutes: "",
    shelf_life_hours: "",
    recipe_notes: "",
  })

  const handleSave = () => {
    if (editingComponent) {
      setComponents(
        components.map((component) =>
          component.id === editingComponent.id
            ? {
                ...component,
                ...formData,
                component_type: componentTypes.find((t) => t.id === formData.component_type_id)?.name || "",
                serving_weight: Number.parseFloat(formData.serving_weight) || undefined,
                low_stock_threshold: Number.parseFloat(formData.low_stock_threshold) || undefined,
                prep_time_minutes: Number.parseInt(formData.prep_time_minutes) || undefined,
                shelf_life_hours: Number.parseInt(formData.shelf_life_hours) || undefined,
              }
            : component,
        ),
      )
      setEditingComponent(null)
    } else {
      const newComponent: Component = {
        id: Math.max(...components.map((c) => c.id)) + 1,
        franchise_id: 1,
        ...formData,
        component_type: componentTypes.find((t) => t.id === formData.component_type_id)?.name || "",
        current_quantity: 0,
        serving_weight: Number.parseFloat(formData.serving_weight) || undefined,
        low_stock_threshold: Number.parseFloat(formData.low_stock_threshold) || undefined,
        prep_time_minutes: Number.parseInt(formData.prep_time_minutes) || undefined,
        shelf_life_hours: Number.parseInt(formData.shelf_life_hours) || undefined,
        created_at: new Date(),
      }
      setComponents([...components, newComponent])
      setIsCreating(false)
    }
    resetForm()
  }

  const resetForm = () => {
    setFormData({
      name: "",
      component_type_id: 1,
      serving_weight: "",
      low_stock_threshold: "",
      prep_time_minutes: "",
      shelf_life_hours: "",
      recipe_notes: "",
    })
  }

  const handleEdit = (component: Component) => {
    setEditingComponent(component)
    setFormData({
      name: component.name,
      component_type_id: component.component_type_id,
      serving_weight: component.serving_weight?.toString() || "",
      low_stock_threshold: component.low_stock_threshold?.toString() || "",
      prep_time_minutes: component.prep_time_minutes?.toString() || "",
      shelf_life_hours: component.shelf_life_hours?.toString() || "",
      recipe_notes: component.recipe_notes || "",
    })
  }

  const handleDelete = (componentId: number) => {
    setComponents(components.filter((component) => component.id !== componentId))
  }

  const handleCreate = () => {
    setIsCreating(true)
    resetForm()
  }

  const handleCancel = () => {
    setEditingComponent(null)
    setIsCreating(false)
    resetForm()
  }

  const handlePrepComponent = (component: Component, quantity: number) => {
    // Update component quantity
    setComponents(
      components.map((c) => (c.id === component.id ? { ...c, current_quantity: c.current_quantity + quantity } : c)),
    )
    setPrepModal(null)
  }

  const getComponentIngredients = (componentId: number) => {
    return componentIngredients.filter((ci) => ci.component_id === componentId)
  }

  const getShelfLifeStatus = (component: Component) => {
    if (!component.shelf_life_hours) return "No expiry set"

    // Mock calculation - in real app, you'd track when component was prepared
    const hoursRemaining = component.shelf_life_hours - 12 // Mock: 12 hours since prep

    if (hoursRemaining <= 0) return "Expired"
    if (hoursRemaining <= 6) return "Expires soon"
    return `${hoursRemaining}h remaining`
  }

  const getShelfLifeColor = (component: Component) => {
    const status = getShelfLifeStatus(component)
    if (status === "Expired") return "text-red-600"
    if (status === "Expires soon") return "text-orange-600"
    return "text-green-600"
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Component Management</h3>
        <Button onClick={handleCreate} className="flex items-center space-x-2">
          <Plus className="h-4 w-4" />
          <span>Add Component</span>
        </Button>
      </div>

      {/* Components Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center space-x-2">
              <ChefHat className="h-4 w-4" />
              <span>Total Components</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{components.length}</div>
            <p className="text-xs text-muted-foreground">Active recipes</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center space-x-2">
              <Clock className="h-4 w-4" />
              <span>Expiring Soon</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {components.filter((c) => getShelfLifeStatus(c) === "Expires soon").length}
            </div>
            <p className="text-xs text-muted-foreground">Within 6 hours</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center space-x-2">
              <Users className="h-4 w-4" />
              <span>Total Servings</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {components.reduce((sum, c) => sum + c.current_quantity, 0).toFixed(1)}
            </div>
            <p className="text-xs text-muted-foreground">Ready to serve</p>
          </CardContent>
        </Card>
      </div>

      <div className="max-h-96 overflow-y-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Component Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Current Stock</TableHead>
              <TableHead>Serving Weight</TableHead>
              <TableHead>Shelf Life</TableHead>
              <TableHead>Prep Time</TableHead>
              <TableHead className="w-32">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {components.map((component) => (
              <TableRow key={component.id}>
                <TableCell className="font-medium">
                  <div className="flex items-center space-x-2">
                    <span>{component.name}</span>
                    {component.current_quantity <= (component.low_stock_threshold || 0) && (
                      <Badge variant="destructive" className="text-xs">
                        Low Stock
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{component.component_type}</Badge>
                </TableCell>
                <TableCell>
                  <span
                    className={
                      component.current_quantity <= (component.low_stock_threshold || 0)
                        ? "text-red-600 font-semibold"
                        : ""
                    }
                  >
                    {component.current_quantity} servings
                  </span>
                </TableCell>
                <TableCell>{component.serving_weight ? `${component.serving_weight}g` : "Not set"}</TableCell>
                <TableCell className={getShelfLifeColor(component)}>{getShelfLifeStatus(component)}</TableCell>
                <TableCell>{component.prep_time_minutes ? `${component.prep_time_minutes}min` : "Not set"}</TableCell>
                <TableCell>
                  <div className="flex space-x-1">
                    <Button variant="ghost" size="sm" onClick={() => setViewingRecipe(component)} title="View Recipe">
                      <ChefHat className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setPrepModal(component)} title="Prep Component">
                      <Plus className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleEdit(component)} title="Edit">
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(component.id)} title="Delete">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Edit/Create Form Modal */}
      <Dialog open={!!editingComponent || isCreating} onOpenChange={handleCancel}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingComponent ? "Edit Component" : "Create New Component"}</DialogTitle>
            <DialogDescription>
              {editingComponent ? "Update component information" : "Add a new component to your menu"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="component-name">Component Name</Label>
              <Input
                id="component-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Marinara Sauce"
              />
            </div>
            <div>
              <Label htmlFor="component-type">Component Type</Label>
              <Select
                value={formData.component_type_id.toString()}
                onValueChange={(value) => setFormData({ ...formData, component_type_id: Number.parseInt(value) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {componentTypes.map((type) => (
                    <SelectItem key={type.id} value={type.id.toString()}>
                      {type.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
              <Label htmlFor="threshold">Low Stock Threshold</Label>
              <Input
                id="threshold"
                type="number"
                value={formData.low_stock_threshold}
                onChange={(e) => setFormData({ ...formData, low_stock_threshold: e.target.value })}
                placeholder="5"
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
            <Label htmlFor="recipe-notes">Recipe Notes</Label>
            <Textarea
              id="recipe-notes"
              value={formData.recipe_notes}
              onChange={(e) => setFormData({ ...formData, recipe_notes: e.target.value })}
              placeholder="Preparation instructions and notes..."
              rows={3}
            />
          </div>
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            <Button onClick={handleSave}>{editingComponent ? "Update" : "Create"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Recipe View Modal */}
      <Dialog open={!!viewingRecipe} onOpenChange={() => setViewingRecipe(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Recipe: {viewingRecipe?.name}</DialogTitle>
            <DialogDescription>Ingredients and preparation instructions</DialogDescription>
          </DialogHeader>
          {viewingRecipe && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">Serving Weight</Label>
                  <p className="text-sm text-gray-600">{viewingRecipe.serving_weight}g per serving</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Prep Time</Label>
                  <p className="text-sm text-gray-600">{viewingRecipe.prep_time_minutes} minutes</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Shelf Life</Label>
                  <p className="text-sm text-gray-600">{viewingRecipe.shelf_life_hours} hours</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Current Stock</Label>
                  <p className="text-sm text-gray-600">{viewingRecipe.current_quantity} servings</p>
                </div>
              </div>

              <div>
                <Label className="text-sm font-medium">Required Ingredients</Label>
                <div className="mt-2 space-y-2">
                  {getComponentIngredients(viewingRecipe.id).map((ingredient) => (
                    <div key={ingredient.id} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                      <span className="font-medium">{ingredient.ingredient_name}</span>
                      <span className="text-sm text-gray-600">
                        {ingredient.quantity_needed} {ingredient.unit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {viewingRecipe.recipe_notes && (
                <div>
                  <Label className="text-sm font-medium">Preparation Notes</Label>
                  <p className="text-sm text-gray-600 mt-1 p-3 bg-gray-50 rounded">{viewingRecipe.recipe_notes}</p>
                </div>
              )}
            </div>
          )}
          <div className="flex justify-end">
            <Button onClick={() => setViewingRecipe(null)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Prep Component Modal */}
      <Dialog open={!!prepModal} onOpenChange={() => setPrepModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Prep Component: {prepModal?.name}</DialogTitle>
            <DialogDescription>How many servings would you like to prepare?</DialogDescription>
          </DialogHeader>
          <PrepComponentForm
            component={prepModal}
            ingredients={prepModal ? getComponentIngredients(prepModal.id) : []}
            onSubmit={handlePrepComponent}
            onCancel={() => setPrepModal(null)}
          />
        </DialogContent>
      </Dialog>

      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  )
}

function PrepComponentForm({
  component,
  ingredients,
  onSubmit,
  onCancel,
}: {
  component: Component | null
  ingredients: ComponentIngredient[]
  onSubmit: (component: Component, quantity: number) => void
  onCancel: () => void
}) {
  const [quantity, setQuantity] = useState("1")
  const [notes, setNotes] = useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (component) {
      onSubmit(component, Number.parseFloat(quantity))
    }
  }

  if (!component) return null

  const totalIngredients = ingredients.map((ing) => ({
    ...ing,
    totalNeeded: ing.quantity_needed * Number.parseFloat(quantity || "0"),
  }))

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="prep-quantity">Number of Servings to Prep</Label>
        <Input
          id="prep-quantity"
          type="number"
          step="0.1"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="1"
          required
        />
      </div>

      <div>
        <Label className="text-sm font-medium">Ingredients Required</Label>
        <div className="mt-2 space-y-2 max-h-32 overflow-y-auto">
          {totalIngredients.map((ingredient) => (
            <div key={ingredient.id} className="flex justify-between items-center p-2 bg-gray-50 rounded text-sm">
              <span className="font-medium">{ingredient.ingredient_name}</span>
              <span className="text-gray-600">
                {ingredient.totalNeeded.toFixed(1)} {ingredient.unit}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <Label htmlFor="prep-notes">Prep Notes (Optional)</Label>
        <Textarea
          id="prep-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Any special notes for this prep batch..."
          rows={2}
        />
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="bg-purple-600 hover:bg-purple-700">
          Start Prep
        </Button>
      </div>
    </form>
  )
}
