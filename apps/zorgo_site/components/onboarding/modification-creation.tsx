"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Settings, Plus, ArrowLeft, Edit, Trash2, Check } from "lucide-react"
import { TutorialOverlay } from "@/components/tutorial/tutorial-overlay"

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

interface Modification {
  id: string
  name: string
  description?: string
  price_adjustment: number
  applicable_menu_items: string[]
  operation: {
    type: "add" | "remove" | "replace" | "reduce"
    component_id: string
    component_name: string
    quantity: number
    replace_with_component_id?: string
    replace_with_component_name?: string
  } | null
}

interface ModificationCreationProps {
  components: Component[]
  menuItems: MenuItem[]
  onComplete: (modifications: Modification[]) => void
  onBack: () => void
}

const modificationTypes = [
  { name: "Extra Cheese", description: "Add extra cheese component", price: 2.0, operation: "add" },
  { name: "Extra Bacon", description: "Add extra bacon component", price: 3.0, operation: "add" },
  { name: "No Onions", description: "Remove onion components", price: 0.0, operation: "remove" },
  { name: "Light Sauce", description: "Reduce sauce by half", price: 0.0, operation: "reduce" },
  { name: "Gluten Free Bun", description: "Replace with gluten-free alternative", price: 1.5, operation: "replace" },
  { name: "Extra Spicy", description: "Add spicy sauce component", price: 0.5, operation: "add" },
]

const tutorialSteps = [
  {
    id: "welcome",
    title: "Create Menu Modifications",
    description: "This is the final step! Here you'll create modifications that customers can add to their orders.",
    position: "center" as const,
  },
  {
    id: "common-mods",
    title: "Quick-Add Common Modifications",
    description:
      "Use these pre-made modifications for common requests. Each does one specific thing - add, remove, replace, or reduce components.",
    target: "[data-tutorial='common-modifications']",
    position: "right" as const,
  },
  {
    id: "custom-mod",
    title: "Create Custom Modifications",
    description:
      "Need something specific? Click here to create your own custom modifications with different operations.",
    target: "[data-tutorial='create-custom-btn']",
    position: "left" as const,
  },
  {
    id: "your-mods",
    title: "Your Modifications",
    description: "All your created modifications appear here. Each modification can only do one operation at a time.",
    target: "[data-tutorial='your-modifications']",
    position: "top" as const,
  },
  {
    id: "complete",
    title: "Complete Your Setup!",
    description:
      "Once you're happy with your modifications, click 'Complete Setup' to finish the entire onboarding process.",
    target: "[data-tutorial='complete-btn']",
    position: "top" as const,
  },
]

export function ModificationCreation({ components, menuItems, onComplete, onBack }: ModificationCreationProps) {
  const [modifications, setModifications] = useState<Modification[]>([])
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingModification, setEditingModification] = useState<Modification | null>(null)
  const [showTutorial, setShowTutorial] = useState(true)

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price_adjustment: "",
    applicable_menu_items: [] as string[],
    operation: {
      type: "add" as "add" | "remove" | "replace" | "reduce",
      component_id: "",
      component_name: "",
      quantity: 1,
      replace_with_component_id: "",
      replace_with_component_name: "",
    },
  })

  const handleCreateModification = () => {
    setFormData({
      name: "",
      description: "",
      price_adjustment: "",
      applicable_menu_items: [],
      operation: {
        type: "add",
        component_id: "",
        component_name: "",
        quantity: 1,
        replace_with_component_id: "",
        replace_with_component_name: "",
      },
    })
    setEditingModification(null)
    setShowCreateModal(true)
  }

  const handleEditModification = (modification: Modification) => {
    setFormData({
      name: modification.name,
      description: modification.description || "",
      price_adjustment: modification.price_adjustment.toString(),
      applicable_menu_items: modification.applicable_menu_items,
      operation: modification.operation ? modification.operation as {
        type: "add" | "remove" | "replace" | "reduce"
        component_id: string
        component_name: string
        quantity: number
        replace_with_component_id: string
        replace_with_component_name: string
      } : {
        type: "add",
        component_id: "",
        component_name: "",
        quantity: 1,
        replace_with_component_id: "",
        replace_with_component_name: "",
      },
    })
    setEditingModification(modification)
    setShowCreateModal(true)
  }

  const handleDeleteModification = (modificationId: string) => {
    setModifications(modifications.filter((mod) => mod.id !== modificationId))
  }

  const handleSaveModification = () => {
    if (!formData.name || !formData.price_adjustment) return

    const newModification: Modification = {
      id: editingModification?.id || Date.now().toString(),
      name: formData.name,
      description: formData.description,
      price_adjustment: Number.parseFloat(formData.price_adjustment),
      applicable_menu_items: formData.applicable_menu_items,
      operation: formData.operation.component_id ? formData.operation : null,
    }

    if (editingModification) {
      setModifications(modifications.map((mod) => (mod.id === editingModification.id ? newModification : mod)))
    } else {
      setModifications([...modifications, newModification])
    }

    setShowCreateModal(false)
    setEditingModification(null)
  }

  const handleQuickAdd = (modType: (typeof modificationTypes)[0]) => {
    const newModification: Modification = {
      id: Date.now().toString(),
      name: modType.name,
      description: modType.description,
      price_adjustment: modType.price,
      applicable_menu_items: menuItems.map((item) => item.id),
      operation: {
        type: modType.operation as "add" | "remove" | "replace" | "reduce",
        component_id: "sample-component",
        component_name: "Sample Component",
        quantity: modType.operation === "reduce" ? 0.5 : 1,
      },
    }
    setModifications([...modifications, newModification])
  }

  const handleComplete = () => {
    onComplete(modifications)
  }

  const getOperationDescription = (operation: Modification["operation"]) => {
    if (!operation) return ""

    switch (operation.type) {
      case "add":
        return `Add ${operation.quantity}x ${operation.component_name}`
      case "remove":
        return `Remove ${operation.component_name}`
      case "replace":
        return `Replace ${operation.component_name} with ${operation.replace_with_component_name}`
      case "reduce":
        return `Reduce ${operation.component_name} to ${operation.quantity}x`
      default:
        return ""
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <TutorialOverlay
        steps={tutorialSteps}
        isActive={showTutorial}
        onComplete={() => setShowTutorial(false)}
        onSkip={() => setShowTutorial(false)}
      />

      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Create Menu Modifications</h1>
              <p className="text-gray-600 mt-2">
                Set up modifications for your menu items. Each modification can add, remove, replace, or reduce
                components.
              </p>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-500">Step 5 of 5</div>
              <div className="text-lg font-semibold text-purple-600">{modifications.length} modifications</div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div className="bg-purple-600 h-2 rounded-full w-full"></div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Quick Add Modifications */}
          <div data-tutorial="common-modifications">
            <Card>
              <CardHeader>
                <CardTitle>Common Modifications</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {modificationTypes.map((modType, index) => (
                    <div key={index} className="p-3 bg-gray-50 rounded hover:bg-gray-100 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="font-medium">{modType.name}</div>
                          <div className="text-sm text-gray-600">{modType.description}</div>
                          <div className="flex items-center space-x-2 mt-1">
                            <span className="text-xs px-2 py-1 bg-purple-100 text-purple-700 rounded-full capitalize">
                              {modType.operation}
                            </span>
                            <span className="text-sm font-medium text-purple-600">
                              {modType.price > 0
                                ? `+$${modType.price.toFixed(2)}`
                                : modType.price < 0
                                  ? `-$${Math.abs(modType.price).toFixed(2)}`
                                  : "Free"}
                            </span>
                          </div>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => handleQuickAdd(modType)} className="ml-2">
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Created Modifications */}
          <div className="lg:col-span-2" data-tutorial="your-modifications">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Your Modifications ({modifications.length})</CardTitle>
                  <Button
                    className="bg-purple-600 hover:bg-purple-700 text-white"
                    onClick={handleCreateModification}
                    data-tutorial="create-custom-btn"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Create Custom Modification
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {modifications.map((modification) => (
                    <div key={modification.id} className="p-4 border rounded-lg">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <h4 className="font-medium">{modification.name}</h4>
                            <span className="text-lg font-bold text-purple-600">
                              {modification.price_adjustment > 0
                                ? `+$${modification.price_adjustment.toFixed(2)}`
                                : modification.price_adjustment < 0
                                  ? `-$${Math.abs(modification.price_adjustment).toFixed(2)}`
                                  : "Free"}
                            </span>
                          </div>
                          {modification.description && (
                            <p className="text-sm text-gray-600 mb-2">{modification.description}</p>
                          )}
                          <div className="text-sm text-gray-600 mb-1">
                            Applies to: {modification.applicable_menu_items.length} menu items
                          </div>
                          {modification.operation && (
                            <div className="flex items-center space-x-2">
                              <span className="text-xs px-2 py-1 bg-purple-100 text-purple-700 rounded-full capitalize">
                                {modification.operation.type}
                              </span>
                              <span className="text-sm text-gray-600">
                                {getOperationDescription(modification.operation)}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="flex space-x-2">
                          <Button variant="ghost" size="sm" onClick={() => handleEditModification(modification)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteModification(modification.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {modifications.length === 0 && (
                    <div className="text-center text-gray-500 py-12">
                      <Settings className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                      <p className="text-lg font-medium">No modifications created yet</p>
                      <p className="text-sm">Add common modifications or create custom ones</p>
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
            Back to Menu Items
          </Button>
          <Button
            className="bg-purple-600 hover:bg-purple-700 text-white"
            onClick={handleComplete}
            data-tutorial="complete-btn"
          >
            Complete Setup
            <Check className="h-4 w-4 ml-2" />
          </Button>
        </div>

        {/* Create/Edit Modification Modal */}
        <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>{editingModification ? "Edit Modification" : "Create Custom Modification"}</DialogTitle>
              <DialogDescription>
                Define a custom modification that performs one operation on menu item components.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="mod-name">Modification Name</Label>
                  <Input
                    id="mod-name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Extra Cheese"
                  />
                </div>
                <div>
                  <Label htmlFor="mod-price">Price Adjustment ($)</Label>
                  <Input
                    id="mod-price"
                    type="number"
                    step="0.01"
                    value={formData.price_adjustment}
                    onChange={(e) => setFormData({ ...formData, price_adjustment: e.target.value })}
                    placeholder="2.00"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="mod-description">Description (Optional)</Label>
                <Input
                  id="mod-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Brief description of the modification"
                />
              </div>

              <div>
                <Label>Operation Type</Label>
                <Select
                  value={formData.operation.type}
                  onValueChange={(value: "add" | "remove" | "replace" | "reduce") =>
                    setFormData({
                      ...formData,
                      operation: { ...formData.operation, type: value },
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="add">Add Component</SelectItem>
                    <SelectItem value="remove">Remove Component</SelectItem>
                    <SelectItem value="replace">Replace Component</SelectItem>
                    <SelectItem value="reduce">Reduce Component</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Component</Label>
                <div className="flex items-center space-x-2">
                  <Select
                    value={formData.operation.component_id}
                    onValueChange={(value) => {
                      const component = components.find((comp) => comp.id === value)
                      setFormData({
                        ...formData,
                        operation: {
                          ...formData.operation,
                          component_id: value,
                          component_name: component?.name || "",
                        },
                      })
                    }}
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Select component" />
                    </SelectTrigger>
                    <SelectContent>
                      {components.map((component) => (
                        <SelectItem key={component.id} value={component.id}>
                          {component.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {(formData.operation.type === "add" || formData.operation.type === "reduce") && (
                    <Input
                      type="number"
                      step="0.1"
                      value={formData.operation.quantity}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          operation: {
                            ...formData.operation,
                            quantity: Number.parseFloat(e.target.value) || 1,
                          },
                        })
                      }
                      placeholder="qty"
                      className="w-20"
                      min="0.1"
                    />
                  )}
                </div>
              </div>

              {formData.operation.type === "replace" && (
                <div>
                  <Label>Replace With</Label>
                  <Select
                    value={formData.operation.replace_with_component_id}
                    onValueChange={(value) => {
                      const component = components.find((comp) => comp.id === value)
                      setFormData({
                        ...formData,
                        operation: {
                          ...formData.operation,
                          replace_with_component_id: value,
                          replace_with_component_name: component?.name || "",
                        },
                      })
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select replacement component" />
                    </SelectTrigger>
                    <SelectContent>
                      {components.map((component) => (
                        <SelectItem key={component.id} value={component.id}>
                          {component.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                <Label>Applicable Menu Items</Label>
                <div className="grid grid-cols-2 gap-2 mt-2 max-h-32 overflow-y-auto">
                  {menuItems.map((item) => (
                    <label key={item.id} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={formData.applicable_menu_items.includes(item.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({
                              ...formData,
                              applicable_menu_items: [...formData.applicable_menu_items, item.id],
                            })
                          } else {
                            setFormData({
                              ...formData,
                              applicable_menu_items: formData.applicable_menu_items.filter((id) => id !== item.id),
                            })
                          }
                        }}
                        className="rounded"
                      />
                      <span className="text-sm">{item.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </Button>
                <Button
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                  onClick={handleSaveModification}
                  disabled={!formData.name || !formData.price_adjustment}
                >
                  {editingModification ? "Update Modification" : "Create Modification"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
