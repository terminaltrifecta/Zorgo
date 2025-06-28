"use client"

import type React from "react"

import { useState } from "react"
import { motion } from "framer-motion"
import {
  Search,
  MoreHorizontal,
  Building2,
  Package,
  Layers,
  Menu,
  Settings,
  Trash2,
  Edit,
  Plus,
  AlertTriangle,
  Eye,
  X,
  ContainerIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { IngredientForm } from "@/components/crud/ingredient-form"
import { ComponentForm } from "@/components/crud/component-form"
import { MenuItemForm } from "@/components/crud/menu-item-form"
import Sidebar from "@/components/sidebar"

// Mock data interfaces
interface LocationIngredient {
  id: number
  ingredient: {
    id: number
    zorgo_ingredient: { name: string; category: string }
    is_processed: boolean
  }
  current_quantity: number
  low_threshold: number
  cost_per_unit: number
  supplier_id?: number
  supplier_name?: string
  notes?: string
}

interface LocationComponent {
  id: number
  component: {
    id: number
    name: string
    component_type: { type_name: string }
    serving_weight: number
    prep_time_minutes?: number
    shelf_life_hours?: number
    recipe_notes?: string
  }
  current_quantity: number
  low_threshold: number
  ingredients: ComponentIngredient[]
}

interface ComponentIngredient {
  ingredient_id: number
  ingredient_name: string
  grams_per_serving: number
}

interface MenuItem {
  id: number
  name: string
  price: number
  category?: { name: string }
  description?: string
  components: MenuItemComponent[]
}

interface MenuItemComponent {
  component_id: number
  component_name: string
  component_type: string
  servings_per_item: number
}

interface Modification {
  id: number
  name: string
  price: number
  component_id?: number
  quantity_servings_changed: number
  description?: string
}

interface Container {
  id: number
  name: string
  type: string
  capacity: number
  unit: string
  material: string
  is_active: boolean
  notes?: string
}

// Static data
const suppliers = [
  { id: 1, name: "Fresh Farm Co" },
  { id: 2, name: "Valley Produce" },
  { id: 3, name: "Prime Meats Ltd" },
  { id: 4, name: "Dairy Fresh" },
]

const mockZorgoIngredients = [
  { id: 1, name: "Chicken Breast", category: "Protein", description: "Boneless, skinless chicken breast" },
  { id: 2, name: "Ground Beef", category: "Protein", description: "Fresh ground beef, 80/20 lean" },
  { id: 3, name: "Salmon Fillet", category: "Protein", description: "Fresh Atlantic salmon fillet" },
  { id: 4, name: "Shrimp", category: "Protein", description: "Large peeled and deveined shrimp" },
  { id: 5, name: "Pork Tenderloin", category: "Protein", description: "Lean pork tenderloin" },
  { id: 6, name: "Turkey Breast", category: "Protein", description: "Sliced turkey breast" },
  { id: 7, name: "Bacon", category: "Protein", description: "Thick cut bacon strips" },
  { id: 8, name: "Tomatoes", category: "Vegetable", description: "Fresh Roma tomatoes" },
  { id: 9, name: "Onions", category: "Vegetable", description: "Yellow onions" },
  { id: 10, name: "Bell Peppers", category: "Vegetable", description: "Mixed color bell peppers" },
  { id: 11, name: "Mushrooms", category: "Vegetable", description: "Fresh button mushrooms" },
  { id: 12, name: "Spinach", category: "Vegetable", description: "Fresh baby spinach leaves" },
  { id: 13, name: "Lettuce", category: "Vegetable", description: "Romaine lettuce heads" },
  { id: 14, name: "Carrots", category: "Vegetable", description: "Fresh carrots" },
  { id: 15, name: "Broccoli", category: "Vegetable", description: "Fresh broccoli crowns" },
  { id: 16, name: "Zucchini", category: "Vegetable", description: "Fresh zucchini" },
  { id: 17, name: "Garlic", category: "Vegetable", description: "Fresh garlic bulbs" },
  { id: 18, name: "Basil", category: "Herb", description: "Fresh basil leaves" },
  { id: 19, name: "Mozzarella Cheese", category: "Dairy", description: "Whole milk mozzarella" },
  { id: 20, name: "Cheddar Cheese", category: "Dairy", description: "Sharp cheddar cheese" },
  { id: 21, name: "Parmesan Cheese", category: "Dairy", description: "Aged parmesan cheese" },
  { id: 22, name: "Cream Cheese", category: "Dairy", description: "Philadelphia cream cheese" },
  { id: 23, name: "Heavy Cream", category: "Dairy", description: "Heavy whipping cream" },
  { id: 24, name: "Butter", category: "Dairy", description: "Unsalted butter" },
  { id: 25, name: "Milk", category: "Dairy", description: "Whole milk" },
  { id: 26, name: "Eggs", category: "Dairy", description: "Large eggs" },
  { id: 27, name: "Flour", category: "Pantry", description: "All-purpose flour" },
  { id: 28, name: "Sugar", category: "Pantry", description: "Granulated white sugar" },
  { id: 29, name: "Olive Oil", category: "Pantry", description: "Extra virgin olive oil" },
  { id: 30, name: "Marinara Sauce", category: "Sauce", description: "House-made marinara sauce" },
  { id: 31, name: "Alfredo Sauce", category: "Sauce", description: "Creamy alfredo sauce" },
  { id: 32, name: "BBQ Sauce", category: "Sauce", description: "Smoky BBQ sauce" },
  { id: 33, name: "Ranch Dressing", category: "Sauce", description: "Creamy ranch dressing" },
  { id: 34, name: "Caesar Dressing", category: "Sauce", description: "Classic caesar dressing" },
  { id: 35, name: "Pasta", category: "Grain", description: "Various pasta shapes" },
  { id: 36, name: "Rice", category: "Grain", description: "Long grain white rice" },
  { id: 37, name: "Bread", category: "Grain", description: "Fresh bread loaves" },
  { id: 38, name: "Pizza Dough", category: "Grain", description: "Fresh pizza dough" },
]

// Mock data with more complete structure
const mockLocationIngredients: LocationIngredient[] = [
  {
    id: 1,
    ingredient: { id: 8, zorgo_ingredient: { name: "Tomatoes", category: "Vegetable" }, is_processed: false },
    current_quantity: 2000,
    low_threshold: 500,
    cost_per_unit: 3.5,
    supplier_id: 1,
    supplier_name: "Fresh Farm Co",
    notes: "Roma tomatoes, organic preferred",
  },
  {
    id: 2,
    ingredient: { id: 9, zorgo_ingredient: { name: "Onions", category: "Vegetable" }, is_processed: false },
    current_quantity: 300,
    low_threshold: 500,
    cost_per_unit: 2.25,
    supplier_id: 1,
    supplier_name: "Fresh Farm Co",
    notes: "Yellow onions, medium size",
  },
  {
    id: 3,
    ingredient: { id: 2, zorgo_ingredient: { name: "Ground Beef", category: "Protein" }, is_processed: false },
    current_quantity: 800,
    low_threshold: 1000,
    cost_per_unit: 8.99,
    supplier_id: 3,
    supplier_name: "Prime Meats Ltd",
    notes: "80/20 lean ground beef",
  },
  {
    id: 4,
    ingredient: { id: 30, zorgo_ingredient: { name: "Marinara Sauce", category: "Sauce" }, is_processed: true },
    current_quantity: 15,
    low_threshold: 5,
    cost_per_unit: 4.5,
    supplier_id: 2,
    supplier_name: "Valley Produce",
    notes: "House-made marinara, 120g servings",
  },
  {
    id: 5,
    ingredient: { id: 19, zorgo_ingredient: { name: "Mozzarella Cheese", category: "Dairy" }, is_processed: false },
    current_quantity: 1200,
    low_threshold: 800,
    cost_per_unit: 6.75,
    supplier_id: 4,
    supplier_name: "Dairy Fresh",
    notes: "Whole milk mozzarella, shredded",
  },
]

const mockLocationComponents: LocationComponent[] = [
  {
    id: 1,
    component: {
      id: 1,
      name: "Marinara Sauce",
      component_type: { type_name: "Sauce" },
      serving_weight: 120,
      prep_time_minutes: 45,
      shelf_life_hours: 72,
      recipe_notes: "Simmer for 30 minutes, season to taste",
    },
    current_quantity: 12.5,
    low_threshold: 5.0,
    ingredients: [
      { ingredient_id: 8, ingredient_name: "Tomatoes", grams_per_serving: 80 },
      { ingredient_id: 9, ingredient_name: "Onions", grams_per_serving: 20 },
    ],
  },
  {
    id: 2,
    component: {
      id: 2,
      name: "House Salad Mix",
      component_type: { type_name: "Vegetable" },
      serving_weight: 150,
      prep_time_minutes: 15,
      shelf_life_hours: 24,
      recipe_notes: "Wash and chop fresh daily",
    },
    current_quantity: 3.2,
    low_threshold: 8.0,
    ingredients: [
      { ingredient_id: 8, ingredient_name: "Tomatoes", grams_per_serving: 30 },
      { ingredient_id: 9, ingredient_name: "Onions", grams_per_serving: 10 },
    ],
  },
  {
    id: 3,
    component: {
      id: 3,
      name: "Pizza Dough",
      component_type: { type_name: "Grain" },
      serving_weight: 200,
      prep_time_minutes: 120,
      shelf_life_hours: 48,
      recipe_notes: "Let rise for 2 hours before use",
    },
    current_quantity: 25.0,
    low_threshold: 10.0,
    ingredients: [],
  },
  {
    id: 4,
    component: {
      id: 4,
      name: "Grilled Chicken",
      component_type: { type_name: "Protein" },
      serving_weight: 180,
      prep_time_minutes: 25,
      shelf_life_hours: 48,
      recipe_notes: "Grill to internal temp of 165°F",
    },
    current_quantity: 8.5,
    low_threshold: 12.0,
    ingredients: [{ ingredient_id: 2, ingredient_name: "Ground Beef", grams_per_serving: 180 }],
  },
]

const mockMenuItems: MenuItem[] = [
  {
    id: 1,
    name: "Margherita Pizza",
    price: 12.99,
    category: { name: "Pizza" },
    description: "Classic pizza with fresh mozzarella and basil",
    components: [
      { component_id: 3, component_name: "Pizza Dough", component_type: "Grain", servings_per_item: 1 },
      { component_id: 1, component_name: "Marinara Sauce", component_type: "Sauce", servings_per_item: 1 },
    ],
  },
  {
    id: 2,
    name: "Caesar Salad",
    price: 8.99,
    category: { name: "Salads" },
    description: "Fresh romaine with caesar dressing and croutons",
    components: [
      { component_id: 2, component_name: "House Salad Mix", component_type: "Vegetable", servings_per_item: 1 },
    ],
  },
  {
    id: 3,
    name: "Chicken Alfredo",
    price: 14.99,
    category: { name: "Pasta" },
    description: "Grilled chicken with creamy alfredo sauce",
    components: [
      { component_id: 4, component_name: "Grilled Chicken", component_type: "Protein", servings_per_item: 1 },
    ],
  },
  {
    id: 4,
    name: "Garlic Bread",
    price: 4.99,
    category: { name: "Appetizers" },
    description: "Toasted bread with garlic butter",
    components: [],
  },
  {
    id: 5,
    name: "Pepperoni Pizza",
    price: 13.99,
    category: { name: "Pizza" },
    description: "Classic pepperoni pizza with mozzarella",
    components: [
      { component_id: 3, component_name: "Pizza Dough", component_type: "Grain", servings_per_item: 1 },
      { component_id: 1, component_name: "Marinara Sauce", component_type: "Sauce", servings_per_item: 1 },
    ],
  },
]

const mockModifications: Modification[] = [
  {
    id: 1,
    name: "Extra Cheese",
    price: 2.0,
    component_id: 5,
    quantity_servings_changed: 0.5,
    description: "Add extra mozzarella cheese",
  },
  {
    id: 2,
    name: "No Onions",
    price: 0.0,
    component_id: 2,
    quantity_servings_changed: -1.0,
    description: "Remove onions from the dish",
  },
  {
    id: 3,
    name: "Extra Sauce",
    price: 1.0,
    component_id: 1,
    quantity_servings_changed: 0.3,
    description: "Add extra marinara sauce",
  },
  {
    id: 4,
    name: "Light Cheese",
    price: -0.5,
    component_id: 5,
    quantity_servings_changed: -0.3,
    description: "Reduce cheese by 30%",
  },
]

const mockContainers: Container[] = [
  {
    id: 1,
    name: "Large Prep Bowl",
    type: "Bowl",
    capacity: 5000,
    unit: "ml",
    material: "Stainless Steel",
    is_active: true,
    notes: "For large batch prep work",
  },
  {
    id: 2,
    name: "Medium Storage Container",
    type: "Container",
    capacity: 2000,
    unit: "ml",
    material: "Plastic",
    is_active: true,
    notes: "General storage container",
  },
  {
    id: 3,
    name: "Small Portion Cup",
    type: "Cup",
    capacity: 120,
    unit: "ml",
    material: "Plastic",
    is_active: true,
    notes: "For sauce portions",
  },
  {
    id: 4,
    name: "Pizza Pan",
    type: "Pan",
    capacity: 1,
    unit: "pizza",
    material: "Aluminum",
    is_active: true,
    notes: "12-inch pizza pan",
  },
  {
    id: 5,
    name: "Salad Bowl",
    type: "Bowl",
    capacity: 500,
    unit: "ml",
    material: "Ceramic",
    is_active: false,
    notes: "Currently out of service",
  },
]

// Animation variants for flow-up effect
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

// Empty State Component
function EmptyState({
  icon: Icon,
  title,
  description,
  actionText,
  onAction,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: string
  actionText: string
  onAction: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      <div className="rounded-full bg-gray-100 p-6 mb-4">
        <Icon className="h-12 w-12 text-gray-400" />
      </div>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-500 text-center mb-6 max-w-md">{description}</p>
      <Button onClick={onAction} className="bg-purple-600 hover:bg-purple-700 text-white">
        <Plus className="h-4 w-4 mr-2" />
        {actionText}
      </Button>
    </div>
  )
}

// Confirmation Modal Component
function ConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = "Delete",
  cancelText = "Cancel",
  variant = "destructive",
}: {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  variant?: "destructive" | "default"
}) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center space-x-3">
            <div className="rounded-full bg-red-100 p-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <DialogTitle>{title}</DialogTitle>
          </div>
          <DialogDescription className="pt-2">{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex space-x-2">
          <Button variant="outline" onClick={onClose}>
            {cancelText}
          </Button>
          <Button
            variant={variant}
            onClick={() => {
              onConfirm()
              onClose()
            }}
          >
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Detail Modal Components
function IngredientDetailModal({
  ingredient,
  isOpen,
  onClose,
}: {
  ingredient: LocationIngredient | null
  isOpen: boolean
  onClose: () => void
}) {
  if (!ingredient) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center space-x-2">
              <Package className="h-5 w-5" />
              <span>{ingredient.ingredient.zorgo_ingredient.name}</span>
            </DialogTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium text-gray-500">Category</Label>
              <p className="text-base">{ingredient.ingredient.zorgo_ingredient.category}</p>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-500">Type</Label>
              <Badge variant={ingredient.ingredient.is_processed ? "secondary" : "outline"}>
                {ingredient.ingredient.is_processed ? "Processed" : "Raw"}
              </Badge>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium text-gray-500">Current Quantity</Label>
              <p className="text-base">
                {ingredient.current_quantity} {ingredient.ingredient.is_processed ? "servings" : "grams"}
              </p>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-500">Low Threshold</Label>
              <p className="text-base">
                {ingredient.low_threshold} {ingredient.ingredient.is_processed ? "servings" : "grams"}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium text-gray-500">Cost per Unit</Label>
              <p className="text-base">
                ${ingredient.cost_per_unit.toFixed(2)} per {ingredient.ingredient.is_processed ? "serving" : "kg"}
              </p>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-500">Supplier</Label>
              <p className="text-base">{ingredient.supplier_name || "No supplier assigned"}</p>
            </div>
          </div>
          {ingredient.notes && (
            <div>
              <Label className="text-sm font-medium text-gray-500">Notes</Label>
              <p className="text-base">{ingredient.notes}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function ComponentDetailModal({
  component,
  isOpen,
  onClose,
}: {
  component: LocationComponent | null
  isOpen: boolean
  onClose: () => void
}) {
  if (!component) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center space-x-2">
              <Layers className="h-5 w-5" />
              <span>{component.component.name}</span>
            </DialogTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium text-gray-500">Type</Label>
              <Badge variant="outline">{component.component.component_type.type_name}</Badge>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-500">Serving Weight</Label>
              <p className="text-base">{component.component.serving_weight}g per serving</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium text-gray-500">Current Quantity</Label>
              <p className="text-base">{component.current_quantity} servings</p>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-500">Low Threshold</Label>
              <p className="text-base">{component.low_threshold} servings</p>
            </div>
          </div>
          {component.component.prep_time_minutes && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm font-medium text-gray-500">Prep Time</Label>
                <p className="text-base">{component.component.prep_time_minutes} minutes</p>
              </div>
              {component.component.shelf_life_hours && (
                <div>
                  <Label className="text-sm font-medium text-gray-500">Shelf Life</Label>
                  <p className="text-base">{component.component.shelf_life_hours} hours</p>
                </div>
              )}
            </div>
          )}
          {component.ingredients.length > 0 && (
            <div>
              <Label className="text-sm font-medium text-gray-500">Recipe Ingredients</Label>
              <div className="space-y-2 mt-2">
                {component.ingredients.map((ing, index) => (
                  <div key={index} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                    <span>{ing.ingredient_name}</span>
                    <span className="text-sm text-gray-600">{ing.grams_per_serving}g per serving</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {component.component.recipe_notes && (
            <div>
              <Label className="text-sm font-medium text-gray-500">Recipe Notes</Label>
              <p className="text-base">{component.component.recipe_notes}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function MenuItemDetailModal({
  menuItem,
  isOpen,
  onClose,
}: {
  menuItem: MenuItem | null
  isOpen: boolean
  onClose: () => void
}) {
  if (!menuItem) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center space-x-2">
              <Menu className="h-5 w-5" />
              <span>{menuItem.name}</span>
            </DialogTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium text-gray-500">Category</Label>
              <Badge variant="outline">{menuItem.category?.name || "Uncategorized"}</Badge>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-500">Price</Label>
              <p className="text-base font-medium">${menuItem.price.toFixed(2)}</p>
            </div>
          </div>
          {menuItem.description && (
            <div>
              <Label className="text-sm font-medium text-gray-500">Description</Label>
              <p className="text-base">{menuItem.description}</p>
            </div>
          )}
          {menuItem.components.length > 0 && (
            <div>
              <Label className="text-sm font-medium text-gray-500">Components</Label>
              <div className="space-y-2 mt-2">
                {menuItem.components.map((comp, index) => (
                  <div key={index} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                    <div>
                      <span className="font-medium">{comp.component_name}</span>
                      <Badge variant="outline" className="ml-2 text-xs">
                        {comp.component_type}
                      </Badge>
                    </div>
                    <span className="text-sm text-gray-600">{comp.servings_per_item} serving(s)</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function ModificationDetailModal({
  modification,
  isOpen,
  onClose,
}: {
  modification: Modification | null
  isOpen: boolean
  onClose: () => void
}) {
  if (!modification) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center space-x-2">
              <Settings className="h-5 w-5" />
              <span>{modification.name}</span>
            </DialogTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium text-gray-500">Price Change</Label>
              <p className="text-base font-medium">
                {modification.price > 0
                  ? `+$${modification.price.toFixed(2)}`
                  : modification.price < 0
                    ? `-$${Math.abs(modification.price).toFixed(2)}`
                    : "Free"}
              </p>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-500">Quantity Change</Label>
              <p className="text-base">
                {modification.quantity_servings_changed > 0 ? "+" : ""}
                {modification.quantity_servings_changed} servings
              </p>
            </div>
          </div>
          {modification.component_id && (
            <div>
              <Label className="text-sm font-medium text-gray-500">Affected Component</Label>
              <p className="text-base">Component #{modification.component_id}</p>
            </div>
          )}
          {modification.description && (
            <div>
              <Label className="text-sm font-medium text-gray-500">Description</Label>
              <p className="text-base">{modification.description}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function ContainerDetailModal({
  container,
  isOpen,
  onClose,
}: {
  container: Container | null
  isOpen: boolean
  onClose: () => void
}) {
  if (!container) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center space-x-2">
              <ContainerIcon className="h-5 w-5" />
              <span>{container.name}</span>
            </DialogTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium text-gray-500">Type</Label>
              <Badge variant="outline">{container.type}</Badge>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-500">Material</Label>
              <p className="text-base">{container.material}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium text-gray-500">Capacity</Label>
              <p className="text-base">
                {container.capacity} {container.unit}
              </p>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-500">Status</Label>
              <Badge variant={container.is_active ? "outline" : "destructive"}>
                {container.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
          </div>
          {container.notes && (
            <div>
              <Label className="text-sm font-medium text-gray-500">Notes</Label>
              <p className="text-base">{container.notes}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default function MenuManagement() {
  const [searchTerm, setSearchTerm] = useState("")
  const [viewMode, setViewMode] = useState<"ingredients" | "components" | "items" | "modifications" | "containers">(
    "ingredients",
  )

  // Filter states
  const [ingredientTypeFilter, setIngredientTypeFilter] = useState<"all" | "raw" | "processed">("all")
  const [ingredientCategoryFilter, setIngredientCategoryFilter] = useState<string>("all")
  const [componentTypeFilter, setComponentTypeFilter] = useState<string>("all")
  const [itemCategoryFilter, setItemCategoryFilter] = useState<string>("all")
  const [containerStatusFilter, setContainerStatusFilter] = useState<"all" | "active" | "inactive">("all")

  const [locationIngredients, setLocationIngredients] = useState<LocationIngredient[]>(mockLocationIngredients)
  const [locationComponents, setLocationComponents] = useState<LocationComponent[]>(mockLocationComponents)
  const [menuItems, setMenuItems] = useState<MenuItem[]>(mockMenuItems)
  const [modifications, setModifications] = useState<Modification[]>(mockModifications)
  const [containers, setContainers] = useState<Container[]>(mockContainers)

  const [ingredientFormModal, setIngredientFormModal] = useState<{ mode: "create" | "edit"; data?: any } | null>(null)
  const [componentFormModal, setComponentFormModal] = useState<{ mode: "create" | "edit"; data?: any } | null>(null)
  const [menuItemFormModal, setMenuItemFormModal] = useState<{ mode: "create" | "edit"; data?: any } | null>(null)
  const [modificationFormModal, setModificationFormModal] = useState<{ mode: "create" | "edit"; data?: any } | null>(
    null,
  )
  const [containerFormModal, setContainerFormModal] = useState<{ mode: "create" | "edit"; data?: any } | null>(null)

  // Detail modal states
  const [ingredientDetail, setIngredientDetail] = useState<LocationIngredient | null>(null)
  const [componentDetail, setComponentDetail] = useState<LocationComponent | null>(null)
  const [menuItemDetail, setMenuItemDetail] = useState<MenuItem | null>(null)
  const [modificationDetail, setModificationDetail] = useState<Modification | null>(null)
  const [containerDetail, setContainerDetail] = useState<Container | null>(null)

  // Confirmation modal states
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean
    type: "ingredient" | "component" | "item" | "modification" | "container"
    id: number
    name: string
  } | null>(null)

  const handleDeleteIngredient = (ingredientId: number, name: string) => {
    setDeleteConfirmation({
      isOpen: true,
      type: "ingredient",
      id: ingredientId,
      name: name,
    })
  }

  const handleDeleteComponent = (componentId: number, name: string) => {
    setDeleteConfirmation({
      isOpen: true,
      type: "component",
      id: componentId,
      name: name,
    })
  }

  const handleDeleteMenuItem = (itemId: number, name: string) => {
    setDeleteConfirmation({
      isOpen: true,
      type: "item",
      id: itemId,
      name: name,
    })
  }

  const handleDeleteModification = (modificationId: number, name: string) => {
    setDeleteConfirmation({
      isOpen: true,
      type: "modification",
      id: modificationId,
      name: name,
    })
  }

  const handleDeleteContainer = (containerId: number, name: string) => {
    setDeleteConfirmation({
      isOpen: true,
      type: "container",
      id: containerId,
      name: name,
    })
  }

  const confirmDelete = () => {
    if (!deleteConfirmation) return

    const { type, id } = deleteConfirmation

    switch (type) {
      case "ingredient":
        setLocationIngredients(locationIngredients.filter((item) => item.id !== id))
        break
      case "component":
        setLocationComponents(locationComponents.filter((item) => item.id !== id))
        break
      case "item":
        setMenuItems(menuItems.filter((item) => item.id !== id))
        break
      case "modification":
        setModifications(modifications.filter((item) => item.id !== id))
        break
      case "container":
        setContainers(containers.filter((item) => item.id !== id))
        break
    }

    setDeleteConfirmation(null)
  }

  // Convert ingredient data for form
  const convertIngredientForForm = (ingredient: LocationIngredient) => {
    return {
      zorgo_ingredient_id: ingredient.ingredient.id,
      zorgo_ingredient_name: ingredient.ingredient.zorgo_ingredient.name,
      is_processed: ingredient.ingredient.is_processed,
      current_quantity: ingredient.current_quantity,
      low_threshold: ingredient.low_threshold,
      cost_per_unit: ingredient.cost_per_unit,
      supplier_id: ingredient.supplier_id,
      notes: ingredient.notes,
    }
  }

  // Convert component data for form
  const convertComponentForForm = (component: LocationComponent) => {
    const componentTypeMap: { [key: string]: number } = {
      Sauce: 1,
      Protein: 2,
      Vegetable: 3,
      Grain: 4,
      Dairy: 5,
      Garnish: 6,
      Side: 7,
    }

    return {
      name: component.component.name,
      component_type_id: componentTypeMap[component.component.component_type.type_name] || 1,
      component_type_name: component.component.component_type.type_name,
      serving_weight: component.component.serving_weight,
      prep_time_minutes: component.component.prep_time_minutes,
      shelf_life_hours: component.component.shelf_life_hours,
      recipe_notes: component.component.recipe_notes,
      ingredients: component.ingredients,
    }
  }

  // Convert menu item data for form
  const convertMenuItemForForm = (menuItem: MenuItem) => {
    const categoryMap: { [key: string]: number } = {
      Pizza: 1,
      Pasta: 2,
      Salads: 3,
      Appetizers: 4,
      Entrees: 5,
      Desserts: 6,
      Beverages: 7,
      Sides: 8,
    }

    return {
      name: menuItem.name,
      category_id: categoryMap[menuItem.category?.name || "Pizza"] || 1,
      category_name: menuItem.category?.name || "Uncategorized",
      price: menuItem.price,
      description: menuItem.description,
      components: menuItem.components,
    }
  }

  // Handle edit functions that close detail modals first
  const handleEditIngredient = (ingredient: LocationIngredient) => {
    setIngredientDetail(null)
    setIngredientFormModal({ mode: "edit", data: convertIngredientForForm(ingredient) })
  }

  const handleEditComponent = (component: LocationComponent) => {
    setComponentDetail(null)
    setComponentFormModal({ mode: "edit", data: convertComponentForForm(component) })
  }

  const handleEditMenuItem = (menuItem: MenuItem) => {
    setMenuItemDetail(null)
    setMenuItemFormModal({ mode: "edit", data: convertMenuItemForForm(menuItem) })
  }

  const handleEditModification = (modification: Modification) => {
    setModificationDetail(null)
    setModificationFormModal({ mode: "edit", data: modification })
  }

  const handleEditContainer = (container: Container) => {
    setContainerDetail(null)
    setContainerFormModal({ mode: "edit", data: container })
  }

  // Get available ingredients (filter out already added ones)
  const getAvailableZorgoIngredients = () => {
    const addedIngredientIds = locationIngredients.map((li) => li.ingredient.id)
    return mockZorgoIngredients.filter((ingredient) => !addedIngredientIds.includes(ingredient.id))
  }

  // Get unique categories and types for filters
  const ingredientCategories = Array.from(
    new Set(locationIngredients.map((item) => item.ingredient.zorgo_ingredient.category)),
  )
  const componentTypes = Array.from(new Set(locationComponents.map((item) => item.component.component_type.type_name)))
  const itemCategories = Array.from(new Set(menuItems.map((item) => item.category?.name).filter(Boolean)))

  // Filter data
  const filteredIngredients = locationIngredients.filter((item) => {
    const matchesSearch = item.ingredient.zorgo_ingredient.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType =
      ingredientTypeFilter === "all"
        ? true
        : ingredientTypeFilter === "raw"
          ? !item.ingredient.is_processed
          : ingredientTypeFilter === "processed"
            ? item.ingredient.is_processed
            : true
    const matchesCategory =
      ingredientCategoryFilter === "all" || item.ingredient.zorgo_ingredient.category === ingredientCategoryFilter
    return matchesSearch && matchesType && matchesCategory
  })

  const filteredComponents = locationComponents.filter((item) => {
    const matchesSearch = item.component.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = componentTypeFilter === "all" || item.component.component_type.type_name === componentTypeFilter
    return matchesSearch && matchesType
  })

  const filteredMenuItems = menuItems.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategory = itemCategoryFilter === "all" || item.category?.name === itemCategoryFilter
    return matchesSearch && matchesCategory
  })

  const filteredModifications = modifications.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  })

  const filteredContainers = containers.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus =
      containerStatusFilter === "all"
        ? true
        : containerStatusFilter === "active"
          ? item.is_active
          : containerStatusFilter === "inactive"
            ? !item.is_active
            : true
    return matchesSearch && matchesStatus
  })

  const formatWeight = (grams: number) => {
    if (grams >= 1000) {
      return `${(grams / 1000).toFixed(1)}kg`
    }
    return `${grams.toFixed(0)}g`
  }

  return (
    <Sidebar>
      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="min-h-screen bg-gray-50"
      >
        <div className="max-w-7xl mx-auto px-6 py-8">
          {/* Page Header */}
          <motion.div variants={itemVariants} className="mb-8">
            <div className="flex items-center justify-between">
              <div className="flex-1 max-w-md">
                <h1 className="text-3xl font-bold text-gray-900">Menu Management</h1>
                <p className="text-gray-600 mt-1">
                  Manage your ingredients, components, menu items, modifications, and containers.
                </p>
              </div>
              <div className="flex space-x-4">
                <Select defaultValue="1">
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">
                      <div className="flex items-center space-x-2">
                        <Building2 className="h-4 w-4" />
                        <span>17 Mile Road</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="2">
                      <div className="flex items-center space-x-2">
                        <Building2 className="h-4 w-4" />
                        <span>Downtown Location</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </motion.div>

          {/* Management Actions */}
          <motion.div variants={itemVariants} className="mb-8">
            <div className="flex items-center space-x-4">
              <Button
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2"
                onClick={() => setIngredientFormModal({ mode: "create" })}
                disabled={getAvailableZorgoIngredients().length === 0}
              >
                <Package className="h-4 w-4 mr-2" />
                Add Ingredient
                {getAvailableZorgoIngredients().length === 0 && (
                  <span className="ml-2 text-xs opacity-75">(All added)</span>
                )}
              </Button>
              <Button
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2"
                onClick={() => setComponentFormModal({ mode: "create" })}
              >
                <Layers className="h-4 w-4 mr-2" />
                Create Component
              </Button>
              <Button
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2"
                onClick={() => setMenuItemFormModal({ mode: "create" })}
              >
                <Menu className="h-4 w-4 mr-2" />
                Create Menu Item
              </Button>
              <Button
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2"
                onClick={() => setModificationFormModal({ mode: "create" })}
              >
                <Settings className="h-4 w-4 mr-2" />
                Create Modification
              </Button>
              <Button
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2"
                onClick={() => setContainerFormModal({ mode: "create" })}
              >
                <ContainerIcon className="h-4 w-4 mr-2" />
                Add Container
              </Button>
            </div>
          </motion.div>

          {/* Search and Filter */}
          <motion.div variants={itemVariants} className="mb-8">
            <div className="flex items-center space-x-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search ingredients, components, items, modifications, and containers"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 focus:border-purple-300 focus:ring-purple-200"
                />
              </div>

              {/* Ingredient Filters */}
              {viewMode === "ingredients" && (
                <>
                  <Select
                    value={ingredientTypeFilter}
                    onValueChange={(value: "all" | "raw" | "processed") => setIngredientTypeFilter(value)}
                  >
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="raw">Raw Only</SelectItem>
                      <SelectItem value="processed">Processed Only</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={ingredientCategoryFilter} onValueChange={setIngredientCategoryFilter}>
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      {ingredientCategories.map((category) => (
                        <SelectItem key={category} value={category}>
                          {category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              )}

              {/* Component Filters */}
              {viewMode === "components" && (
                <Select value={componentTypeFilter} onValueChange={setComponentTypeFilter}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    {componentTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {/* Item Filters */}
              {viewMode === "items" && (
                <Select value={itemCategoryFilter} onValueChange={setItemCategoryFilter}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {itemCategories.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {/* Container Filters */}
              {viewMode === "containers" && (
                <Select
                  value={containerStatusFilter}
                  onValueChange={(value: "all" | "active" | "inactive") => setContainerStatusFilter(value)}
                >
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active Only</SelectItem>
                    <SelectItem value="inactive">Inactive Only</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
          </motion.div>

          {/* Tabbed Interface */}
          <motion.div variants={itemVariants}>
            <Tabs
              value={viewMode}
              onValueChange={(value: "ingredients" | "components" | "items" | "modifications" | "containers") =>
                setViewMode(value)
              }
              className="mb-8"
            >
              <TabsList className="grid w-full grid-cols-5">
                <TabsTrigger value="ingredients" className="flex items-center space-x-2">
                  <Package className="h-4 w-4" />
                  <span>Ingredients ({filteredIngredients.length})</span>
                </TabsTrigger>
                <TabsTrigger value="components" className="flex items-center space-x-2">
                  <Layers className="h-4 w-4" />
                  <span>Components ({filteredComponents.length})</span>
                </TabsTrigger>
                <TabsTrigger value="items" className="flex items-center space-x-2">
                  <Menu className="h-4 w-4" />
                  <span>Items ({filteredMenuItems.length})</span>
                </TabsTrigger>
                <TabsTrigger value="modifications" className="flex items-center space-x-2">
                  <Settings className="h-4 w-4" />
                  <span>Modifications ({filteredModifications.length})</span>
                </TabsTrigger>
                <TabsTrigger value="containers" className="flex items-center space-x-2">
                  <ContainerIcon className="h-4 w-4" />
                  <span>Containers ({filteredContainers.length})</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="ingredients">
                <Card>
                  {filteredIngredients.length === 0 ? (
                    <EmptyState
                      icon={Package}
                      title="No ingredients found"
                      description="Start building your menu by adding ingredients from our catalog. You can add both raw ingredients and processed items."
                      actionText="Add First Ingredient"
                      onAction={() => setIngredientFormModal({ mode: "create" })}
                    />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-1/3">Ingredient</TableHead>
                          <TableHead className="w-1/6">Type</TableHead>
                          <TableHead className="w-1/6">Category</TableHead>
                          <TableHead className="w-1/6">Unit</TableHead>
                          <TableHead className="w-1/6">Status</TableHead>
                          <TableHead className="w-12"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredIngredients.map((item) => (
                          <TableRow
                            key={item.id}
                            className="hover:bg-purple-50 transition-colors cursor-pointer"
                            onClick={() => setIngredientDetail(item)}
                          >
                            <TableCell className="font-medium">
                              <span className="text-base">{item.ingredient.zorgo_ingredient.name}</span>
                            </TableCell>
                            <TableCell>
                              <Badge variant={item.ingredient.is_processed ? "secondary" : "outline"} className="w-fit">
                                <span>{item.ingredient.is_processed ? "Processed" : "Raw"}</span>
                              </Badge>
                            </TableCell>
                            <TableCell className="text-gray-600">{item.ingredient.zorgo_ingredient.category}</TableCell>
                            <TableCell className="text-gray-600">
                              {item.ingredient.is_processed ? "servings" : "kg"}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="border-gray-300 text-gray-600">
                                Active
                              </Badge>
                            </TableCell>
                            <TableCell onClick={(e) => e.stopPropagation()}>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" className="h-8 w-8 p-0">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => setIngredientDetail(item)}>
                                    <Eye className="mr-2 h-4 w-4" />
                                    View Details
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleEditIngredient(item)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Ingredient
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteIngredient(item.id, item.ingredient.zorgo_ingredient.name)}
                                    className="text-red-600"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </Card>
              </TabsContent>

              <TabsContent value="components">
                <Card>
                  {filteredComponents.length === 0 ? (
                    <EmptyState
                      icon={Layers}
                      title="No components found"
                      description="Create components by combining your ingredients. Components are prepared items that can be used in multiple menu items."
                      actionText="Create First Component"
                      onAction={() => setComponentFormModal({ mode: "create" })}
                    />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-1/3">Component</TableHead>
                          <TableHead className="w-1/6">Type</TableHead>
                          <TableHead className="w-1/6">Serving Weight</TableHead>
                          <TableHead className="w-1/6">Prep Time</TableHead>
                          <TableHead className="w-1/6">Status</TableHead>
                          <TableHead className="w-12"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredComponents.map((item) => (
                          <TableRow
                            key={item.id}
                            className="hover:bg-purple-50 transition-colors cursor-pointer"
                            onClick={() => setComponentDetail(item)}
                          >
                            <TableCell className="font-medium">
                              <span className="text-base">{item.component.name}</span>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{item.component.component_type.type_name}</Badge>
                            </TableCell>
                            <TableCell className="text-gray-600">
                              {formatWeight(item.component.serving_weight)} per serving
                            </TableCell>
                            <TableCell className="text-gray-600">
                              {item.component.prep_time_minutes ? `${item.component.prep_time_minutes} min` : "N/A"}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="border-gray-300 text-gray-600">
                                Active
                              </Badge>
                            </TableCell>
                            <TableCell onClick={(e) => e.stopPropagation()}>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" className="h-8 w-8 p-0">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => setComponentDetail(item)}>
                                    <Eye className="mr-2 h-4 w-4" />
                                    View Details
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleEditComponent(item)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Component
                                  </DropdownMenuItem>
                                  <DropdownMenuItem>
                                    <Layers className="mr-2 h-4 w-4" />
                                    View Recipe
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteComponent(item.id, item.component.name)}
                                    className="text-red-600"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </Card>
              </TabsContent>

              <TabsContent value="items">
                <Card>
                  {filteredMenuItems.length === 0 ? (
                    <EmptyState
                      icon={Menu}
                      title="No menu items found"
                      description="Build your menu by creating items using your components. Menu items are what customers will see and order."
                      actionText="Create First Menu Item"
                      onAction={() => setMenuItemFormModal({ mode: "create" })}
                    />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-1/3">Menu Item</TableHead>
                          <TableHead className="w-1/6">Category</TableHead>
                          <TableHead className="w-1/6">Price</TableHead>
                          <TableHead className="w-1/6">Status</TableHead>
                          <TableHead className="w-1/6">Components</TableHead>
                          <TableHead className="w-12"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredMenuItems.map((item) => (
                          <TableRow
                            key={item.id}
                            className="hover:bg-purple-50 transition-colors cursor-pointer"
                            onClick={() => setMenuItemDetail(item)}
                          >
                            <TableCell className="font-medium text-base">{item.name}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{item.category?.name || "Uncategorized"}</Badge>
                            </TableCell>
                            <TableCell className="text-base font-medium">${item.price.toFixed(2)}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="border-gray-300 text-gray-600">
                                Active
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <span className="text-sm text-gray-600">{item.components.length} components</span>
                            </TableCell>
                            <TableCell onClick={(e) => e.stopPropagation()}>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" className="h-8 w-8 p-0">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => setMenuItemDetail(item)}>
                                    <Eye className="mr-2 h-4 w-4" />
                                    View Details
                                  </DropdownMenuItem>
                                  <DropdownMenuItem>
                                    <Layers className="mr-2 h-4 w-4" />
                                    View Components
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleEditMenuItem(item)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Item
                                  </DropdownMenuItem>
                                  <DropdownMenuItem>
                                    <Settings className="mr-2 h-4 w-4" />
                                    Manage Modifications
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteMenuItem(item.id, item.name)}
                                    className="text-red-600"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </Card>
              </TabsContent>

              <TabsContent value="modifications">
                <Card>
                  {filteredModifications.length === 0 ? (
                    <EmptyState
                      icon={Settings}
                      title="No modifications found"
                      description="Create modifications to allow customers to customize their orders. Add extras, remove ingredients, or offer substitutions."
                      actionText="Create First Modification"
                      onAction={() => setModificationFormModal({ mode: "create" })}
                    />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-1/3">Modification</TableHead>
                          <TableHead className="w-1/6">Price Change</TableHead>
                          <TableHead className="w-1/6">Component</TableHead>
                          <TableHead className="w-1/6">Quantity Change</TableHead>
                          <TableHead className="w-1/6">Status</TableHead>
                          <TableHead className="w-12"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredModifications.map((item) => (
                          <TableRow
                            key={item.id}
                            className="hover:bg-purple-50 transition-colors cursor-pointer"
                            onClick={() => setModificationDetail(item)}
                          >
                            <TableCell className="font-medium text-base">{item.name}</TableCell>
                            <TableCell className="text-base font-medium">
                              {item.price > 0
                                ? `+$${item.price.toFixed(2)}`
                                : item.price < 0
                                  ? `-$${Math.abs(item.price).toFixed(2)}`
                                  : "Free"}
                            </TableCell>
                            <TableCell>
                              <span className="text-sm text-gray-600">Component #{item.component_id}</span>
                            </TableCell>
                            <TableCell>
                              <span
                                className={`text-sm ${item.quantity_servings_changed > 0 ? "text-gray-900" : "text-red-600"}`}
                              >
                                {item.quantity_servings_changed > 0 ? "+" : ""}
                                {item.quantity_servings_changed} servings
                              </span>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="border-gray-300 text-gray-600">
                                Active
                              </Badge>
                            </TableCell>
                            <TableCell onClick={(e) => e.stopPropagation()}>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" className="h-8 w-8 p-0">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => setModificationDetail(item)}>
                                    <Eye className="mr-2 h-4 w-4" />
                                    View Details
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleEditModification(item)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Modification
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteModification(item.id, item.name)}
                                    className="text-red-600"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </Card>
              </TabsContent>

              <TabsContent value="containers">
                <Card>
                  {filteredContainers.length === 0 ? (
                    <EmptyState
                      icon={ContainerIcon}
                      title="No containers found"
                      description="Add containers to help with portion control and prep organization. Track different types of containers used in your kitchen."
                      actionText="Add First Container"
                      onAction={() => setContainerFormModal({ mode: "create" })}
                    />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-1/4">Container Name</TableHead>
                          <TableHead className="w-1/6">Type</TableHead>
                          <TableHead className="w-1/6">Capacity</TableHead>
                          <TableHead className="w-1/6">Material</TableHead>
                          <TableHead className="w-1/6">Status</TableHead>
                          <TableHead className="w-12"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredContainers.map((item) => (
                          <TableRow
                            key={item.id}
                            className="hover:bg-purple-50 transition-colors cursor-pointer"
                            onClick={() => setContainerDetail(item)}
                          >
                            <TableCell className="font-medium text-base">{item.name}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{item.type}</Badge>
                            </TableCell>
                            <TableCell className="text-gray-600">
                              {item.capacity} {item.unit}
                            </TableCell>
                            <TableCell className="text-gray-600">{item.material}</TableCell>
                            <TableCell>
                              <Badge variant={item.is_active ? "outline" : "destructive"}>
                                {item.is_active ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            <TableCell onClick={(e) => e.stopPropagation()}>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" className="h-8 w-8 p-0">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => setContainerDetail(item)}>
                                    <Eye className="mr-2 h-4 w-4" />
                                    View Details
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleEditContainer(item)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Container
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteContainer(item.id, item.name)}
                                    className="text-red-600"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </Card>
              </TabsContent>
            </Tabs>
          </motion.div>
        </div>

        {/* Detail Modals */}
        <IngredientDetailModal
          ingredient={ingredientDetail}
          isOpen={!!ingredientDetail}
          onClose={() => setIngredientDetail(null)}
        />
        <ComponentDetailModal
          component={componentDetail}
          isOpen={!!componentDetail}
          onClose={() => setComponentDetail(null)}
        />
        <MenuItemDetailModal
          menuItem={menuItemDetail}
          isOpen={!!menuItemDetail}
          onClose={() => setMenuItemDetail(null)}
        />
        <ModificationDetailModal
          modification={modificationDetail}
          isOpen={!!modificationDetail}
          onClose={() => setModificationDetail(null)}
        />
        <ContainerDetailModal
          container={containerDetail}
          isOpen={!!containerDetail}
          onClose={() => setContainerDetail(null)}
        />

        {/* Confirmation Modal */}
        <ConfirmationModal
          isOpen={deleteConfirmation?.isOpen || false}
          onClose={() => setDeleteConfirmation(null)}
          onConfirm={confirmDelete}
          title={`Delete ${deleteConfirmation?.type || ""}`}
          description={`Are you sure you want to delete "${deleteConfirmation?.name}"? This action cannot be undone.`}
          confirmText="Delete"
          cancelText="Cancel"
          variant="destructive"
        />

        {/* CRUD Form Modals */}
        <Dialog open={!!ingredientFormModal} onOpenChange={() => setIngredientFormModal(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {ingredientFormModal?.mode === "create" ? "Add New Ingredient" : "Edit Ingredient"}
              </DialogTitle>
              <DialogDescription>
                {ingredientFormModal?.mode === "create"
                  ? "Select an ingredient from our catalog and configure it for your restaurant"
                  : "Update ingredient information and settings"}
              </DialogDescription>
            </DialogHeader>
            {ingredientFormModal && (
              <IngredientForm
                mode={ingredientFormModal.mode}
                initialData={ingredientFormModal.data}
                availableZorgoIngredients={
                  ingredientFormModal.mode === "create" ? getAvailableZorgoIngredients() : mockZorgoIngredients
                }
                suppliers={suppliers}
                onSubmit={(data) => {
                  if (ingredientFormModal.mode === "create") {
                    const newIngredient: LocationIngredient = {
                      id: Math.max(...locationIngredients.map((i) => i.id)) + 1,
                      ingredient: {
                        id: data.zorgo_ingredient_id,
                        zorgo_ingredient: {
                          name: data.zorgo_ingredient_name,
                          category:
                            mockZorgoIngredients.find((i) => i.id === data.zorgo_ingredient_id)?.category || "Unknown",
                        },
                        is_processed: data.is_processed,
                      },
                      current_quantity: data.current_quantity,
                      low_threshold: data.low_threshold,
                      cost_per_unit: data.cost_per_unit,
                      supplier_id: data.supplier_id,
                      supplier_name: data.supplier_id
                        ? suppliers.find((s) => s.id === data.supplier_id)?.name
                        : undefined,
                      notes: data.notes,
                    }
                    setLocationIngredients([...locationIngredients, newIngredient])
                  } else {
                    // Handle edit mode
                    setLocationIngredients(
                      locationIngredients.map((ing) =>
                        ing.ingredient.id === data.zorgo_ingredient_id
                          ? {
                              ...ing,
                              current_quantity: data.current_quantity,
                              low_threshold: data.low_threshold,
                              cost_per_unit: data.cost_per_unit,
                              supplier_id: data.supplier_id,
                              supplier_name: data.supplier_id
                                ? suppliers.find((s) => s.id === data.supplier_id)?.name
                                : undefined,
                              notes: data.notes,
                            }
                          : ing,
                      ),
                    )
                  }
                  setIngredientFormModal(null)
                }}
                onCancel={() => setIngredientFormModal(null)}
              />
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={!!componentFormModal} onOpenChange={() => setComponentFormModal(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {componentFormModal?.mode === "create" ? "Create New Component" : "Edit Component"}
              </DialogTitle>
              <DialogDescription>
                {componentFormModal?.mode === "create"
                  ? "Build a new component using your available ingredients"
                  : "Update component recipe and information"}
              </DialogDescription>
            </DialogHeader>
            {componentFormModal && (
              <ComponentForm
                mode={componentFormModal.mode}
                initialData={componentFormModal.data}
                availableIngredients={locationIngredients.map((li) => ({
                  id: li.ingredient.id,
                  name: li.ingredient.zorgo_ingredient.name,
                  is_processed: li.ingredient.is_processed,
                }))}
                onSubmit={(data) => {
                  if (componentFormModal.mode === "create") {
                    const newComponent: LocationComponent = {
                      id: Math.max(...locationComponents.map((c) => c.id)) + 1,
                      component: {
                        id: Math.max(...locationComponents.map((c) => c.component.id)) + 1,
                        name: data.name,
                        component_type: { type_name: data.component_type_name },
                        serving_weight: data.serving_weight,
                        prep_time_minutes: data.prep_time_minutes,
                        shelf_life_hours: data.shelf_life_hours,
                        recipe_notes: data.recipe_notes,
                      },
                      current_quantity: 0,
                      low_threshold: 5,
                      ingredients: data.ingredients,
                    }
                    setLocationComponents([...locationComponents, newComponent])
                  } else {
                    // Handle edit mode
                    setLocationComponents(
                      locationComponents.map((comp) =>
                        comp.component.name === data.name
                          ? {
                              ...comp,
                              component: {
                                ...comp.component,
                                name: data.name,
                                component_type: { type_name: data.component_type_name },
                                serving_weight: data.serving_weight,
                                prep_time_minutes: data.prep_time_minutes,
                                shelf_life_hours: data.shelf_life_hours,
                                recipe_notes: data.recipe_notes,
                              },
                              ingredients: data.ingredients,
                            }
                          : comp,
                      ),
                    )
                  }
                  setComponentFormModal(null)
                }}
                onCancel={() => setComponentFormModal(null)}
              />
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={!!menuItemFormModal} onOpenChange={() => setMenuItemFormModal(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {menuItemFormModal?.mode === "create" ? "Create New Menu Item" : "Edit Menu Item"}
              </DialogTitle>
              <DialogDescription>
                {menuItemFormModal?.mode === "create"
                  ? "Build a new menu item using your available components"
                  : "Update menu item details and components"}
              </DialogDescription>
            </DialogHeader>
            {menuItemFormModal && (
              <MenuItemForm
                mode={menuItemFormModal.mode}
                initialData={menuItemFormModal.data}
                availableComponents={locationComponents.map((lc) => ({
                  id: lc.component.id,
                  name: lc.component.name,
                  component_type: lc.component.component_type.type_name,
                  serving_weight: lc.component.serving_weight,
                }))}
                onSubmit={(data) => {
                  if (menuItemFormModal.mode === "create") {
                    const newMenuItem: MenuItem = {
                      id: Math.max(...menuItems.map((m) => m.id)) + 1,
                      name: data.name,
                      price: data.price,
                      category: { name: data.category_name },
                      description: data.description,
                      components: data.components,
                    }
                    setMenuItems([...menuItems, newMenuItem])
                  } else {
                    // Handle edit mode
                    setMenuItems(
                      menuItems.map((item) =>
                        item.name === data.name
                          ? {
                              ...item,
                              name: data.name,
                              price: data.price,
                              category: { name: data.category_name },
                              description: data.description,
                              components: data.components,
                            }
                          : item,
                      ),
                    )
                  }
                  setMenuItemFormModal(null)
                }}
                onCancel={() => setMenuItemFormModal(null)}
              />
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={!!modificationFormModal} onOpenChange={() => setModificationFormModal(null)}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>
                {modificationFormModal?.mode === "create" ? "Create New Modification" : "Edit Modification"}
              </DialogTitle>
              <DialogDescription>
                {modificationFormModal?.mode === "create"
                  ? "Create a new modification for menu items"
                  : "Update modification details"}
              </DialogDescription>
            </DialogHeader>
            {modificationFormModal && (
              <ModificationForm
                mode={modificationFormModal.mode}
                initialData={modificationFormModal.data}
                availableComponents={locationComponents.map((lc) => ({
                  id: lc.component.id,
                  name: lc.component.name,
                }))}
                onSubmit={(data) => {
                  if (modificationFormModal.mode === "create") {
                    const newModification: Modification = {
                      id: Math.max(...modifications.map((m) => m.id)) + 1,
                      name: data.name,
                      price: data.price,
                      component_id: data.component_id,
                      quantity_servings_changed: data.quantity_servings_changed,
                      description: data.description,
                    }
                    setModifications([...modifications, newModification])
                  } else {
                    // Handle edit mode
                    setModifications(
                      modifications.map((mod) =>
                        mod.id === data.id
                          ? {
                              ...mod,
                              name: data.name,
                              price: data.price,
                              component_id: data.component_id,
                              quantity_servings_changed: data.quantity_servings_changed,
                              description: data.description,
                            }
                          : mod,
                      ),
                    )
                  }
                  setModificationFormModal(null)
                }}
                onCancel={() => setModificationFormModal(null)}
              />
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={!!containerFormModal} onOpenChange={() => setContainerFormModal(null)}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>{containerFormModal?.mode === "create" ? "Add New Container" : "Edit Container"}</DialogTitle>
              <DialogDescription>
                {containerFormModal?.mode === "create"
                  ? "Add a new container for portion control and organization"
                  : "Update container information"}
              </DialogDescription>
            </DialogHeader>
            {containerFormModal && (
              <ContainerForm
                mode={containerFormModal.mode}
                initialData={containerFormModal.data}
                onSubmit={(data) => {
                  if (containerFormModal.mode === "create") {
                    const newContainer: Container = {
                      id: Math.max(...containers.map((c) => c.id)) + 1,
                      name: data.name,
                      type: data.type,
                      capacity: data.capacity,
                      unit: data.unit,
                      material: data.material,
                      is_active: data.is_active,
                      notes: data.notes,
                    }
                    setContainers([...containers, newContainer])
                  } else {
                    // Handle edit mode
                    setContainers(
                      containers.map((container) =>
                        container.id === data.id
                          ? {
                              ...container,
                              name: data.name,
                              type: data.type,
                              capacity: data.capacity,
                              unit: data.unit,
                              material: data.material,
                              is_active: data.is_active,
                              notes: data.notes,
                            }
                          : container,
                      ),
                    )
                  }
                  setContainerFormModal(null)
                }}
                onCancel={() => setContainerFormModal(null)}
              />
            )}
          </DialogContent>
        </Dialog>
      </motion.div>
    </Sidebar>
  )
}

// Modification Form Component
function ModificationForm({
  mode,
  initialData,
  availableComponents,
  onSubmit,
  onCancel,
}: {
  mode: "create" | "edit"
  initialData?: any
  availableComponents: { id: number; name: string }[]
  onSubmit: (data: any) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initialData?.name || "")
  const [price, setPrice] = useState(initialData?.price?.toString() || "0")
  const [componentId, setComponentId] = useState(initialData?.component_id?.toString() || "0")
  const [quantityChange, setQuantityChange] = useState(initialData?.quantity_servings_changed?.toString() || "0")
  const [description, setDescription] = useState(initialData?.description || "")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      id: initialData?.id,
      name,
      price: Number.parseFloat(price),
      component_id: Number.parseInt(componentId),
      quantity_servings_changed: Number.parseFloat(quantityChange),
      description,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="mod-name">Modification Name</Label>
        <Input
          id="mod-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Extra Cheese, No Onions"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="mod-price">Price Change</Label>
          <Input
            id="mod-price"
            type="number"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="0.00"
          />
          <p className="text-xs text-gray-500 mt-1">Use negative values for discounts</p>
        </div>
        <div>
          <Label htmlFor="quantity-change">Quantity Change (servings)</Label>
          <Input
            id="quantity-change"
            type="number"
            step="0.1"
            value={quantityChange}
            onChange={(e) => setQuantityChange(e.target.value)}
            placeholder="0.0"
          />
          <p className="text-xs text-gray-500 mt-1">Use negative values to reduce quantity</p>
        </div>
      </div>

      <div>
        <Label htmlFor="component">Affected Component (Optional)</Label>
        <Select value={componentId} onValueChange={setComponentId}>
          <SelectTrigger>
            <SelectValue placeholder="Select component" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0">No specific component</SelectItem>
            {availableComponents.map((component) => (
              <SelectItem key={component.id} value={component.id.toString()}>
                {component.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label htmlFor="description">Description (Optional)</Label>
        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Additional details about this modification..."
          rows={2}
        />
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white">
          {mode === "create" ? "Create Modification" : "Update Modification"}
        </Button>
      </div>
    </form>
  )
}

// Container Form Component
function ContainerForm({
  mode,
  initialData,
  onSubmit,
  onCancel,
}: {
  mode: "create" | "edit"
  initialData?: any
  onSubmit: (data: any) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initialData?.name || "")
  const [type, setType] = useState(initialData?.type || "")
  const [capacity, setCapacity] = useState(initialData?.capacity?.toString() || "")
  const [unit, setUnit] = useState(initialData?.unit || "ml")
  const [material, setMaterial] = useState(initialData?.material || "")
  const [isActive, setIsActive] = useState(initialData?.is_active ?? true)
  const [notes, setNotes] = useState(initialData?.notes || "")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      id: initialData?.id,
      name,
      type,
      capacity: Number.parseFloat(capacity),
      unit,
      material,
      is_active: isActive,
      notes,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="container-name">Container Name</Label>
        <Input
          id="container-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Large Prep Bowl"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="container-type">Type</Label>
          <Select value={type} onValueChange={setType} required>
            <SelectTrigger>
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Bowl">Bowl</SelectItem>
              <SelectItem value="Container">Container</SelectItem>
              <SelectItem value="Cup">Cup</SelectItem>
              <SelectItem value="Pan">Pan</SelectItem>
              <SelectItem value="Tray">Tray</SelectItem>
              <SelectItem value="Bottle">Bottle</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="material">Material</Label>
          <Select value={material} onValueChange={setMaterial} required>
            <SelectTrigger>
              <SelectValue placeholder="Select material" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Stainless Steel">Stainless Steel</SelectItem>
              <SelectItem value="Plastic">Plastic</SelectItem>
              <SelectItem value="Glass">Glass</SelectItem>
              <SelectItem value="Ceramic">Ceramic</SelectItem>
              <SelectItem value="Aluminum">Aluminum</SelectItem>
              <SelectItem value="Silicone">Silicone</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="capacity">Capacity</Label>
          <Input
            id="capacity"
            type="number"
            step="0.1"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            placeholder="Enter capacity"
            required
          />
        </div>
        <div>
          <Label htmlFor="unit">Unit</Label>
          <Select value={unit} onValueChange={setUnit}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ml">Milliliters (ml)</SelectItem>
              <SelectItem value="l">Liters (l)</SelectItem>
              <SelectItem value="oz">Ounces (oz)</SelectItem>
              <SelectItem value="cups">Cups</SelectItem>
              <SelectItem value="servings">Servings</SelectItem>
              <SelectItem value="pieces">Pieces</SelectItem>
              <SelectItem value="pizza">Pizza</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label className="flex items-center space-x-2">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded"
          />
          <span>Active Container</span>
        </Label>
        <p className="text-xs text-gray-500 mt-1">Inactive containers won't be available for selection</p>
      </div>

      <div>
        <Label htmlFor="container-notes">Notes (Optional)</Label>
        <Textarea
          id="container-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Additional notes about this container..."
          rows={2}
        />
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white">
          {mode === "create" ? "Add Container" : "Update Container"}
        </Button>
      </div>
    </form>
  )
}
