"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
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
import { Checkbox } from "@/components/ui/checkbox"

// Import real hooks
import { useMenuManagement, useLocationInventory } from "@/hooks/use-inventory"
import { formatWeight, formatPrice } from "@/utils/inventory-utils"
import { useInventoryManagementStore } from "@/stores/inventory-management-store"

// Updated interfaces to match real data
interface LocationIngredient {
  id: number
  ingredientId: number
  name: string
  currentQuantity: number
  lowThreshold: number
  formattedQuantity: string
  stockLevel: any
  statusColor: string
  isProcessed: boolean
}

interface LocationComponent {
  id: number
  componentId: number
  name: string
  type: string
  currentQuantity: number
  lowThreshold: number
  formattedQuantity: string
  stockLevel: any
  statusColor: string
  servingWeight: number
  pricePerServing: number
  formattedPrice: string
}

interface MenuItem {
  id: number
  name: string
  category: string
  categoryId?: number
  variants: Array<{
    id: number
    name: string
    price: number
    formattedPrice: string
    status: number
  }>
  variantCount: number
  averagePrice: number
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

// Simple EmptyState component with actionText and onAction support
function EmptyState({ 
  icon: Icon, 
  title, 
  description,
  actionText,
  onAction
}: { 
  icon: any; 
  title: string; 
  description: string;
  actionText?: string;
  onAction?: () => void;
}) {
  return (
    <div className="text-center py-16">
      <Icon className="h-16 w-16 text-gray-400 mx-auto mb-4" />
      <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600 mb-6">{description}</p>
      {actionText && onAction && (
        <Button onClick={onAction} className="bg-purple-600 hover:bg-purple-700 text-white">
          {actionText}
        </Button>
      )}
    </div>
  )
}

// Simple ConfirmationModal component
function ConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "default"
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "default" | "destructive";
}) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {cancelText}
          </Button>
          <Button 
            variant={variant === "destructive" ? "destructive" : "default"}
            onClick={onConfirm}
          >
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Renamed main component
function MenuManagementComponent() {
  // Real hooks for data management
  const {
    menuItemsList,
    categoriesList,
    componentsList,
    loading,
    error,
    createBaseItem,
    updateBaseItem,
    deleteBaseItem,
    createItem,
    updateItem,
    deleteItem,
    createCategory,
    updateCategory,
    deleteCategory,
  } = useMenuManagement()

  const {
    ingredientsList,
    componentsList: inventoryComponents,
    loading: inventoryLoading,
    error: inventoryError,
  } = useLocationInventory(1) // Using location ID 1 for now

  // Get zorgo ingredients from store
  const { zorgoIngredients } = useInventoryManagementStore()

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

  // UI State
  const [searchTerm, setSearchTerm] = useState("")
  const [ingredientTypeFilter, setIngredientTypeFilter] = useState<"all" | "raw" | "processed">("all")
  const [ingredientCategoryFilter, setIngredientCategoryFilter] = useState("all")
  const [componentTypeFilter, setComponentTypeFilter] = useState("all")
  const [itemCategoryFilter, setItemCategoryFilter] = useState("all")
  const [containerStatusFilter, setContainerStatusFilter] = useState<"all" | "active" | "inactive">("all")
  const [viewMode, setViewMode] = useState<"ingredients" | "components" | "items" | "modifications" | "containers">("ingredients")

  // Use real data directly from hooks
  const locationIngredients = ingredientsList
  const locationComponents = inventoryComponents
  const menuItems = menuItemsList || []
  const modifications = locationIngredients.map((ingredient, index) => ({
    id: ingredient.id + 1000, // Offset to avoid ID conflicts
    name: `${ingredient.name} Modification`,
    price: 0,
    component_id: ingredient.ingredientId,
    quantity_servings_changed: 0,
    description: `Modification for ${ingredient.name}`,
  }))
  const containers = locationComponents.map((component, index) => ({
    id: component.id + 2000, // Offset to avoid ID conflicts
    name: `${component.name} Container`,
    type: component.type,
    capacity: 100,
    unit: "servings",
    material: "Plastic",
    is_active: true,
    notes: `Container for ${component.name}`,
  }))

  // Modal and form states
  const [createIngredientModal, setCreateIngredientModal] = useState(false)
  const [createComponentModal, setCreateComponentModal] = useState(false)
  const [createMenuItemModal, setCreateMenuItemModal] = useState(false)
  const [createModificationModal, setCreateModificationModal] = useState(false)
  const [createContainerModal, setCreateContainerModal] = useState(false)
  
  const [editIngredientModal, setEditIngredientModal] = useState<any>(null)
  const [editComponentModal, setEditComponentModal] = useState<any>(null)
  const [editMenuItemModal, setEditMenuItemModal] = useState<any>(null)
  const [editModificationModal, setEditModificationModal] = useState<any>(null)
  const [editContainerModal, setEditContainerModal] = useState<any>(null)
  
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean
    type: string
    id: number
    name: string
  }>({
    isOpen: false,
    type: "",
    id: 0,
    name: "",
  })

  // Deletion handlers
  const handleDeleteIngredient = (ingredientId: number, name: string) => {
    setDeleteModal({
      isOpen: true,
      type: "ingredient",
      id: ingredientId,
      name,
    })
  }

  const handleDeleteComponent = (componentId: number, name: string) => {
    setDeleteModal({
      isOpen: true,
      type: "component",
      id: componentId,
      name,
    })
  }

  const handleDeleteMenuItem = (itemId: number, name: string) => {
    setDeleteModal({
      isOpen: true,
      type: "item",
      id: itemId,
      name,
    })
  }

  const handleDeleteModification = (modificationId: number, name: string) => {
    setDeleteModal({
      isOpen: true,
      type: "modification",
      id: modificationId,
      name,
    })
  }

  const handleDeleteContainer = (containerId: number, name: string) => {
    setDeleteModal({
      isOpen: true,
      type: "container",
      id: containerId,
      name,
    })
  }

  const confirmDelete = async () => {
    try {
      switch (deleteModal.type) {
        case "ingredient":
          // await deleteIngredient(deleteModal.id)
          console.log(`Deleting ingredient ${deleteModal.id}`)
          break
        case "component":
          // await deleteComponent(deleteModal.id)
          console.log(`Deleting component ${deleteModal.id}`)
          break
        case "item":
          await deleteItem(deleteModal.id)
          break
        case "modification":
          // await deleteModification(deleteModal.id)
          console.log(`Deleting modification ${deleteModal.id}`)
          break
        case "container":
          // await deleteContainer(deleteModal.id)
          console.log(`Deleting container ${deleteModal.id}`)
          break
      }
    } catch (error) {
      console.error(`Error deleting ${deleteModal.type}:`, error)
    }

    setDeleteModal({
      isOpen: false,
      type: "",
      id: 0,
      name: "",
    })
  }

  // Form data conversion functions
  const convertIngredientForForm = (ingredient: LocationIngredient) => {
    return {
      name: ingredient.name,
      zorgo_ingredient_id: ingredient.ingredientId,
      is_processed: ingredient.isProcessed,
      low_threshold: ingredient.lowThreshold,
      current_quantity: ingredient.currentQuantity,
    }
  }

  const convertComponentForForm = (component: LocationComponent) => {
    return {
      name: component.name,
      type: component.type,
      serving_weight_grams: component.servingWeight,
      low_threshold: component.lowThreshold,
      current_quantity: component.currentQuantity,
      ingredients: [], // This would need to be populated from relationships
    }
  }

  const convertMenuItemForForm = (menuItem: MenuItem) => {
    return {
      name: menuItem.name,
      category_id: menuItem.categoryId,
      variants: menuItem.variants.map(variant => ({
        name: variant.name,
        price: variant.price,
        status: variant.status,
      })),
    }
  }

  // Edit handlers
  const handleEditIngredient = (ingredient: LocationIngredient) => {
    setEditIngredientModal(convertIngredientForForm(ingredient))
  }

  const handleEditComponent = (component: LocationComponent) => {
    setEditComponentModal(convertComponentForForm(component))
  }

  const handleEditMenuItem = (menuItem: MenuItem) => {
    setEditMenuItemModal(convertMenuItemForForm(menuItem))
  }

  const handleEditModification = (modification: Modification) => {
    setEditModificationModal(modification)
  }

  const handleEditContainer = (container: Container) => {
    setEditContainerModal(container)
  }

  const getAvailableZorgoIngredients = () => {
    const addedIngredientIds = locationIngredients.map((li) => li.ingredientId)
    return Object.values(zorgoIngredients).filter((ingredient) => !addedIngredientIds.includes(ingredient.id))
  }

  // Get unique categories and types for filters
  const getUniqueIngredientCategories = () => {
    const categories = Array.from(new Set(locationIngredients.map((li) => "General"))) // Simplified for now
    return categories.filter(Boolean)
  }

  const getUniqueComponentTypes = () => {
    const types = Array.from(new Set(locationComponents.map((lc) => lc.type)))
    return types.filter(Boolean)
  }

  const getUniqueItemCategories = () => {
    const categories = Array.from(new Set(menuItems.map((mi) => mi.category)))
    return categories.filter(Boolean)
  }

  // Filter data
  const filteredIngredients = locationIngredients.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType =
      ingredientTypeFilter === "all" ? true : ingredientTypeFilter === "processed" ? item.isProcessed : !item.isProcessed
    const matchesCategory = ingredientCategoryFilter === "all" ? true : true // Simplified for now

    return matchesSearch && matchesType && matchesCategory
  })

  const filteredComponents = locationComponents.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = componentTypeFilter === "all" ? true : item.type === componentTypeFilter

    return matchesSearch && matchesType
  })

  const filteredMenuItems = menuItems.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategory = itemCategoryFilter === "all" ? true : item.category === itemCategoryFilter

    return matchesSearch && matchesCategory
  })

  const filteredModifications = modifications.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  })

  const filteredContainers = containers.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus =
      containerStatusFilter === "all" ? true : containerStatusFilter === "active" ? item.is_active : !item.is_active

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
                onClick={() => setCreateIngredientModal(true)}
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
                onClick={() => setCreateComponentModal(true)}
              >
                <Layers className="h-4 w-4 mr-2" />
                Create Component
              </Button>
              <Button
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2"
                onClick={() => setCreateMenuItemModal(true)}
              >
                <Menu className="h-4 w-4 mr-2" />
                Create Menu Item
              </Button>
              <Button
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2"
                onClick={() => setCreateModificationModal(true)}
              >
                <Settings className="h-4 w-4 mr-2" />
                Create Modification
              </Button>
              <Button
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2"
                onClick={() => setCreateContainerModal(true)}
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
                      {getUniqueIngredientCategories().map((category) => (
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
                    {getUniqueComponentTypes().map((type) => (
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
                    {getUniqueItemCategories().map((category) => (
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
              onValueChange={(value) => setViewMode(value as typeof viewMode)}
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
                      onAction={() => setCreateIngredientModal(true)}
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
                            onClick={() => setEditIngredientModal(item)}
                          >
                            <TableCell className="font-medium">
                              <span className="text-base">{item.name}</span>
                            </TableCell>
                            <TableCell>
                              <Badge variant={item.isProcessed ? "secondary" : "outline"} className="w-fit">
                                <span>{item.isProcessed ? "Processed" : "Raw"}</span>
                              </Badge>
                            </TableCell>
                            <TableCell className="text-gray-600">{item.name}</TableCell>
                            <TableCell className="text-gray-600">
                              {item.isProcessed ? "servings" : "kg"}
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
                                  <DropdownMenuItem onClick={() => setEditIngredientModal(item)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Ingredient
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteIngredient(item.id, item.name)}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    <span className="text-red-600">Delete</span>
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
                      onAction={() => setCreateComponentModal(true)}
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
                            onClick={() => setEditComponentModal(item)}
                          >
                            <TableCell className="font-medium">
                              <span className="text-base">{item.name}</span>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{item.type}</Badge>
                            </TableCell>
                            <TableCell className="text-gray-600">
                              {formatWeight(item.servingWeight)} per serving
                            </TableCell>
                            <TableCell className="text-gray-600">
                              {/* {item.stockLevel.prep_time_minutes ? `${item.stockLevel.prep_time_minutes} min` : "N/A"} */}
                              N/A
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
                                  <DropdownMenuItem onClick={() => setEditComponentModal(item)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Component
                                  </DropdownMenuItem>
                                  <DropdownMenuItem>
                                    <Layers className="mr-2 h-4 w-4" />
                                    View Recipe
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteComponent(item.id, item.name)}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    <span className="text-red-600">Delete</span>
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
                      onAction={() => setCreateMenuItemModal(true)}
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
                            onClick={() => setEditMenuItemModal(item)}
                          >
                            <TableCell className="font-medium text-base">{item.name}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{item.category}</Badge>
                            </TableCell>
                            <TableCell className="text-base font-medium">${item.averagePrice.toFixed(2)}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="border-gray-300 text-gray-600">
                                Active
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <span className="text-sm text-gray-600">{item.variants.length} components</span>
                            </TableCell>
                            <TableCell onClick={(e) => e.stopPropagation()}>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" className="h-8 w-8 p-0">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => setEditMenuItemModal(item)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Item
                                  </DropdownMenuItem>
                                  <DropdownMenuItem>
                                    <Layers className="mr-2 h-4 w-4" />
                                    View Components
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteMenuItem(item.id, item.name)}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    <span className="text-red-600">Delete</span>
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
                      onAction={() => setCreateModificationModal(true)}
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
                            onClick={() => setEditModificationModal(item)}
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
                                  <DropdownMenuItem onClick={() => setEditModificationModal(item)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Modification
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteModification(item.id, item.name)}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    <span className="text-red-600">Delete</span>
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
                      onAction={() => setCreateContainerModal(true)}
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
                            onClick={() => setEditContainerModal(item)}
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
                                  <DropdownMenuItem onClick={() => setEditContainerModal(item)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    Edit Container
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteContainer(item.id, item.name)}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    <span className="text-red-600">Delete</span>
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

        {/* Detail Modals - Commented out until components are implemented */}
        {/*
        <IngredientDetailModal
          ingredient={ingredientDetailModal}
          isOpen={!!ingredientDetailModal}
          onClose={() => setIngredientDetailModal(null)}
        />
        <ComponentDetailModal
          component={componentDetailModal}
          isOpen={!!componentDetailModal}
          onClose={() => setComponentDetailModal(null)}
        />
        <MenuItemDetailModal
          menuItem={menuItemDetailModal}
          isOpen={!!menuItemDetailModal}
          onClose={() => setMenuItemDetailModal(null)}
        />
        <ModificationDetailModal
          modification={modificationDetailModal}
          isOpen={!!modificationDetailModal}
          onClose={() => setModificationDetailModal(null)}
        />
        <ContainerDetailModal
          container={containerDetailModal}
          isOpen={!!containerDetailModal}
          onClose={() => setContainerDetailModal(null)}
        />
        */}

        {/* Confirmation Modal */}
        <ConfirmationModal
          isOpen={deleteModal.isOpen}
          onClose={() => setDeleteModal({ isOpen: false, type: "", id: 0, name: "" })}
          onConfirm={confirmDelete}
          title={`Delete ${deleteModal.type}`}
          description={`Are you sure you want to delete "${deleteModal.name}"? This action cannot be undone.`}
          confirmText="Delete"
          cancelText="Cancel"
          variant="destructive"
        />

        {/* CRUD Form Modals */}
        <Dialog open={createIngredientModal} onOpenChange={() => setCreateIngredientModal(false)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {createIngredientModal ? "Add New Ingredient" : "Edit Ingredient"}
              </DialogTitle>
              <DialogDescription>
                {createIngredientModal
                  ? "Select an ingredient from our catalog and configure it for your restaurant"
                  : "Update ingredient information and settings"}
              </DialogDescription>
            </DialogHeader>
            {createIngredientModal && (
              <IngredientForm
                mode="create"
                initialData={undefined}
                availableZorgoIngredients={getAvailableZorgoIngredients() as any}
                suppliers={[]}
                onSubmit={(data) => {
                  // Handle create mode
                  console.log("Creating new ingredient:", data)
                  setCreateIngredientModal(false)
                }}
                onCancel={() => setCreateIngredientModal(false)}
              />
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={createComponentModal} onOpenChange={() => setCreateComponentModal(false)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {createComponentModal ? "Create New Component" : "Edit Component"}
              </DialogTitle>
              <DialogDescription>
                {createComponentModal
                  ? "Build a new component using your available ingredients"
                  : "Update component recipe and information"}
              </DialogDescription>
            </DialogHeader>
            {createComponentModal && (
              <ComponentForm
                mode="create"
                initialData={undefined}
                availableIngredients={locationIngredients.map((li) => ({
                  id: li.ingredientId,
                  name: li.name,
                  is_processed: li.isProcessed,
                }))}
                onSubmit={(data) => {
                  // Handle create mode
                  console.log("Creating new component:", data)
                  setCreateComponentModal(false)
                }}
                onCancel={() => setCreateComponentModal(false)}
              />
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={createMenuItemModal} onOpenChange={() => setCreateMenuItemModal(false)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {createMenuItemModal ? "Create New Menu Item" : "Edit Menu Item"}
              </DialogTitle>
              <DialogDescription>
                {createMenuItemModal
                  ? "Build a new menu item using your available components"
                  : "Update menu item details and components"}
              </DialogDescription>
            </DialogHeader>
            {createMenuItemModal && (
              <MenuItemForm
                mode="create"
                initialData={undefined}
                availableComponents={locationComponents.map((lc) => ({
                  id: lc.componentId,
                  name: lc.name,
                  component_type: lc.type,
                  serving_weight: lc.servingWeight,
                }))}
                onSubmit={(data) => {
                  // Handle create mode
                  console.log("Creating new menu item:", data)
                  setCreateMenuItemModal(false)
                }}
                onCancel={() => setCreateMenuItemModal(false)}
              />
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={createModificationModal} onOpenChange={() => setCreateModificationModal(false)}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>
                {createModificationModal ? "Create New Modification" : "Edit Modification"}
              </DialogTitle>
              <DialogDescription>
                {createModificationModal
                  ? "Create a new modification for menu items"
                  : "Update modification details"}
              </DialogDescription>
            </DialogHeader>
            {createModificationModal && (
              <ModificationForm
                mode="create"
                initialData={undefined}
                availableComponents={locationComponents.map((lc) => ({
                  id: lc.componentId,
                  name: lc.name,
                }))}
                onSubmit={(data) => {
                  // Handle create mode
                  console.log("Creating new modification:", data)
                  setCreateModificationModal(false)
                }}
                onCancel={() => setCreateModificationModal(false)}
              />
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={createContainerModal} onOpenChange={() => setCreateContainerModal(false)}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>{createContainerModal ? "Add New Container" : "Edit Container"}</DialogTitle>
              <DialogDescription>
                {createContainerModal
                  ? "Add a new container for portion control and organization"
                  : "Update container information"}
              </DialogDescription>
            </DialogHeader>
            {createContainerModal && (
              <ContainerForm
                mode="create"
                initialData={undefined}
                onSubmit={(data) => {
                  // Handle create mode
                  console.log("Creating new container:", data)
                  setCreateContainerModal(false)
                }}
                onCancel={() => setCreateContainerModal(false)}
              />
            )}
          </DialogContent>
        </Dialog>
      </motion.div>
    </Sidebar>
  )
}

// New wrapper component with enhanced onboarding logic
export default function MenuManagement() {
  const router = useRouter();
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Get data for onboarding checks
  const {
    menuItemsList,
    categoriesList,
    componentsList,
    loading,
    error,
  } = useMenuManagement();

  const {
    ingredientsList,
    componentsList: inventoryComponents,
    loading: inventoryLoading,
  } = useLocationInventory(1);

  useEffect(() => {
    // Check if user has completed onboarding
    const onboardingCompleted = localStorage.getItem('zorgo_onboarding_completed');
    
    // If onboarding was never completed, redirect
    if (!onboardingCompleted) {
      router.push('/onboarding');
      return;
    }
    
    // If onboarding was completed, always allow access
    // Don't clear the flag even if data is temporarily empty during loading
    setHasCompletedOnboarding(true);
    setIsLoading(false);
  }, [router]);

  // Show loading if still checking or data is loading
  if (isLoading || loading || inventoryLoading) {
    return (
      <Sidebar>
        <div className="p-4 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading menu management...</p>
          </div>
        </div>
      </Sidebar>
    );
  }

  if (!hasCompletedOnboarding) {
    return null; // Will redirect to onboarding
  }

  return (
    <Sidebar>
      <MenuManagementComponent />
    </Sidebar>
  );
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
