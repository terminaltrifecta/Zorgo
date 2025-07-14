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
  Tags,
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
import { SimpleMenuItemForm } from "@/components/crud/simple-menu-item-form"
import { CreateBaseItemForm } from "@/components/crud/create-base-item-form"
import { CreateBundleForm } from "@/components/crud/create-bundle-form"
import { CategoryManagementModal } from "@/components/crud/category-management-modal"
import { Checkbox } from "@/components/ui/checkbox"
import { useMenuStore } from '@/stores/menu-store'
import { useInventoryStore } from '@/stores/inventory-management-store'
import { useInventoryManagementStore } from '@/stores/inventory-management-store'

// Import real hooks
import { useMenuManagement, useLocationInventory } from "@/hooks/use-inventory"
import { formatWeight, formatPrice } from "@/utils/inventory-utils"
import { supabase } from "@/lib/supabase"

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
  unit: string
  pricePerUnit?: number | null
  notes?: string | null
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

interface BaseItem {
  id: number
  name: string
  category: string
  categoryId?: number
  itemCount: number
  status: number
  createdAt: string
}

interface Bundle {
  id: number
  name: string
  items: Array<{
    id: number
    name: string
    quantity: number
  }>
  totalItems: number
  totalPrice: number
  formattedPrice: string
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
  container_type_id: number
  notes?: string | null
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

// MenuItemCard component for displaying items with components
function MenuItemCard({ 
  item, 
  onUpdatePrice, 
  onUpdateComponentQuantity,
  onEdit,
  onDelete 
}: { 
  item: MenuItem;
  onUpdatePrice?: (itemId: number, newPrice: number) => void;
  onUpdateComponentQuantity?: (itemId: number, componentId: number, newQuantity: number) => void;
  onEdit?: (item: MenuItem) => void;
  onDelete?: (itemId: number, name: string) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isEditingPrice, setIsEditingPrice] = useState(false)
  const [priceValue, setPriceValue] = useState((item.averagePrice / 100).toString())
  const [itemComponents, setItemComponents] = useState<any[]>([])

  // Fetch components for this item
  useEffect(() => {
    const fetchItemComponents = async () => {
      try {
        const { data, error } = await supabase
          .schema('staging')
          .from('item_components')
          .select(`
            component_id,
            servings_per_item,
            components (
              id,
              name,
              serving_weight
            )
          `)
          .eq('item_id', item.id)
        
        if (error) throw error
        setItemComponents(data || [])
      } catch (error) {
        console.error('Error fetching item components:', error)
      }
    }

    if (isExpanded) {
      fetchItemComponents()
    }
  }, [item.id, isExpanded])

  const handlePriceSave = () => {
    const newPrice = parseFloat(priceValue)
    if (!isNaN(newPrice) && onUpdatePrice) {
      onUpdatePrice(item.id, Math.round(newPrice * 100)) // Convert dollars to cents
    }
    setIsEditingPrice(false)
  }

  const handleQuantityChange = (componentId: number, newQuantity: number) => {
    if (onUpdateComponentQuantity) {
      onUpdateComponentQuantity(item.id, componentId, newQuantity)
    }
    // Update local state
    setItemComponents(prev => 
      prev.map(comp => 
        comp.component_id === componentId 
          ? { ...comp, servings_per_item: newQuantity }
          : comp
      )
    )
  }

  const calculateComponentWeight = (servingsPerItem: number, servingWeight: number) => {
    return (servingsPerItem * servingWeight).toFixed(1)
  }

  return (
    <Card className="relative">
      <div className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <div className="flex items-center space-x-4">
              <h3 className="font-semibold text-lg">{item.name}</h3>
              <Badge variant="outline">{item.category}</Badge>
              <Badge variant="secondary" className="text-xs">
                {item.variantCount} variant{item.variantCount !== 1 ? 's' : ''}
              </Badge>
            </div>
            
            <div className="flex items-center space-x-4 mt-2">
              {isEditingPrice ? (
                <div className="flex items-center space-x-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={priceValue}
                    onChange={(e) => setPriceValue(e.target.value)}
                    className="w-24 h-8"
                    autoFocus
                  />
                  <Button size="sm" onClick={handlePriceSave}>Save</Button>
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => {
                      setPriceValue((item.averagePrice / 100).toString())
                      setIsEditingPrice(false)
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <div 
                  className="flex items-center space-x-2 cursor-pointer hover:bg-gray-50 px-2 py-1 rounded"
                  onClick={() => setIsEditingPrice(true)}
                >
                  <span className="font-medium text-lg">{formatPrice(item.averagePrice)}</span>
                  <Edit className="h-4 w-4 text-gray-400" />
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
            >
              <Layers className="h-4 w-4 mr-2" />
              {isExpanded ? 'Hide' : 'Show'} Components
            </Button>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEdit?.(item)}>
                  <Edit className="mr-2 h-4 w-4" />
                  Edit Item
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onDelete?.(item.id, item.name)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  <span className="text-red-600">Delete</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Components Section */}
        {isExpanded && (
          <div className="mt-4 pt-4 border-t">
            <h4 className="text-sm font-medium text-gray-700 mb-3">Components</h4>
            {itemComponents.length === 0 ? (
              <p className="text-sm text-gray-500">No components found for this item.</p>
            ) : (
              <div className="space-y-2">
                {itemComponents.map((comp) => (
                  <div key={comp.component_id} className="flex items-center justify-between bg-gray-50 p-3 rounded-lg">
                    <div className="flex-1">
                      <span className="font-medium">{comp.components?.name || 'Unknown Component'}</span>
                      <div className="text-sm text-gray-600">
                        Base serving: {comp.components?.serving_weight || 0}g
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-4">
                      <div className="text-sm">
                        <span className="text-gray-600">Servings: </span>
                        <Input
                          type="number"
                          step="0.01"
                          value={comp.servings_per_item}
                          onChange={(e) => {
                            const newQuantity = parseFloat(e.target.value) || 0
                            handleQuantityChange(comp.component_id, newQuantity)
                          }}
                          className="w-20 h-7 inline-block"
                        />
                      </div>
                      
                      <div className="text-sm text-gray-600">
                        <span className="font-medium">
                          {calculateComponentWeight(
                            comp.servings_per_item, 
                            comp.components?.serving_weight || 0
                          )}g
                        </span> total
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}

// BaseItemCard component for displaying base items
function BaseItemCard({ 
  baseItem, 
  onEdit,
  onDelete 
}: { 
  baseItem: BaseItem;
  onEdit?: (baseItem: BaseItem) => void;
  onDelete?: (baseItemId: number, name: string) => void;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center space-x-3">
            <Layers className="h-5 w-5 text-gray-600" />
            <div>
              <h3 className="text-lg font-semibold text-gray-900">{baseItem.name}</h3>
              <p className="text-sm text-gray-600">{baseItem.category}</p>
            </div>
          </div>
        
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onEdit?.(baseItem)}
          >
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onDelete?.(baseItem.id, baseItem.name)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Card>
  )
}

// BundleCard component for displaying bundles
function BundleCard({ 
  bundle, 
  onEdit,
  onDelete 
}: { 
  bundle: Bundle;
  onEdit?: (bundle: Bundle) => void;
  onDelete?: (bundleId: number, name: string) => void;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center space-x-3">
            <Package className="h-5 w-5 text-gray-600" />
            <div>
              <h3 className="text-lg font-semibold text-gray-900">{bundle.name}</h3>
              <p className="text-sm text-gray-600">{bundle.formattedPrice}</p>
            </div>
          </div>
          <div className="mt-2">
            <p className="text-sm text-gray-500">
              {bundle.totalItems} items: {bundle.items.map(item => `${item.quantity}x ${item.name}`).join(', ')}
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onEdit?.(bundle)}
          >
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onDelete?.(bundle.id, bundle.name)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Card>
  )
}

// Renamed main component
function MenuManagementComponent() {
  // Real hooks for data management
  const {
    menuItemsList,
    categoriesList,
    componentsList,
    zorgoIngredients,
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

  // Get the inventory management store to refresh menu items
  const { fetchItems: refreshItems, fetchBaseItems: refreshBaseItems, removeItem } = useInventoryManagementStore()

  const router = useRouter();

  // ------------------------------
  // Location handling
  // ------------------------------

// Renamed main component

  // Add back the necessary variable declarations
  const [activeLocationId, setActiveLocationId] = useState<number>(1)

  const {
    ingredientsList,
    componentsList: inventoryComponents,
    loading: inventoryLoading,
    error: inventoryError,
    refetch: refetchInventory,
  } = useLocationInventory(activeLocationId)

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
  const [itemCategoryFilter, setItemCategoryFilter] = useState("all")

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

  // Containers fetched from DB
  interface DBContainer {
    id: number
    name: string
    container_type_id: number
    container_types?: { name: string } | null
    notes?: string | null
  }

  const [containers, setContainers] = useState<Container[]>([])

  // Modal and form states (move up to avoid TDZ issues)
  const [createIngredientModal, setCreateIngredientModal] = useState(false)
  const [createComponentModal, setCreateComponentModal] = useState(false)
  const [createMenuItemModal, setCreateMenuItemModal] = useState(false)
  const [createBaseItemModal, setCreateBaseItemModal] = useState(false)
  const [createBundleModal, setCreateBundleModal] = useState(false)
  const [createModificationModal, setCreateModificationModal] = useState(false)
  const [createContainerModal, setCreateContainerModal] = useState(false)
  const [manageContainersModal, setManageContainersModal] = useState(false)
  const [categoryManagementModal, setCategoryManagementModal] = useState(false)
  const [availableBaseItems, setAvailableBaseItems] = useState<Array<{id: number, name: string}>>([])
  const [loadingBaseItems, setLoadingBaseItems] = useState(false)

  const [editIngredientModal, setEditIngredientModal] = useState<any>(null)
  const [editComponentModal, setEditComponentModal] = useState<any>(null)
  const [editMenuItemModal, setEditMenuItemModal] = useState<any>(null)
  const [editModificationModal, setEditModificationModal] = useState<any>(null)
  const [editContainerModal, setEditContainerModal] = useState<any>(null)

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; type: string; id: number; name: string }>({
    isOpen: false,
    type: "",
    id: 0,
    name: "",
  })

  // Container types fetched from DB
  const [containerTypes, setContainerTypes] = useState<Array<{ id: number; name: string }>>([])

  // Component types state
  const [componentTypes, setComponentTypes] = useState<Array<{ id: number; name: string }>>([])

  // Add containerDetailModal state just after deleteModal state
  const [containerDetailModal, setContainerDetailModal] = useState<Container | null>(null)

  // menu item categories fetched from DB
  const [itemCategories, setItemCategories] = useState<Array<{id:number;name:string}>>([])

  const handleCategoryChange = () => {
    // Refresh categories when they are added/edited/deleted
    const fetchItemCats = async () => {
      try {
        const {data, error} = await supabase
          .schema('staging')
          .from('categories')
          .select('category_id,name')
          .eq('franchise_id', 3)
          .order('name')
        
        if (error) {
          console.error('Categories fetch error:', error)
          return
        }
        
        const mappedCategories = (data ?? []).map((d: any) => ({id: d.category_id, name: d.name}))
        setItemCategories(mappedCategories)
      } catch (err) {
        console.error('Unexpected error fetching categories:', err)
      }
    }
    fetchItemCats()
  }

  useEffect(() => {
    handleCategoryChange()
  }, [])

  // Fetch containers when location changes or modal closes
  useEffect(() => {
    const fetchContainers = async () => {
      const { data, error } = await supabase
        .schema('staging')
        .from('containers')
        .select('id,name,container_type_id,notes')
        .eq('location_id', activeLocationId)

      if (error) {
        console.error('Failed to fetch containers', error)
        return
      }

      const typeMap = Object.fromEntries(containerTypes.map((t) => [t.id, t.name]))
      const mapped: Container[] = (data as unknown as DBContainer[]).map((c) => ({
        id: c.id,
        name: c.name,
        type: typeMap[c.container_type_id] ?? '',
        container_type_id: c.container_type_id,
        notes: c.notes ?? null,
      }))
      setContainers(mapped)
    }

    fetchContainers()
  }, [activeLocationId, createContainerModal, containerTypes])

  // Fetch component types when modal opened (or initially)
  useEffect(() => {
    const fetchCompTypes = async () => {
      const { data, error } = await supabase
        .schema('staging')
        .from('component_types')
        .select('id,type_name')
        .order('type_name')

      if (error) {
        console.error('staging.component_types fetch error', error)
        return
      }

      setComponentTypes((data ?? []).map((t:any)=>({id:t.id,name:t.type_name})))
      console.log('Component types loaded', data)
    }

    fetchCompTypes()
  }, [createContainerModal, containerTypes.length])

  // Ingredient detail modal
  const [ingredientDetailModal, setIngredientDetailModal] = useState<LocationIngredient | null>(null)

  // Access constituents from store
  const { createIngredient, updateIngredient, deleteIngredient } = useMenuStore()

  // Constituents and ingredient catalog come from inventory store
  // Cast to `any` to access helper fetch functions that aren't yet in the public store type
  const {
    componentIngredients = [], // ingredient_constituents rows
    componentContainers = [],
    components: _allComponents,
    ingredients: _allIngredients,
    zorgoIngredients: _catalog,
    fetchIngredients,
    fetchIngredientConstituents,
  } = useInventoryStore() as any

  const allIngredients = (_allIngredients ?? {}) as Record<number, any>
  const catalog = (_catalog ?? {}) as Record<number, any>
  const componentsDict = (_allComponents ?? {}) as Record<number, any>

  const getConstituentsFor = (ing: LocationIngredient) => {
    if (!ing.isProcessed) return []
    const constituents = (componentIngredients ?? [])
      .filter((ci: any) => ci.processed_ingredient_id === ing.ingredientId)
      .map((ci: any) => {
        const constituentIngredient = allIngredients[ci.constituent_ingredient_id]
        const name = constituentIngredient
          ? catalog[constituentIngredient.zorgo_ingredient_id]?.name ?? 'Unknown'
          : catalog[ci.constituent_ingredient_id]?.name ?? 'Unknown'
        return { name, percentage: ci.percentage }
      })
    return constituents
  }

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

  const fetchBaseItems = async () => {
    setLoadingBaseItems(true)
    try {
      const { data, error } = await supabase
        .schema('staging')
        .from('base_items')
        .select('base_item_id, name')
        .eq('franchise_id', 3)
        .eq('status_id', 3)  // Changed from 1 to 3 (Active status)
      
      if (error) throw error
      
      setAvailableBaseItems(data.map(item => ({
        id: item.base_item_id,
        name: item.name
      })))
    } catch (error) {
      console.error('Error fetching base items:', error)
    } finally {
      setLoadingBaseItems(false)
    }
  }

  const confirmDelete = async () => {
    try {
      switch (deleteModal.type) {
        case "ingredient":
          await deleteIngredient(deleteModal.id)
          refetchInventory()
          router.refresh()
          break
        case "component":
          try {
            const { error: rpcError } = await supabase
              .schema('staging')
              .rpc('delete_component', { p_component_id: deleteModal.id })
            if (rpcError) throw rpcError
            console.log('Component deleted')
            // refresh component lists
            await refetchInventory()
            router.refresh()
          } catch (err) {
            console.error('Failed to delete component', err)
            alert('Failed to delete component. Please try again.')
          }
          break
        case "item":
          try {
            // Optimistic update - remove from UI immediately
            removeItem(deleteModal.id)
            
            // Delete the item from database (CASCADE DELETE handles item_components)
            const { error: itemDelErr } = await supabase
              .schema('staging')
              .from('items')
              .delete()
              .eq('item_id', deleteModal.id)
            if (itemDelErr) throw itemDelErr

            // Update related data
            refetchInventory()
            router.refresh()
            console.log('Item deleted successfully')
          } catch (err) {
            console.error('Failed to delete item from database:', err)
            // Note: Item already removed from UI optimistically
          }
          break
        case "modification":
          // await deleteModification(deleteModal.id)
          console.log(`Deleting modification ${deleteModal.id}`)
          break
        case "base-item":
          try {
            // Remove the base item and associated items
            await deleteBaseItem(deleteModal.id)
            console.log('Base item and associated items deleted successfully')
          } catch (err) {
            console.error('Failed to delete base item', err)
            alert(`Failed to delete base item "${deleteModal.name}". This may be because it has associated menu items. Please try again or contact support.`)
          }
          break
        case "bundle":
          try {
            // 1. Remove child rows in staged.bundled_items that reference this bundle
            const { error: bundledItemsError } = await supabase
              .schema('staging')
              .from('bundled_items')
              .delete()
              .eq('bundle_id', deleteModal.id)
            if (bundledItemsError) throw bundledItemsError

            // 2. Remove the parent bundle row from bundles table
            const { error: bundleError } = await supabase
              .schema('staging')
              .from('bundles')
              .delete()
              .eq('bundle_id', deleteModal.id)
            if (bundleError) throw bundleError

            // 3. Update local UI state
            setBundles((prev) => prev.filter((b) => b.id !== deleteModal.id))
            refetchInventory()
            router.refresh()
            console.log('Bundle deleted')
          } catch (err) {
            console.error('Failed to delete bundle', err)
            alert('Failed to delete bundle. Please try again.')
          }
          break
        case "container":
          try {
            // check component_containers
            const { count, error: relErr } = await supabase
              .schema('staging')
              .from('component_containers')
              .select('*', { count: 'exact', head: true })
              .eq('container_id', deleteModal.id)
            if (relErr) throw relErr
            if ((count ?? 0) > 0) {
              alert('Cannot delete container: it is associated with one or more components.')
              break
            }
            const { error } = await supabase
              .schema('staging')
              .from('containers')
              .delete()
              .eq('id', deleteModal.id)
            if (error) throw error
            // refresh list
            setContainers(containers.filter((c)=>c.id!==deleteModal.id))
          } catch (err) {
            console.error('Failed to delete container', err)
          }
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
    // Lookup the core ingredient row to resolve the original catalog mapping
    const coreIngredient = allIngredients[ingredient.ingredientId] || {}
    const zorgoId = coreIngredient.zorgo_ingredient_id ?? ingredient.ingredientId
    const zorgoName = catalog[zorgoId]?.name ?? ingredient.name

    // Gather constituent data for processed ingredients
    const constituents = (componentIngredients ?? [])
      .filter((ci: any) => ci.processed_ingredient_id === ingredient.ingredientId)
      .map((ci: any) => ({
        constituent_ingredient_id: ci.constituent_ingredient_id,
        percentage: ci.percentage,
      }))

    return {
      ingredient_id: ingredient.ingredientId,
      zorgo_ingredient_id: zorgoId,
      zorgo_ingredient_name: zorgoName,
      is_processed: ingredient.isProcessed,
      current_quantity: ingredient.currentQuantity,
      low_threshold: ingredient.lowThreshold,
      supplier_id: undefined,
      notes: (ingredient as any).notes ?? "",
      constituents_data: constituents,
    }
  }

  const convertComponentForForm = (component: LocationComponent) => {
    const compId = (component as any).componentId ?? (component as any).id
    const compRecord = componentsDict[compId] || {}
    const compTypeId = compRecord.component_type_id
    const compType: any = componentTypes.find?.((t:any)=>t.id===compTypeId) || componentTypes.find?.((t:any)=>t.name===component.type) || null

    // Build ingredient list
    const ingSet = new Set<number>()
    const ingList = (componentIngredients ?? [])
      .filter((ci: any) => ci.component_id === compId)
      .filter((ci: any) => {
        if (ingSet.has(ci.ingredient_id)) return false
        ingSet.add(ci.ingredient_id)
        return true
      })
      .map((ci: any) => {
        const coreIng = allIngredients[ci.ingredient_id]
        const name = coreIng ? catalog[coreIng.zorgo_ingredient_id]?.name ?? 'Unknown' : catalog[ci.ingredient_id]?.name ?? 'Unknown'
        return {
          ingredient_id: ci.ingredient_id,
          ingredient_name: name,
          grams_per_serving: Number(ci.grams_per_serving) || 0,
        }
      })

    // Container info
    const compCont = (componentContainers ?? []).find((cc: any) => cc.component_id === compId)
    const storedInContainer = !!compCont || componentsDict[compId]?.in_container === true

    // Derive container quantities if possible
    let servingsPerContainer: number | undefined = undefined
    let currentContainers: number | undefined = undefined
    let lowContainers: number | undefined = undefined
    let containerId: number | undefined = undefined

    if (storedInContainer && compCont) {
      servingsPerContainer = Number(compCont.servings_per_container)
      containerId = compCont.container_id
      const gramsPerContainer = servingsPerContainer * component.servingWeight
      if (gramsPerContainer > 0) {
        currentContainers = Math.round(component.currentQuantity / gramsPerContainer)
        lowContainers = Math.round(component.lowThreshold / gramsPerContainer)
      }
    }

    return {
      name: component.name,
      component_type_id: compType?.id ?? 0,
      component_type_name: compType?.name ?? component.type,
      serving_weight: compRecord.serving_weight ?? component.servingWeight,
      ingredients: ingList,
      stored_in_container: storedInContainer,
      container_id: containerId,
      servings_per_container: servingsPerContainer,
      current_quantity_containers: currentContainers,
      low_threshold_containers: lowContainers,
      current_quantity_grams: storedInContainer ? undefined : (component.currentQuantity || compRecord.current_quantity || 0),
      low_threshold_grams: storedInContainer ? undefined : (component.lowThreshold || compRecord.low_threshold || 0),
      component_id: compId,
    }
  }

  const convertMenuItemForForm = (menuItem: MenuItem) => {
    return {
      id: menuItem.id,
      name: menuItem.name,
      category_id: menuItem.categoryId,
      variants: menuItem.variants.map(variant => ({
        id: variant.id,
        name: variant.name,
        price: variant.price / 100, // Convert from cents to dollars
        status: variant.status,
      })),
    }
  }

  // Edit handlers
  const handleEditIngredient = (ingredient: LocationIngredient) => {
    setEditIngredientModal(convertIngredientForForm(ingredient))
  }

  const handleEditComponent = async (component: LocationComponent) => {
    try {
      // pull detailed data to guarantee modal prefills
      const compId = (component as any).componentId ?? (component as any).id
      const { data: compRows, error: compErr } = await supabase
        .schema('staging')
        .from('components')
        .select('*, component_type:component_types(id,type_name)')
        .eq('id', compId)
        .single()
      if (compErr) throw compErr

      const { data: ingRows, error: ingErr } = await supabase
        .schema('staging')
        .from('component_ingredients')
        .select('*')
        .eq('component_id', compId)
      if (ingErr) throw ingErr

      const { data: contRow, error: contErr } = await supabase
        .schema('staging')
        .from('component_containers')
        .select('*')
        .eq('component_id', compId)
        .maybeSingle()
      if (contErr && contErr.code !== 'PGRST116') throw contErr

      // merge fetched rows into dictionaries for converter fallback
      componentsDict[compId] = compRows
      if (compRows.component_type) {
        const t = { id: compRows.component_type.id, name: compRows.component_type.type_name }
        if (!componentTypes.some((ct)=>ct.id===t.id)) setComponentTypes((prev)=>[...prev, t])
      }
      if (ingRows?.length) componentIngredients.push(...ingRows)
      if (contRow) componentContainers.push(contRow)

      setEditComponentModal(convertComponentForForm(component))
    } catch (err) {
      console.error('Failed to load component details', err)
      // fallback to existing data
      setEditComponentModal(convertComponentForForm(component))
    }
  }

  const handleEditMenuItem = async (menuItem: MenuItem) => {
    try {
      // Fetch detailed item data including components
      const { data: itemData, error: itemErr } = await supabase
        .schema('staging')
        .from('items')
        .select('*, base_item:base_items(*, category:categories(*))')
        .eq('item_id', menuItem.id)
        .single()
      if (itemErr) throw itemErr

      // Fetch item components
      const { data: itemComponents, error: componentsErr } = await supabase
        .schema('staging')
        .from('item_components')
        .select('*, component:components(id, name, component_type:component_types(type_name))')
        .eq('item_id', menuItem.id)
      if (componentsErr) throw componentsErr

      // Build the form data with detailed information
      const formData = {
        id: menuItem.id,
        name: itemData.name,
        category_id: itemData.base_item?.category?.category_id || menuItem.categoryId,
        price: (itemData.price || 0) / 100, // Convert from cents to dollars
        base_item_id: itemData.base_item_id,
        status_id: itemData.status_id,
        components: (itemComponents || []).map((ic: any) => ({
          id: ic.component_id,
          name: ic.component.name,
          component_type: ic.component.component_type?.type_name || 'Unknown',
          servings: ic.servings_per_item,
        })),
      }

      setEditMenuItemModal(formData)
    } catch (err) {
      console.error('Failed to load menu item details', err)
      // Fallback to basic data
      setEditMenuItemModal(convertMenuItemForForm(menuItem))
    }
  }

  const handleEditModification = (modification: Modification) => {
    setEditModificationModal(modification)
  }

  const handleEditContainer = (container: Container) => {
    setEditContainerModal({
      id: container.id,
      name: container.name,
      container_type_id: container.container_type_id,
      notes: container.notes ?? "",
    })
  }

  // New handlers for MenuItemCard
  const handleUpdatePrice = async (itemId: number, newPrice: number) => {
    try {
      // Convert price to cents for database storage (assuming price is stored in cents)
      const priceInCents = Math.round(newPrice * 100)
      
      const { error } = await supabase
        .schema('staging')
        .from('items')
        .update({ price: priceInCents })
        .eq('item_id', itemId)
      
      if (error) throw error
      
      // Refresh menu items to show updated price
      refetchInventory()
    } catch (error) {
      console.error('Error updating price:', error)
    }
  }

  const handleUpdateComponentQuantity = async (itemId: number, componentId: number, newQuantity: number) => {
    try {
      const { error } = await supabase
        .schema('staging')
        .from('item_components')
        .update({ servings_per_item: newQuantity })
        .eq('item_id', itemId)
        .eq('component_id', componentId)
      
      if (error) throw error
      
      console.log(`Updated component ${componentId} quantity to ${newQuantity} for item ${itemId}`)
    } catch (error) {
      console.error('Error updating component quantity:', error)
    }
  }

  // Return the catalog of Zorgo ingredients that aren't yet linked to an ingredient *for this
  // location*. Because we don't currently have a quick way to map a location-ingredient back to
  // its `zorgo_ingredient_id`, we skip the filter for now and simply return the full catalog so
  // the dropdown always contains every option.
  const getAvailableZorgoIngredients = () => {
    return Object.values(zorgoIngredients || {}) as any[]
  }

  // Get unique categories for filters
  const getUniqueItemCategories = () => {
    const categories = Array.from(new Set(menuItems.map((mi) => mi.category)))
    return categories.filter(Boolean)
  }

  // Filter data
  const filteredMenuItems = menuItems.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategory = itemCategoryFilter === "all" ? true : item.category === itemCategoryFilter

    return matchesSearch && matchesCategory
  })

  // Get base items data using proper Zustand subscription
  const baseItemsFromStore = useInventoryManagementStore((state) => state.baseItems)
  const baseItems: BaseItem[] = Object.values(baseItemsFromStore || {}).map((baseItem: any) => ({
    id: baseItem.base_item_id,
    name: baseItem.name,
    category: baseItem.category?.name || 'Uncategorized',
    categoryId: baseItem.category_id,
    itemCount: Object.values(menuItems).filter((item: any) => item.base_item_id === baseItem.base_item_id).length,
    status: baseItem.status_id,
    createdAt: baseItem.created_at,
  }))
  
  const filteredBaseItems = baseItems.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategory = itemCategoryFilter === "all" ? true : item.category === itemCategoryFilter
    return matchesSearch && matchesCategory
  })

  // Get bundles data from the database
  const [bundles, setBundles] = useState<Bundle[]>([])

  // Fetch bundles from the database
  useEffect(() => {
    const fetchBundles = async () => {
      try {
        const { data: bundleData, error } = await supabase
          .schema('staging')
          .from('bundled_items')
          .select(`
            bundle_id,
            included_item_id,
            quantity,
            bundles:bundle_id (
              bundle_id,
              name,
              price
            ),
            items:included_item_id (
              item_id,
              name,
              price
            )
          `)
        
        if (error) throw error

                 // Group bundles by bundle_id
         const bundleMap = new Map<number, any>()
         bundleData?.forEach((item: any) => {
           if (!bundleMap.has(item.bundle_id)) {
             bundleMap.set(item.bundle_id, {
               id: item.bundle_id,
               name: item.bundles?.name || `Bundle ${item.bundle_id}`,
               items: [],
               totalItems: 0,
               totalPrice: item.bundles?.price || 0
             })
           }
           
           const bundle = bundleMap.get(item.bundle_id)
           bundle.items.push({
             id: item.included_item_id,
             name: item.items?.name || 'Unknown Item',
             quantity: item.quantity
           })
           bundle.totalItems += item.quantity
         })

         const bundleList = Array.from(bundleMap.values()).map(bundle => ({
           ...bundle,
           formattedPrice: formatPrice(bundle.totalPrice)
         }))

        setBundles(bundleList)
      } catch (error) {
        console.error('Error fetching bundles:', error)
      }
    }

    fetchBundles()
  }, [])

  const filteredBundles = bundles.filter((bundle) => {
    const matchesSearch = bundle.name.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  })

  // Handler functions for base items and bundles
  const handleEditBaseItem = (baseItem: BaseItem) => {
    console.log('Edit base item:', baseItem)
  }

  const handleDeleteBaseItem = (baseItemId: number, name: string) => {
    setDeleteModal({
      isOpen: true,
      type: "base-item",
      id: baseItemId,
      name,
    })
  }

  const handleEditBundle = (bundle: Bundle) => {
    console.log('Edit bundle:', bundle)
  }

  const handleDeleteBundle = (bundleId: number, name: string) => {
    setDeleteModal({
      isOpen: true,
      type: "bundle",
      id: bundleId,
      name,
    })
  }

  const formatWeight = (grams: number) => {
    if (grams >= 1000) {
      return `${(grams / 1000).toFixed(1)}kg`
    }
    return `${grams.toFixed(0)} grams`
  }

  // Debug: log fetched data
  useEffect(() => {
    console.log('locationIngredients', locationIngredients)
    console.log('zorgoIngredients', zorgoIngredients)
  }, [locationIngredients, zorgoIngredients])

  // Fetch container types when modal opened
  useEffect(() => {
    const fetchTypes = async () => {
      const { data, error } = await supabase
        .schema('staging')
        .from('container_types')
        .select('id,type_name')
        .order('type_name')

      if (error) {
        console.error('staging.container_types fetch error', error)
        return
      }

      setContainerTypes((data ?? []).map((t:any)=>({id:t.id,name:t.type_name})))
      console.log('Container types loaded', data)
    }

    fetchTypes()
  }, [createContainerModal, containerTypes.length])

  // ------------------------------
  // Component helpers
  // ------------------------------
  const getIngredientNamesForComponent = (componentId: number) => {
    const ingIds = (componentIngredients ?? [])
      .filter((ci: any) => ci.component_id === componentId)
      .map((ci: any) => ci.ingredient_id)

    const names = ingIds.map((iid: number) => {
      const coreIng = allIngredients[iid]
      const zorgoName = coreIng
        ? catalog[coreIng.zorgo_ingredient_id]?.name ?? 'Unknown'
        : catalog[iid]?.name ?? 'Unknown'
      return zorgoName
    })

    // deduplicate
    return Array.from(new Set<string>(names))
  }

  // Helper to check if a component is stored in a container (hoisted via function declaration)
  function isComponentStoredInContainer(componentId: number) {
    const comp = componentsDict[componentId]
    if (typeof comp?.in_container === 'boolean') return comp.in_container
    return (componentContainers ?? []).some((cc: any) => cc.component_id === componentId)
  }

  useEffect(()=>{
    console.log('componentIngredients', componentIngredients)
    console.log('componentContainers', componentContainers)
    console.log('locationComponents', inventoryComponents)
  }, [componentIngredients, componentContainers, inventoryComponents])

  return (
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
                Manage your menu items, update pricing, and adjust component quantities.
              </p>
            </div>
            <div className="flex space-x-4">
             
            </div>
          </div>
        </motion.div>

        {/* Management Actions */}
        <motion.div variants={itemVariants} className="mb-8">
          <div className="flex items-center space-x-4">
            <Button
              className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2"
              onClick={() => {
                setCreateMenuItemModal(true)
                fetchBaseItems()
              }}
            >
              <Plus className="h-4 w-4 mr-2" />
              Create Menu Item
            </Button>
            <Button
              className="bg-purple-600 hover:bg-blue-700 text-white px-4 py-2"
              onClick={() => setCreateBaseItemModal(true)}
            >
              <Layers className="h-4 w-4 mr-2" />
              Create Base Item
            </Button>
            <Button
              className="bg-purple-600 hover:bg-green-700 text-white px-4 py-2"
              onClick={() => setCreateBundleModal(true)}
            >
              <Package className="h-4 w-4 mr-2" />
              Create Bundle
            </Button>
            <Button
              className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2"
              onClick={() => setCategoryManagementModal(true)}
            >
              <Tags className="h-4 w-4 mr-2" />
              Create Category
            </Button>
            <div className="flex-1" />
            <div className="text-sm text-gray-600">
              Manage menu items, pricing, and component quantities
            </div>
          </div>
        </motion.div>

        {/* Search and Filter */}
        <motion.div variants={itemVariants} className="mb-8">
          <div className="flex items-center space-x-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search menu items"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 focus:border-purple-300 focus:ring-purple-200"
              />
            </div>

            {/* Item Category Filter */}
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
          </div>
        </motion.div>

        {/* Menu Items Interface */}
        <motion.div variants={itemVariants}>
          <Tabs defaultValue="actual-items" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="actual-items" className="flex items-center space-x-2">
                <Menu className="h-4 w-4" />
                <span>Actual Items</span>
              </TabsTrigger>
              <TabsTrigger value="base-items" className="flex items-center space-x-2">
                <Layers className="h-4 w-4" />
                <span>Base Items</span>
              </TabsTrigger>
              <TabsTrigger value="bundles" className="flex items-center space-x-2">
                <Package className="h-4 w-4" />
                <span>Bundles</span>
              </TabsTrigger>
            </TabsList>

            {/* Actual Items Tab */}
            <TabsContent value="actual-items" className="space-y-4">
              <Card>
                <div className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-semibold text-gray-900">Items</h2>
                    <Badge variant="outline" className="text-sm">
                      {filteredMenuItems.length} items
                    </Badge>
                  </div>

                  {filteredMenuItems.length === 0 ? (
                    <EmptyState
                      icon={Menu}
                      title="No actual items found"
                      description="Actual items are specific menu items that customers can order. They're built from base items."
                      actionText="Create First Menu Item"
                      onAction={() => setCreateMenuItemModal(true)}
                    />
                  ) : (
                    <div className="space-y-4">
                      {filteredMenuItems.map((item) => (
                        <MenuItemCard 
                          key={item.id} 
                          item={item}
                          onUpdatePrice={handleUpdatePrice}
                          onUpdateComponentQuantity={handleUpdateComponentQuantity}
                          onEdit={handleEditMenuItem}
                          onDelete={handleDeleteMenuItem}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            </TabsContent>

            {/* Base Items Tab */}
            <TabsContent value="base-items" className="space-y-4">
              <Card>
                <div className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-semibold text-gray-900">Base Items</h2>
                    <Badge variant="outline" className="text-sm">
                      {filteredBaseItems.length} templates
                    </Badge>
                  </div>

                  {filteredBaseItems.length === 0 ? (
                    <EmptyState
                      icon={Layers}
                      title="No base items found"
                      description="Base items are templates that define the structure and rules for menu items (e.g., 'Gyro' template with meat, toppings, and sauce options)."
                      actionText="Create First Base Item"
                      onAction={() => setCreateBaseItemModal(true)}
                    />
                  ) : (
                    <div className="space-y-4">
                      {filteredBaseItems.map((baseItem) => (
                        <BaseItemCard 
                          key={baseItem.id} 
                          baseItem={baseItem}
                          onEdit={handleEditBaseItem}
                          onDelete={handleDeleteBaseItem}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            </TabsContent>

            {/* Bundles Tab */}
            <TabsContent value="bundles" className="space-y-4">
              <Card>
                <div className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-semibold text-gray-900">Bundles</h2>
                    <Badge variant="outline" className="text-sm">
                      {filteredBundles.length} bundles
                    </Badge>
                  </div>

                  {filteredBundles.length === 0 ? (
                    <EmptyState
                      icon={Package}
                      title="No bundles found"
                      description="Bundles are combinations of multiple items sold together."
                      actionText="Create First Bundle"
                      onAction={() => setCreateBundleModal(true)}
                    />
                  ) : (
                    <div className="space-y-4">
                      {filteredBundles.map((bundle) => (
                        <BundleCard 
                          key={bundle.id} 
                          bundle={bundle}
                          onEdit={handleEditBundle}
                          onDelete={handleDeleteBundle}
                        />
                      ))}
                    </div>
                  )}
                </div>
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

      {/* Create Base Item Modal */}
      <Dialog open={createBaseItemModal} onOpenChange={() => setCreateBaseItemModal(false)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" onOpenAutoFocus={(e)=>e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Create Base Item</DialogTitle>
            <DialogDescription>
              Define a base item template with rules for customer selections (e.g., "Gyro" with pita, meat, and topping rules)
            </DialogDescription>
          </DialogHeader>
          <CreateBaseItemForm
            onSubmit={async (data) => {
              try {
                // Create base item
                const { data: baseItem, error: baseError } = await supabase
                  .schema('staging')
                  .from('base_items')
                  .insert({
                    franchise_id: 3, // TODO: Replace with actual franchise ID
                    name: data.name,
                    category_id: data.category_id,
                    status_id: 3  // Changed from 1 to 3 (Active status)
                  })
                  .select()
                  .single()

                if (baseError) throw baseError

                // Create rules for this base item
                for (const rule of data.rules) {
                  const { data: ruleData, error: ruleError } = await supabase
                    .schema('staging')
                    .from('item_rules')
                    .insert({
                      category_id: rule.category_id,
                      group_name: rule.group_name,
                      min_selection: rule.min_selection,
                      max_selection: rule.max_selection,
                      included_quantity: rule.included_quantity
                    })
                    .select()
                    .single()

                  if (ruleError) throw ruleError

                  // Create rule options (components available for this rule)
                  for (const optionId of rule.component_options) {
                    const { error: optionError } = await supabase
                      .schema('staging')
                      .from('item_rule_options')
                      .insert({
                        rule_id: ruleData.rule_id,
                        component_id: optionId,
                        upcharge_price: 0 // Default to no upcharge
                      })

                    if (optionError) throw optionError
                  }
                }

                setCreateBaseItemModal(false)
                refetchInventory()
              } catch (error) {
                console.error('Error creating base item:', error)
              }
            }}
            onCancel={() => setCreateBaseItemModal(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Create Bundle Modal */}
      <Dialog open={createBundleModal} onOpenChange={() => setCreateBundleModal(false)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" onOpenAutoFocus={(e)=>e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Create Bundle</DialogTitle>
            <DialogDescription>
              Create a bundle by selecting existing menu items and setting quantities
            </DialogDescription>
          </DialogHeader>
          <CreateBundleForm
            availableItems={menuItems}
            onSubmit={async (data) => {
              try {
                // Create the bundle in the bundles table
                const { data: bundleData, error: bundleError } = await supabase
                  .schema('staging')
                  .from('bundles')
                  .insert({
                    name: data.name,
                    price: Math.round(data.price * 100) // Convert to cents
                  })
                  .select()
                  .single()

                if (bundleError) throw bundleError

                // Add bundled items
                for (const item of data.bundled_items) {
                  const { error: bundledError } = await supabase
                    .schema('staging')
                    .from('bundled_items')
                    .insert({
                      bundle_id: bundleData.bundle_id,
                      included_item_id: item.item_id,
                      quantity: item.quantity
                    })

                  if (bundledError) throw bundledError
                }

                setCreateBundleModal(false)
                refetchInventory()
              } catch (error) {
                console.error('Error creating bundle:', error)
              }
            }}
            onCancel={() => setCreateBundleModal(false)}
          />
        </DialogContent>
      </Dialog>

      {/* CRUD Form Modals */}
      <Dialog open={createIngredientModal} onOpenChange={() => setCreateIngredientModal(false)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onOpenAutoFocus={(e)=>e.preventDefault()}>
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
                createIngredient({
                  franchise_id: 1,
                  location_id: activeLocationId,
                  zorgo_ingredient_id: data.zorgo_ingredient_id,
                  is_processed: data.is_processed,
                  current_quantity: data.current_quantity,
                  low_threshold: data.low_threshold,
                  notes: data.notes,
                  constituents_data: data.constituents_data ?? null,
                } as any).then((newId) => {
                  if (newId) {
                    console.log('Ingredient created with id', newId)
                  }
                  // Refresh supporting data so ingredient names resolve immediately
                  Promise.all([
                    fetchIngredients?.(),
                    fetchIngredientConstituents?.(),
                  ]).then(() => {
                    refetchInventory()
                    router.refresh()
                    setCreateIngredientModal(false)
                  })
                })
              }}
              onCancel={() => setCreateIngredientModal(false)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={createComponentModal} onOpenChange={() => setCreateComponentModal(false)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onOpenAutoFocus={(e)=>e.preventDefault()}>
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
              availableContainers={containers.map((c)=>({id:c.id,name:c.name}))}
              componentTypes={componentTypes}
              onManageContainers={()=>{
                setCreateComponentModal(false);
                setManageContainersModal(true);
              }}
              onSubmit={async (data) => {
                try {
                  const componentPayload = {
                    franchise_id: 1, // TODO replace with real franchise id
                    name: data.name,
                    component_type_id: data.component_type_id,
                    serving_weight: data.serving_weight,
                    container_id: data.stored_in_container ? data.container_id : null,
                  }

                  const ingredientsPayload = data.ingredients.map((ing) => ({
                    ingredient_id: ing.ingredient_id,
                    grams_per_serving: ing.grams_per_serving,
                  }))

                  // Prepare stock values
                  let currentQty: number | null = null
                  let lowThreshold: number

                  if (data.stored_in_container) {
                    const qtyPerContainer = Number(data.servings_per_container)
                    const weightPerServing = Number(data.serving_weight)

                    currentQty = Number(data.current_quantity_containers || 0) * qtyPerContainer * weightPerServing
                    lowThreshold = Number(data.low_threshold_containers || 0) * qtyPerContainer * weightPerServing
                  } else {
                    currentQty = Number(data.current_quantity_grams)
                    lowThreshold = Number(data.low_threshold_grams)
                  }

                  const rpcArgs: any = {
                    p_component_data: componentPayload,
                    p_ingredients_data: ingredientsPayload,
                    p_location_id: activeLocationId,
                    p_is_stored_in_container: data.stored_in_container,
                    p_quantity_per_container: data.stored_in_container ? Number(data.servings_per_container) : null,
                    p_low_threshold: lowThreshold,
                    p_current_quantity: currentQty,
                  }

                  console.log('create_component payload →', rpcArgs)

                  let rpcResult
                  try {
                    const { data } = await supabase
                      .schema('staging')
                      .rpc('create_component', rpcArgs)
                      .throwOnError()
                    rpcResult = data
                  } catch (rpcErr:any) {
                    console.error('RPC threw:', rpcErr)
                    throw rpcErr
                  }

                  console.log('Component created, id:', rpcResult)
                  setCreateComponentModal(false)
                  // Refresh inventory lists to include new component
                  refetchInventory()
                  router.refresh()
                } catch (err) {
                  console.error('Failed to create component', err)
                }
              }}
              onCancel={() => setCreateComponentModal(false)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={createMenuItemModal} onOpenChange={() => setCreateMenuItemModal(false)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onOpenAutoFocus={(e)=>e.preventDefault()}>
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
            <SimpleMenuItemForm
              availableComponents={locationComponents.map((lc) => ({
                id: lc.componentId,
                name: lc.name,
                component_type: lc.type,
                serving_weight: lc.servingWeight,
              }))}
              categories={itemCategories}
              availableBaseItems={availableBaseItems}
              onSubmit={async (data) => {
                try {
                  // Create the menu item
                  const { data: newItem, error: itemError } = await supabase
                    .schema('staging')
                    .from('items')
                    .insert({
                      base_item_id: data.base_item_id || null,
                      name: data.name,
                      price: Math.round(data.price * 100), // Convert to cents
                      status_id: 3  // Changed from 1 to 3 (Active status)
                    })
                    .select()
                    .single()

                  if (itemError) throw itemError

                  // Create the component relationships
                  if (data.components && data.components.length > 0) {
                    const componentInserts = data.components.map((component: any) => ({
                      item_id: newItem.item_id,
                      component_id: component.id,
                      servings_per_item: component.servings
                    }))

                    const { error: componentError } = await supabase
                      .schema('staging')
                      .from('item_components')
                      .insert(componentInserts)

                    if (componentError) throw componentError
                  }

                  console.log('Menu item created')
                  setCreateMenuItemModal(false)
                  refetchInventory()
                  // Refresh menu items data
                  await refreshItems()
                  await refreshBaseItems()
                  router.refresh()
                } catch (err) {
                  console.error('Failed to create menu item', err)
                  alert('Failed to create menu item. Please try again.')
                }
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
              availableTypes={containerTypes}
              onSubmit={async (data) => {
                try {
                  const { error } = await supabase
                    .schema('staging')
                    .from('containers')
                    .insert({
                      location_id: activeLocationId,
                      name: data.name,
                      container_type_id: data.container_type_id,
                      notes: data.notes ?? null,
                    })
                  if (error) throw error
                  console.log('Container added')
                  setCreateContainerModal(false)
                } catch (err) {
                  console.error('Failed to add container', err)
                }
              }}
              onCancel={() => setCreateContainerModal(false)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Ingredient Detail Modal */}
      {ingredientDetailModal && (
        <Dialog open={!!ingredientDetailModal} onOpenChange={()=>setIngredientDetailModal(null)}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2 text-2xl font-semibold">
                <Package className="h-5 w-5 text-purple-600" />
                <span>{ingredientDetailModal.name}</span>
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-6 text-sm">
              {/* Row 1: Category | Type */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col">
                  <span className="text-gray-600">Category</span>
                  <span className="mt-1">N/A</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-gray-600">Type</span>
                  <Badge variant={ingredientDetailModal.isProcessed ? "secondary" : "outline"} className="mt-1 w-fit">
                    {ingredientDetailModal.isProcessed ? "Processed" : "Raw"}
                  </Badge>
                </div>
              </div>

              {/* Row 2: Current Qty | Low Threshold */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col">
                  <span className="text-gray-600">Current Quantity</span>
                  <span className="mt-1">{ingredientDetailModal.currentQuantity} grams</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-gray-600">Low Threshold</span>
                  <span className="mt-1">{ingredientDetailModal.lowThreshold} grams</span>
                </div>
              </div>

              {/* Row 3: Cost per Unit */}
              {ingredientDetailModal.pricePerUnit && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col">
                    <span className="text-gray-600">Cost per Unit</span>
                    <span className="mt-1">${(ingredientDetailModal.pricePerUnit/100).toFixed(2)} per kg</span>
                  </div>
                  <div></div>
                </div>
              )}

              {/* Row 4: Constituents */}
              {ingredientDetailModal.isProcessed && (
                <div>
                  <span className="text-gray-600">Constituents:</span>
                  {getConstituentsFor(ingredientDetailModal).length === 0 ? (
                    <p className="text-gray-500 mt-1">None</p>
                  ) : (
                    <table className="w-full text-left text-xs mt-2 border">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-2 py-1">Ingredient</th>
                          <th className="px-2 py-1">Percentage</th>
                        </tr>
                      </thead>
                      <tbody>
                        {getConstituentsFor(ingredientDetailModal).map((c,i)=>(
                          <tr key={i} className="border-t">
                            <td className="px-2 py-1">{c.name}</td>
                            <td className="px-2 py-1">{c.percentage}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Row 5: Notes */}
              <div>
                <span className="text-gray-600">Notes</span>
                {ingredientDetailModal.notes ? (
                  <p className="mt-1">{ingredientDetailModal.notes}</p>
                ): <p className="text-gray-500 mt-1">None</p>}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Ingredient Modal */}
      <Dialog open={!!editIngredientModal} onOpenChange={() => setEditIngredientModal(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Ingredient</DialogTitle>
            <DialogDescription>Update ingredient information and settings</DialogDescription>
          </DialogHeader>
          {editIngredientModal && (
            <IngredientForm
              mode="edit"
              initialData={editIngredientModal}
              availableZorgoIngredients={getAvailableZorgoIngredients() as any}
              suppliers={[]}
              onSubmit={(data) => {
                const ingredientData = {
                  franchise_id: 1, // TODO: replace with real franchise id
                  zorgo_ingredient_id: data.zorgo_ingredient_id,
                  is_processed: data.is_processed,
                  constituents: data.is_processed ? (data.constituents_data ?? []) : null,
                  location: {
                    location_id: activeLocationId,
                    current_quantity: data.current_quantity,
                    low_threshold: data.low_threshold,
                    notes: data.notes ?? null,
                  },
                }

                const ingrId = (data as any).ingredient_id
                updateIngredient(ingrId, ingredientData).then(() => {
                  Promise.all([
                    fetchIngredients?.(),
                    fetchIngredientConstituents?.(),
                  ]).then(() => {
                    refetchInventory()
                    setEditIngredientModal(null)
                  })
                })
              }}
              onCancel={() => setEditIngredientModal(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Container Modal */}
      <Dialog open={!!editContainerModal} onOpenChange={() => setEditContainerModal(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Container</DialogTitle>
            <DialogDescription>Update container information</DialogDescription>
          </DialogHeader>
          {editContainerModal && (
            <ContainerForm
              mode="edit"
              initialData={editContainerModal}
              availableTypes={containerTypes}
              onSubmit={async (data) => {
                try {
                  const { error } = await supabase
                    .from('containers')
                    .update({
                      name: data.name,
                      container_type_id: data.container_type_id,
                      notes: data.notes ?? null,
                    })
                    .eq('id', data.id)
                  if (error) throw error
                  setEditContainerModal(null)
                  // refresh list
                  const refresh = await supabase
                    .from('containers')
                    .select('id,name,container_type_id,notes')
                    .eq('location_id', activeLocationId)
                  if (!refresh.error) {
                    const typeMap = Object.fromEntries(containerTypes.map((t)=>[t.id,t.name]))
                    const mapped: Container[] = (refresh.data as any).map((c: any)=>({
                      id:c.id,
                      name:c.name,
                      type:typeMap[c.container_type_id]??'',
                      container_type_id:c.container_type_id,
                      notes:c.notes??null
                    }))
                    setContainers(mapped)
                  }
                } catch (err) {
                  console.error('Failed to update container', err)
                }
              }}
              onCancel={() => setEditContainerModal(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Menu Item Modal */}
      <Dialog open={!!editMenuItemModal} onOpenChange={() => setEditMenuItemModal(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onOpenAutoFocus={(e)=>e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Edit Menu Item</DialogTitle>
            <DialogDescription>Update menu item details and components</DialogDescription>
          </DialogHeader>
          {editMenuItemModal && (
            <SimpleMenuItemForm
              initialData={editMenuItemModal}
              availableComponents={locationComponents.map((lc) => ({
                id: lc.componentId,
                name: lc.name,
                component_type: lc.type,
                serving_weight: lc.servingWeight,
              }))}
              categories={itemCategories}
              availableBaseItems={availableBaseItems}
              onSubmit={async (data) => {
                try {
                  // Update the menu item
                  const { error: itemError } = await supabase
                    .schema('staging')
                    .from('items')
                    .update({
                      name: data.name,
                      price: Math.round(data.price * 100), // Convert to cents
                      status_id: 3  // Default to active
                    })
                    .eq('item_id', editMenuItemModal.id)

                  if (itemError) throw itemError

                  // Delete existing component relationships
                  const { error: deleteError } = await supabase
                    .schema('staging')
                    .from('item_components')
                    .delete()
                    .eq('item_id', editMenuItemModal.id)

                  if (deleteError) throw deleteError

                  // Create new component relationships
                  if (data.components && data.components.length > 0) {
                    const componentInserts = data.components.map((component: any) => ({
                      item_id: editMenuItemModal.id,
                      component_id: component.id,
                      servings_per_item: component.servings
                    }))

                    const { error: componentError } = await supabase
                      .schema('staging')
                      .from('item_components')
                      .insert(componentInserts)

                    if (componentError) throw componentError
                  }

                  console.log('Menu item updated')
                  setEditMenuItemModal(null)
                  refetchInventory()
                  router.refresh()
                } catch (err) {
                  console.error('Failed to update menu item', err)
                  alert('Failed to update menu item. Please try again.')
                }
              }}
              onCancel={() => setEditMenuItemModal(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Container Detail Modal */}
      {containerDetailModal && (
        <Dialog open={!!containerDetailModal} onOpenChange={()=>setContainerDetailModal(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2 text-2xl font-semibold">
                <ContainerIcon className="h-5 w-5 text-purple-600" />
                <span>{containerDetailModal.name}</span>
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 text-sm">
              <div>
                <span className="text-gray-600">Type</span>
                <div className="mt-1 inline-block px-3 py-1 border rounded-md bg-white">
                  {containerDetailModal.type}
                </div>
              </div>
              {containerDetailModal.notes && (
                <div>
                  <span className="text-gray-600">Notes</span>
                  <p className="mt-1">{containerDetailModal.notes}</p>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Component Modal */}
      <Dialog open={!!editComponentModal} onOpenChange={() => setEditComponentModal(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onOpenAutoFocus={(e)=>e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Edit Component</DialogTitle>
            <DialogDescription>Update component recipe and information</DialogDescription>
          </DialogHeader>
          {editComponentModal && (
            <ComponentForm
              mode="edit"
              initialData={editComponentModal}
              availableIngredients={locationIngredients.map((li) => ({
                id: li.ingredientId,
                name: li.name,
                is_processed: li.isProcessed,
              }))}
              availableContainers={containers.map((c)=>({id:c.id,name:c.name}))}
              componentTypes={componentTypes}
              onManageContainers={()=>{
                setEditComponentModal(null);
                setManageContainersModal(true);
              }}
              onSubmit={async (data)=>{
                try {
                  // Build component_data JSON
                  const compPayload: any = {
                    name: data.name,
                    franchise_id: 1, // TODO dynamic
                    component_type_id: data.component_type_id,
                    serving_weight: data.serving_weight,
                    in_container: data.stored_in_container,
                  }

                  let currentQtyGrams: number | null = null
                  let lowThreshGrams: number | null = null

                  if (data.stored_in_container) {
                    compPayload.container_id = data.container_id
                    compPayload.quantity_per_container = data.servings_per_container

                    const gramsPerContainer = (Number(data.servings_per_container) || 0) * (Number(data.serving_weight) || 0)
                    currentQtyGrams = (Number(data.current_quantity_containers) || 0) * gramsPerContainer
                    lowThreshGrams   = (Number(data.low_threshold_containers) || 0) * gramsPerContainer
                  } else {
                    currentQtyGrams = Number(data.current_quantity_grams) || 0
                    lowThreshGrams   = Number(data.low_threshold_grams) || 0
                  }

                  // embed these into component_data so backend function can access
                  compPayload.current_quantity = currentQtyGrams
                  compPayload.low_threshold = lowThreshGrams

                  const ingredientsPayload = data.ingredients.map((ing)=>({
                    ingredient_id: ing.ingredient_id,
                    grams_per_serving: ing.grams_per_serving,
                  }))

                  const rpcArgs = {
                    p_component_id: (editComponentModal as any).component_id ?? 0,
                    p_component_data: compPayload,
                    p_ingredients_data: ingredientsPayload,
                    p_location_id: activeLocationId,
                    p_is_stored_in_container: data.stored_in_container, // NEW param for updated RPC signature
                    p_quantity_per_container: data.servings_per_container ?? null,
                    p_current_quantity: currentQtyGrams,
                    p_low_threshold: lowThreshGrams,
                  }

                  console.log('update_component RPC payload →', rpcArgs)

                  const { error } = await supabase
                    .schema('staging')
                    .rpc('update_component', rpcArgs)
                  if (error) throw error

                  setEditComponentModal(null)
                  // refresh lists
                  refetchInventory()
                  router.refresh()
                } catch (err) {
                  console.error('Failed to update component', err)
                }
              }}
              onCancel={() => setEditComponentModal(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Manage Containers Modal */}
      <Dialog open={manageContainersModal} onOpenChange={() => setManageContainersModal(false)}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto" onOpenAutoFocus={(e)=>e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Manage Containers</DialogTitle>
            <DialogDescription>Create, edit, and delete container information</DialogDescription>
          </DialogHeader>

          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold">Container Management</h3>
            <Button className="bg-purple-600 hover:bg-purple-700 text-white" onClick={()=>setCreateContainerModal(true)}>
              <Plus className="h-4 w-4 mr-2" /> Add Container
            </Button>
          </div>

          {containers.length === 0 ? (
            <EmptyState
              icon={ContainerIcon}
              title="No containers found"
              description="Add containers to help with portion control and organization."
              actionText="Add First Container"
              onAction={() => { setManageContainersModal(false); setCreateContainerModal(true); }}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-1/2">Container Name</TableHead>
                  <TableHead className="w-1/4">Type</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {containers.map((c)=>(
                  <TableRow key={c.id} className="cursor-pointer hover:bg-purple-50" onClick={()=>setContainerDetailModal(c)}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell><Badge variant="outline">{c.type}</Badge></TableCell>
                    <TableCell className="text-right pr-2" onClick={(e)=>e.stopPropagation()}>
                      <div className="flex justify-end space-x-2">
                        <Button size="sm" variant="outline" onClick={()=>{ setEditContainerModal(c) }}>
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={()=> handleDeleteContainer(c.id, c.name)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DialogContent>
      </Dialog>

      {/* Category Management Modal */}
      <CategoryManagementModal 
        isOpen={categoryManagementModal}
        onClose={() => setCategoryManagementModal(false)}
        onCategoryChange={handleCategoryChange}
      />
    </motion.div>
  )
}

// New wrapper component with enhanced onboarding logic
export default function MenuManagement() {
  const router = useRouter();
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Get data for management display
  const {
    menuItemsList,
    categoriesList,
    componentsList,
    zorgoIngredients,
    loading,
    error,
  } = useMenuManagement();

  const {
    ingredientsList,
    componentsList: inventoryComponents,
    loading: inventoryLoading,
    error: inventoryError,
    refetch: refetchInventory,
  } = useLocationInventory(1);

  useEffect(() => {
    const checkOnboardingStatus = () => {
      // Check if menu onboarding is completed using localStorage (fallback)
      const localStorageCompleted = localStorage.getItem('zorgo_menu_onboarding_completed');
      
      // Check if franchise has actual menu data in the database
      const hasMenuItems = menuItemsList && menuItemsList.length > 0;
      const hasComponents = componentsList && componentsList.length > 0;
      const hasIngredients = ingredientsList && ingredientsList.length > 0;
      
      // Consider onboarding complete if:
      // 1. LocalStorage flag is set, OR
      // 2. Franchise has existing menu items and components/ingredients
      const isOnboardingComplete = localStorageCompleted || (hasMenuItems && (hasComponents || hasIngredients));
      
      if (!isOnboardingComplete && !loading && !inventoryLoading) {
        // Only redirect to onboarding if we're sure there's no data
        router.push('/menu/onboarding');
        return;
      }
      
      // If we have data or localStorage flag, allow access
      if (isOnboardingComplete) {
        setHasCompletedOnboarding(true);
        // Set localStorage flag if franchise has data but flag isn't set
        if (!localStorageCompleted && (hasMenuItems || hasComponents || hasIngredients)) {
          localStorage.setItem('zorgo_menu_onboarding_completed', 'true');
        }
      }
      
      setIsLoading(false);
    };

    // Wait for data to load before making onboarding decision
    if (!loading && !inventoryLoading) {
      checkOnboardingStatus();
    }
  }, [router, menuItemsList, componentsList, ingredientsList, loading, inventoryLoading]);

  // Show loading if still checking or data is loading
  if (isLoading) {
    return (
      <div className="p-4 flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading menu...</p>
        </div>
      </div>
    );
  }

  if (!hasCompletedOnboarding) {
    return null; // Will redirect to onboarding
  }

  return <MenuManagementComponent />;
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
  availableTypes,
  onSubmit,
  onCancel,
}: {
  mode: "create" | "edit"
  initialData?: any
  availableTypes: { id: number; name: string }[]
  onSubmit: (data: any) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initialData?.name || "")
  const [typeId, setTypeId] = useState<number | null>(initialData?.container_type_id ?? null)
  const [notes, setNotes] = useState(initialData?.notes || "")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      id: initialData?.id,
      name,
      container_type_id: typeId,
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

      <div>
        <Label htmlFor="container-type">Container Type</Label>
        <Select value={typeId?.toString() ?? ""} onValueChange={(val)=>setTypeId(Number(val))}>
          <SelectTrigger>
            <SelectValue placeholder="Select container type" />
          </SelectTrigger>
          <SelectContent>
            {availableTypes.map((t)=>(
              <SelectItem key={t.id} value={t.id.toString()}>{t.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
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
        <Button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white" disabled={!name || !typeId}>
          {mode === "create" ? "Add Container" : "Update Container"}
        </Button>
      </div>
    </form>
  )
}

