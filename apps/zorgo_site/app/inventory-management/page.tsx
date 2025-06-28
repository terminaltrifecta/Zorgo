"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import {
  Search,
  MoreHorizontal,
  X,
  TrendingUp,
  Package,
  AlertTriangle,
  Plus,
  Minus,
  Building2,
  Layers,
  Beaker,
  Users,
  ChefHat,
  History,
  ShoppingCart,
  Scale,
  ContainerIcon,
  Menu,
  Settings,
  Edit,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { ComponentManagement as ComponentManagementComponent } from "@/components/component-management"
import { TransactionHistory as TransactionHistoryComponent } from "@/components/transaction-history"
import Sidebar from "@/components/sidebar"
import { motion } from "framer-motion"

// Mock data interfaces
interface LocationIngredient {
  id: number
  ingredient: {
    id: number
    zorgo_ingredient: { name: string }
    is_processed: boolean
  }
  current_quantity: number
  low_threshold: number
}

interface LocationComponent {
  id: number
  component: {
    id: number
    name: string
    component_type: { type_name: string }
    serving_weight: number
  }
  current_quantity: number
  low_threshold: number
}

interface MenuItem {
  id: number
  name: string
  price: number
  category?: { name: string }
}

interface Modification {
  id: number
  name: string
  price: number
  component_id?: number
  quantity_servings_changed: number
}

interface CartItem {
  id: number
  name: string
  quantity: number
  unit: string
  estimatedCost: number
  supplier?: string
}

// Mock data
const mockLocationIngredients: LocationIngredient[] = [
  {
    id: 1,
    ingredient: { id: 1, zorgo_ingredient: { name: "Tomatoes" }, is_processed: false },
    current_quantity: 2000,
    low_threshold: 500,
  },
  {
    id: 2,
    ingredient: { id: 2, zorgo_ingredient: { name: "Onions" }, is_processed: false },
    current_quantity: 300,
    low_threshold: 500,
  },
  {
    id: 3,
    ingredient: { id: 3, zorgo_ingredient: { name: "Ground Beef" }, is_processed: false },
    current_quantity: 800,
    low_threshold: 1000,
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
    },
    current_quantity: 12.5,
    low_threshold: 5.0,
  },
  {
    id: 2,
    component: {
      id: 2,
      name: "House Salad Mix",
      component_type: { type_name: "Vegetable" },
      serving_weight: 150,
    },
    current_quantity: 3.2,
    low_threshold: 8.0,
  },
]

const mockMenuItems: MenuItem[] = [
  { id: 1, name: "Margherita Pizza", price: 12.99, category: { name: "Pizza" } },
  { id: 2, name: "Caesar Salad", price: 8.99, category: { name: "Salads" } },
]

const mockModifications: Modification[] = [
  { id: 1, name: "Extra Cheese", price: 2.0, component_id: 5, quantity_servings_changed: 0.5 },
  { id: 2, name: "No Onions", price: 0.0, component_id: 2, quantity_servings_changed: -1.0 },
]

const cogsData = [
  { date: "Jun 18", cogs: 28.5, revenue: 850 },
  { date: "Jun 19", cogs: 32.1, revenue: 920 },
  { date: "Jun 20", cogs: 25.8, revenue: 780 },
  { date: "Jun 21", cogs: 35.2, revenue: 1050 },
  { date: "Jun 22", cogs: 30.7, revenue: 890 },
]

const mockTransactions = [
  {
    id: 1,
    ingredient_name: "Tomatoes",
    type: "RECEIVE",
    quantity: 2000.0,
    cost: 50.0,
    supplier: "Fresh Farm Co",
    date: new Date("2024-06-22T10:30:00"),
    user: "John Doe",
  },
  {
    id: 2,
    ingredient_name: "Marinara Sauce",
    type: "PREP",
    quantity: 5.0,
    reason: "Daily prep batch",
    date: new Date("2024-06-22T14:20:00"),
    user: "Chef Mike",
  },
  {
    id: 3,
    ingredient_name: "Ground Beef",
    type: "WASTE",
    quantity: -200.0,
    reason: "Spoilage - past expiration",
    date: new Date("2024-06-21T16:45:00"),
    user: "John Doe",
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

function InventoryDashboard() {
  const [searchTerm, setSearchTerm] = useState("")
  const [filterLowStock, setFilterLowStock] = useState(false)
  const [expandedRow, setExpandedRow] = useState<number | null>(null)
  const [receiveStockModal, setReceiveStockModal] = useState<LocationIngredient | null>(null)
  const [wasteModal, setWasteModal] = useState<LocationIngredient | null>(null)
  const [prepModal, setPrepModal] = useState<LocationComponent | null>(null)

  const [showPrediction, setShowPrediction] = useState(false)

  // Enhanced state management
  const [viewMode, setViewMode] = useState<"ingredients" | "components" | "items" | "modifications">("ingredients")
  const [ingredientTypeFilter, setIngredientTypeFilter] = useState<"all" | "raw" | "processed">("all")
  const [categoryFilter, setCategoryFilter] = useState<string>("all")

  const [locationIngredients, setLocationIngredients] = useState<LocationIngredient[]>(mockLocationIngredients)
  const [locationComponents, setLocationComponents] = useState<LocationComponent[]>(mockLocationComponents)
  const [menuItems, setMenuItems] = useState<MenuItem[]>(mockMenuItems)
  const [modifications, setModifications] = useState<Modification[]>(mockModifications)

  const [componentModal, setComponentModal] = useState(false)
  const [transactionModal, setTransactionModal] = useState(false)
  const [containerModal, setContainerModal] = useState(false)
  const [menuItemModal, setMenuItemModal] = useState(false)
  const [modificationModal, setModificationModal] = useState(false)

  // Cart state
  const [cart, setCart] = useState<CartItem[]>([])
  const [cartOpen, setCartOpen] = useState(false)

  // Calculate KPIs
  const lowStockIngredients = locationIngredients.filter((item) => item.current_quantity <= item.low_threshold)
  const lowStockComponents = locationComponents.filter((item) => item.current_quantity <= item.low_threshold)
  const totalLowStock = lowStockIngredients.length + lowStockComponents.length

  const totalIngredientWeight = locationIngredients.reduce((sum, item) => sum + item.current_quantity, 0)
  const totalComponentServings = locationComponents.reduce((sum, item) => sum + item.current_quantity, 0)

  const handleKPIClick = (type: string) => {
    switch (type) {
      case "lowStock":
        setFilterLowStock(true)
        setSearchTerm("")
        setViewMode("ingredients")
        break
      case "containers":
        setContainerModal(true)
        break
      case "menuItems":
        setMenuItemModal(true)
        break
    }
  }

  const clearFilter = () => {
    setFilterLowStock(false)
    setSearchTerm("")
    setIngredientTypeFilter("all")
    setCategoryFilter("all")
  }

  const handleRowClick = (itemId: number) => {
    setExpandedRow(expandedRow === itemId ? null : itemId)
  }

  const handleReceiveStock = (ingredient: LocationIngredient, quantityGrams: number, cost: number) => {
    setLocationIngredients(
      locationIngredients.map((item) =>
        item.id === ingredient.id ? { ...item, current_quantity: item.current_quantity + quantityGrams } : item,
      ),
    )
    setReceiveStockModal(null)
  }

  const handleLogWaste = (ingredient: LocationIngredient, quantityGrams: number, reason: string) => {
    setLocationIngredients(
      locationIngredients.map((item) =>
        item.id === ingredient.id
          ? { ...item, current_quantity: Math.max(0, item.current_quantity - quantityGrams) }
          : item,
      ),
    )
    setWasteModal(null)
  }

  const handlePrepComponent = (component: LocationComponent, servings: number) => {
    setLocationComponents(
      locationComponents.map((item) =>
        item.id === component.id ? { ...item, current_quantity: item.current_quantity + servings } : item,
      ),
    )
    setPrepModal(null)
  }

  const handleAddToOrder = (ingredient: LocationIngredient) => {
    const existingItem = cart.find((item) => item.id === ingredient.id)
    const suggestedQuantity = Math.max(ingredient.low_threshold * 2 - ingredient.current_quantity, 1000) // Suggest enough to get above threshold
    const estimatedCost = (suggestedQuantity / 1000) * 2.5 // $2.50 per kg estimate

    if (existingItem) {
      setCart(
        cart.map((item) =>
          item.id === ingredient.id ? { ...item, quantity: item.quantity + suggestedQuantity } : item,
        ),
      )
    } else {
      const newCartItem: CartItem = {
        id: ingredient.id,
        name: ingredient.ingredient.zorgo_ingredient.name,
        quantity: suggestedQuantity,
        unit: "g",
        estimatedCost: estimatedCost,
        supplier: "Fresh Farm Co", // Default supplier
      }
      setCart([...cart, newCartItem])
    }

    // Show cart when item is added
    setCartOpen(true)
  }

  const handleViewRecipe = (component: LocationComponent) => {
    // Mock view recipe functionality
    alert(`Viewing recipe for ${component.component.name}`)
  }

  const removeFromCart = (itemId: number) => {
    setCart(cart.filter((item) => item.id !== itemId))
  }

  const updateCartQuantity = (itemId: number, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeFromCart(itemId)
      return
    }
    setCart(
      cart.map((item) =>
        item.id === itemId ? { ...item, quantity: newQuantity, estimatedCost: (newQuantity / 1000) * 2.5 } : item,
      ),
    )
  }

  const getTotalCartCost = () => {
    return cart.reduce((sum, item) => sum + item.estimatedCost, 0)
  }

  const formatWeight = (grams: number) => {
    if (grams >= 1000) {
      return `${(grams / 1000).toFixed(1)}kg`
    }
    return `${grams.toFixed(0)}g`
  }

  // Filter data
  const filteredIngredients = locationIngredients.filter((item) => {
    const matchesSearch = item.ingredient.zorgo_ingredient.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesLowStock = filterLowStock ? item.current_quantity <= item.low_threshold : true
    const matchesType =
      ingredientTypeFilter === "all"
        ? true
        : ingredientTypeFilter === "raw"
          ? !item.ingredient.is_processed
          : ingredientTypeFilter === "processed"
            ? item.ingredient.is_processed
            : true
    return matchesSearch && matchesLowStock && matchesType
  })

  const filteredComponents = locationComponents.filter((item) => {
    const matchesSearch = item.component.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesLowStock = filterLowStock ? item.current_quantity <= item.low_threshold : true
    const matchesCategory = categoryFilter === "all" ? true : item.component.component_type.type_name === categoryFilter
    return matchesSearch && matchesLowStock && matchesCategory
  })

  const filteredMenuItems = menuItems.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategory = categoryFilter === "all" ? true : item.category?.name === categoryFilter
    return matchesSearch && matchesCategory
  })

  const filteredModifications = modifications.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  })

  const getCategoryOptions = () => {
    switch (viewMode) {
      case "components":
        return [
          { value: "Sauce", label: "Sauce" },
          { value: "Protein", label: "Protein" },
          { value: "Vegetable", label: "Vegetable" },
          { value: "Grain", label: "Grain" },
          { value: "Dairy", label: "Dairy" },
        ]
      case "items":
        return [
          { value: "Pizza", label: "Pizza" },
          { value: "Salads", label: "Salads" },
          { value: "Appetizers", label: "Appetizers" },
          { value: "Entrees", label: "Entrees" },
        ]
      default:
        return []
    }
  }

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
              <h1 className="text-3xl font-bold text-gray-900">Inventory Management</h1>
              <p className="text-gray-600 mt-1">Track and manage your current inventory levels across all locations.</p>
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
              <Select defaultValue="last-week">
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="last-week">Last Week</SelectItem>
                  <SelectItem value="last-month">Last Month</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </motion.div>

        {/* KPI Cards */}
        <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card
            className="cursor-pointer hover:shadow-lg transition-all duration-200 border-l-4 border-l-red-500"
            onClick={() => handleKPIClick("lowStock")}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-medium">Low Stock Items</CardTitle>
              <AlertTriangle className="h-5 w-5 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600 mb-1">{totalLowStock}</div>
              <p className="text-xs text-gray-600">
                {lowStockIngredients.length} ingredients, {lowStockComponents.length} components
              </p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-gray-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-medium">Total Inventory</CardTitle>
              <Scale className="h-5 w-5 text-gray-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900 mb-1">{formatWeight(totalIngredientWeight)}</div>
              <p className="text-xs text-gray-600">{locationIngredients.length} ingredients</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-gray-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-medium">Ready Servings</CardTitle>
              <Users className="h-5 w-5 text-gray-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900 mb-1">{totalComponentServings.toFixed(0)}</div>
              <p className="text-xs text-gray-600">{locationComponents.length} components prepped</p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Management Actions */}
        <motion.div variants={itemVariants} className="mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">{/* Empty space for consistency */}</div>

            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                className="border-gray-200 hover:bg-gray-50 bg-transparent"
                onClick={() => setTransactionModal(true)}
              >
                <History className="h-4 w-4 mr-2" />
                History
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Search and Filter */}
        <motion.div variants={itemVariants} className="mb-8">
          <div className="flex items-center space-x-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search ingredients, components, items, and modifications"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 focus:border-purple-300 focus:ring-purple-200"
              />
            </div>

            {viewMode === "ingredients" && (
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
            )}

            {(viewMode === "components" || viewMode === "items") && (
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {getCategoryOptions().map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {(filterLowStock || ingredientTypeFilter !== "all" || categoryFilter !== "all") && (
              <Button variant="outline" onClick={clearFilter} className="flex items-center space-x-2 bg-transparent">
                <X className="h-4 w-4" />
                <span>Clear Filters</span>
              </Button>
            )}
          </div>
        </motion.div>

        {/* Tabbed Interface */}
        <motion.div variants={itemVariants}>
          <Tabs
            value={viewMode}
            onValueChange={(value: string) => setViewMode(value as "ingredients" | "components" | "items" | "modifications")}
            className="mb-8"
          >
            <TabsList className="grid w-full grid-cols-4">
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
            </TabsList>

            <TabsContent value="ingredients">
              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-1/4">Ingredient</TableHead>
                      <TableHead className="w-1/6">Type</TableHead>
                      <TableHead className="w-1/6">Current Stock</TableHead>
                      <TableHead className="w-1/6">Threshold</TableHead>
                      <TableHead className="w-1/6">Status</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredIngredients.map((item) => (
                      <TableRow
                        key={item.id}
                        className="cursor-pointer hover:bg-purple-50 transition-colors"
                        onClick={() => handleRowClick(item.id)}
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center space-x-3">
                            <span className="text-base">{item.ingredient.zorgo_ingredient.name}</span>
                            {item.current_quantity <= item.low_threshold && (
                              <Badge variant="destructive" className="text-xs">
                                Low Stock
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={item.ingredient.is_processed ? "secondary" : "outline"}
                            className="flex items-center space-x-1 w-fit"
                          >
                            {item.ingredient.is_processed ? (
                              <Beaker className="h-3 w-3" />
                            ) : (
                              <Package className="h-3 w-3" />
                            )}
                            <span>{item.ingredient.is_processed ? "Processed" : "Raw"}</span>
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span
                            className={`text-base font-medium ${item.current_quantity <= item.low_threshold ? "text-red-600" : "text-gray-900"}`}
                          >
                            {formatWeight(item.current_quantity)}
                          </span>
                        </TableCell>
                        <TableCell className="text-gray-600">{formatWeight(item.low_threshold)}</TableCell>
                        <TableCell>
                          {item.current_quantity <= item.low_threshold ? (
                            <Badge variant="destructive">Low Stock</Badge>
                          ) : item.current_quantity <= item.low_threshold * 2 ? (
                            <Badge variant="outline" className="border-red-300 text-red-600">
                              Running Low
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-gray-300 text-gray-600">
                              In Stock
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setReceiveStockModal(item)
                                }}
                              >
                                <Package className="mr-2 h-4 w-4" />
                                Receive Stock
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setWasteModal(item)
                                }}
                              >
                                <Minus className="mr-2 h-4 w-4" />
                                Log Waste
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleAddToOrder(item)
                                }}
                              >
                                <ShoppingCart className="mr-2 h-4 w-4" />
                                Add to Order
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </TabsContent>

            <TabsContent value="components">
              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-1/4">Component</TableHead>
                      <TableHead className="w-1/6">Type</TableHead>
                      <TableHead className="w-1/6">Current Stock</TableHead>
                      <TableHead className="w-1/6">Serving Weight</TableHead>
                      <TableHead className="w-1/6">Status</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredComponents.map((item) => (
                      <TableRow
                        key={item.id}
                        className="cursor-pointer hover:bg-purple-50 transition-colors"
                        onClick={() => handleRowClick(item.id)}
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center space-x-3">
                            <span className="text-base">{item.component.name}</span>
                            {item.current_quantity <= item.low_threshold && (
                              <Badge variant="destructive" className="text-xs">
                                Low Stock
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{item.component.component_type.type_name}</Badge>
                        </TableCell>
                        <TableCell>
                          <span
                            className={`text-base font-medium ${item.current_quantity <= item.low_threshold ? "text-red-600" : "text-gray-900"}`}
                          >
                            {item.current_quantity.toFixed(1)} servings
                          </span>
                        </TableCell>
                        <TableCell className="text-gray-600">
                          {formatWeight(item.component.serving_weight)} per serving
                        </TableCell>
                        <TableCell>
                          {item.current_quantity <= item.low_threshold ? (
                            <Badge variant="destructive">Low Stock</Badge>
                          ) : (
                            <Badge variant="outline" className="border-gray-300 text-gray-600">
                              In Stock
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setPrepModal(item)
                                }}
                              >
                                <ChefHat className="mr-2 h-4 w-4" />
                                Prep Component
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleViewRecipe(item)
                                }}
                              >
                                <Package className="mr-2 h-4 w-4" />
                                View Recipe
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </TabsContent>

            <TabsContent value="items">
              <Card>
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
                      <TableRow key={item.id} className="cursor-pointer hover:bg-purple-50 transition-colors">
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
                          <span className="text-sm text-gray-600">2 components</span>
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem>
                                <Package className="mr-2 h-4 w-4" />
                                View Components
                              </DropdownMenuItem>
                              <DropdownMenuItem>
                                <Plus className="mr-2 h-4 w-4" />
                                Manage Modifications
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </TabsContent>

            <TabsContent value="modifications">
              <Card>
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
                      <TableRow key={item.id} className="cursor-pointer hover:bg-purple-50 transition-colors">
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
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem>
                                <Edit className="mr-2 h-4 w-4" />
                                Edit Modification
                              </DropdownMenuItem>
                              <DropdownMenuItem>
                                <Minus className="mr-2 h-4 w-4" />
                                Disable Modification
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </TabsContent>
          </Tabs>
        </motion.div>

        {/* Recent Activity */}
        <motion.div variants={itemVariants} className="mb-8">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl">Recent Activity</CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setTransactionModal(true)}
                  className="hover:bg-purple-50 hover:border-purple-300"
                >
                  View All
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {mockTransactions.slice(0, 3).map((transaction) => (
                  <div
                    key={transaction.id}
                    className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center space-x-4">
                      <div
                        className={`p-3 rounded-full ${
                          transaction.type === "RECEIVE"
                            ? "bg-gray-100"
                            : transaction.type === "PREP"
                              ? "bg-purple-100"
                              : "bg-red-100"
                        }`}
                      >
                        {transaction.type === "RECEIVE" ? (
                          <Package className="h-5 w-5 text-gray-600" />
                        ) : transaction.type === "PREP" ? (
                          <ChefHat className="h-5 w-5 text-purple-600" />
                        ) : (
                          <AlertTriangle className="h-5 w-5 text-red-600" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-base">{transaction.ingredient_name}</p>
                        <p className="text-sm text-gray-600">
                          {transaction.type === "RECEIVE"
                            ? `Received from ${transaction.supplier}`
                            : transaction.reason || "Used in prep"}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p
                        className={`font-medium text-base ${transaction.quantity > 0 ? "text-gray-900" : "text-red-600"}`}
                      >
                        {transaction.quantity > 0 ? "+" : ""}
                        {transaction.type === "PREP"
                          ? `${transaction.quantity} servings`
                          : formatWeight(Math.abs(transaction.quantity))}
                      </p>
                      <p className="text-sm text-gray-500">{transaction.date.toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* COGS Trends */}
        <motion.div variants={itemVariants} className="mb-8">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-xl">Cost of Goods Sold (COGS) Trends</CardTitle>
                  <p className="text-sm text-gray-600 mt-1">Track COGS as percentage of revenue over time</p>
                </div>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowPrediction(!showPrediction)}
                    className="flex items-center space-x-1 hover:bg-purple-50 hover:border-purple-300"
                  >
                    <TrendingUp className="h-4 w-4" />
                    <span>{showPrediction ? "Hide" : "Show"} Prediction</span>
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={cogsData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip
                      formatter={(value, name) => [
                        name === "cogsPercentage" ? `${value}%` : `$${value}`,
                        name === "cogsPercentage" ? "COGS %" : "Revenue",
                      ]}
                    />
                    <Line
                      type="monotone"
                      dataKey={(data) => ((data.cogs / data.revenue) * 100).toFixed(1)}
                      stroke="#8b5cf6"
                      strokeWidth={3}
                      name="cogsPercentage"
                    />
                    {showPrediction && (
                      <Line
                        type="monotone"
                        dataKey={(data) => ((data.cogs / data.revenue) * 100).toFixed(1)}
                        stroke="#8b5cf6"
                        strokeWidth={3}
                        strokeDasharray="5 5"
                        data={[
                          ...cogsData,
                          { date: "Jun 23", cogs: 33.2, revenue: 950 },
                          { date: "Jun 24", cogs: 29.8, revenue: 880 },
                          { date: "Jun 25", cogs: 31.5, revenue: 920 },
                        ]}
                        name="predicted"
                      />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Cart Modal */}
      <Dialog open={cartOpen} onOpenChange={setCartOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <ShoppingCart className="h-5 w-5" />
              <span>Order Cart</span>
            </DialogTitle>
            <DialogDescription>Review and manage your supplier order</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {cart.length === 0 ? (
              <div className="text-center py-8">
                <ShoppingCart className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">Your cart is empty</p>
                <p className="text-sm text-gray-500">Add items from the inventory to create an order</p>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {cart.map((item) => (
                    <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex-1">
                        <h4 className="font-medium">{item.name}</h4>
                        <p className="text-sm text-gray-600">Supplier: {item.supplier}</p>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateCartQuantity(item.id, item.quantity - 500)}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="text-sm font-medium w-16 text-center">{formatWeight(item.quantity)}</span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateCartQuantity(item.id, item.quantity + 500)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                        <div className="text-right w-20">
                          <p className="font-medium">${item.estimatedCost.toFixed(2)}</p>
                        </div>
                        <Button size="sm" variant="ghost" onClick={() => removeFromCart(item.id)}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="border-t pt-4">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-lg font-semibold">Total Estimated Cost:</span>
                    <span className="text-lg font-bold text-purple-600">${getTotalCartCost().toFixed(2)}</span>
                  </div>
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      className="flex-1 bg-transparent"
                      onClick={() => {
                        setCart([])
                        setCartOpen(false)
                      }}
                    >
                      Clear Cart
                    </Button>
                    <Button
                      className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
                      onClick={() => {
                        alert(`Order placed for ${cart.length} items totaling $${getTotalCartCost().toFixed(2)}`)
                        setCart([])
                        setCartOpen(false)
                      }}
                    >
                      Place Order
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modals */}
      {receiveStockModal && (
        <Dialog open={!!receiveStockModal} onOpenChange={() => setReceiveStockModal(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Receive Stock - {receiveStockModal.ingredient.zorgo_ingredient.name}</DialogTitle>
              <DialogDescription>Add new inventory to your stock levels</DialogDescription>
            </DialogHeader>
            <ReceiveStockForm
              ingredient={receiveStockModal}
              onSubmit={handleReceiveStock}
              onCancel={() => setReceiveStockModal(null)}
            />
          </DialogContent>
        </Dialog>
      )}

      {wasteModal && (
        <Dialog open={!!wasteModal} onOpenChange={() => setWasteModal(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Log Waste - {wasteModal.ingredient.zorgo_ingredient.name}</DialogTitle>
              <DialogDescription>Record wasted inventory for tracking purposes</DialogDescription>
            </DialogHeader>
            <LogWasteForm ingredient={wasteModal} onSubmit={handleLogWaste} onCancel={() => setWasteModal(null)} />
          </DialogContent>
        </Dialog>
      )}

      {prepModal && (
        <Dialog open={!!prepModal} onOpenChange={() => setPrepModal(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Prep Component - {prepModal.component.name}</DialogTitle>
              <DialogDescription>How many servings would you like to prepare?</DialogDescription>
            </DialogHeader>
            <PrepComponentForm
              component={prepModal}
              onSubmit={handlePrepComponent}
              onCancel={() => setPrepModal(null)}
            />
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={componentModal} onOpenChange={setComponentModal}>
        <DialogContent className="max-w-6xl">
          <DialogHeader>
            <DialogTitle>Component Management</DialogTitle>
            <DialogDescription>Manage your prepared components and recipes</DialogDescription>
          </DialogHeader>
          <ComponentManagementComponent onClose={() => setComponentModal(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={transactionModal} onOpenChange={setTransactionModal}>
        <DialogContent className="max-w-6xl">
          <DialogHeader>
            <DialogTitle>Transaction History</DialogTitle>
            <DialogDescription>View and analyze all inventory transactions</DialogDescription>
          </DialogHeader>
          <TransactionHistoryComponent onClose={() => setTransactionModal(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={containerModal} onOpenChange={setContainerModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Container Management</DialogTitle>
            <DialogDescription>Manage containers for portion control</DialogDescription>
          </DialogHeader>
          <ContainerManagement onClose={() => setContainerModal(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={menuItemModal} onOpenChange={setMenuItemModal}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Menu Item Management</DialogTitle>
            <DialogDescription>Manage your menu items and their components</DialogDescription>
          </DialogHeader>
          <MenuItemManagement onClose={() => setMenuItemModal(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={modificationModal} onOpenChange={setModificationModal}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Modification Management</DialogTitle>
            <DialogDescription>Manage modifications for menu items</DialogDescription>
          </DialogHeader>
          <ModificationManagement onClose={() => setModificationModal(false)} />
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}

// Component Forms and Views
function ReceiveStockForm({
  ingredient,
  onSubmit,
  onCancel,
}: {
  ingredient: LocationIngredient
  onSubmit: (ingredient: LocationIngredient, quantityGrams: number, cost: number) => void
  onCancel: () => void
}) {
  const [quantity, setQuantity] = useState("")
  const [unit, setUnit] = useState("kg")
  const [cost, setCost] = useState("")
  const [supplier, setSupplier] = useState("")
  const [expirationDate, setExpirationDate] = useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const quantityInGrams = unit === "kg" ? Number.parseFloat(quantity) * 1000 : Number.parseFloat(quantity)
    onSubmit(ingredient, quantityInGrams, Number.parseFloat(cost))
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="quantity">Quantity Received</Label>
          <Input
            id="quantity"
            type="number"
            step="0.1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Enter quantity"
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
              <SelectItem value="kg">Kilograms (kg)</SelectItem>
              <SelectItem value="g">Grams (g)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="cost">Total Cost</Label>
        <Input
          id="cost"
          type="number"
          step="0.01"
          value={cost}
          onChange={(e) => setCost(e.target.value)}
          placeholder="Enter total cost"
          required
        />
      </div>

      <div>
        <Label htmlFor="supplier">Supplier</Label>
        <Select value={supplier} onValueChange={setSupplier}>
          <SelectTrigger>
            <SelectValue placeholder="Select supplier" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Fresh Farm Co">Fresh Farm Co</SelectItem>
            <SelectItem value="Valley Produce">Valley Produce</SelectItem>
            <SelectItem value="Prime Meats Ltd">Prime Meats Ltd</SelectItem>
            <SelectItem value="Dairy Fresh">Dairy Fresh</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label htmlFor="expiration">Expiration Date (Optional)</Label>
        <Input id="expiration" type="date" value={expirationDate} onChange={(e) => setExpirationDate(e.target.value)} />
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white">
          Add to Stock
        </Button>
      </div>
    </form>
  )
}

function LogWasteForm({
  ingredient,
  onSubmit,
  onCancel,
}: {
  ingredient: LocationIngredient
  onSubmit: (ingredient: LocationIngredient, quantityGrams: number, reason: string) => void
  onCancel: () => void
}) {
  const [quantity, setQuantity] = useState("")
  const [unit, setUnit] = useState("g")
  const [reason, setReason] = useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const quantityInGrams = unit === "kg" ? Number.parseFloat(quantity) * 1000 : Number.parseFloat(quantity)
    onSubmit(ingredient, quantityInGrams, reason)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="waste-quantity">Quantity Wasted</Label>
          <Input
            id="waste-quantity"
            type="number"
            step="0.1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Enter quantity wasted"
            required
          />
        </div>
        <div>
          <Label htmlFor="waste-unit">Unit</Label>
          <Select value={unit} onValueChange={setUnit}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="kg">Kilograms (kg)</SelectItem>
              <SelectItem value="g">Grams (g)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="reason">Reason</Label>
        <Select value={reason} onValueChange={setReason} required>
          <SelectTrigger>
            <SelectValue placeholder="Select reason" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="spoilage">Spoilage</SelectItem>
            <SelectItem value="prep-error">Prep Error</SelectItem>
            <SelectItem value="dropped">Dropped</SelectItem>
            <SelectItem value="contamination">Contamination</SelectItem>
            <SelectItem value="other">Other</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="destructive">
          Log Waste
        </Button>
      </div>
    </form>
  )
}

function PrepComponentForm({
  component,
  onSubmit,
  onCancel,
}: {
  component: LocationComponent
  onSubmit: (component: LocationComponent, servings: number) => void
  onCancel: () => void
}) {
  const [servings, setServings] = useState("1")
  const [containerId, setContainerId] = useState("")
  const [notes, setNotes] = useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(component, Number.parseFloat(servings))
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="prep-servings">Number of Servings to Prep</Label>
        <Input
          id="prep-servings"
          type="number"
          step="0.1"
          value={servings}
          onChange={(e) => setServings(e.target.value)}
          placeholder="1"
          required
        />
      </div>

      <div>
        <Label htmlFor="container">Container (Optional)</Label>
        <Select value={containerId} onValueChange={setContainerId}>
          <SelectTrigger>
            <SelectValue placeholder="Select container" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">Large Prep Bowl</SelectItem>
            <SelectItem value="2">Medium Container</SelectItem>
            <SelectItem value="3">Small Container</SelectItem>
          </SelectContent>
        </Select>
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
        <Button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white">
          Start Prep
        </Button>
      </div>
    </form>
  )
}

// Placeholder components for modals
function ContainerManagement({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-4">
      <div className="text-center py-8">
        <ContainerIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900">Container Management</h3>
        <p className="text-gray-600">Manage containers for portion control and prep batches</p>
      </div>
      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  )
}

function MenuItemManagement({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-4">
      <div className="text-center py-8">
        <Menu className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900">Menu Item Management</h3>
        <p className="text-gray-600">Manage your menu items, components, and modifications</p>
      </div>
      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  )
}

function ModificationManagement({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-4">
      <div className="text-center py-8">
        <Settings className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900">Modification Management</h3>
        <p className="text-gray-600">Create and manage modifications for menu items</p>
      </div>
      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  )
}

// New wrapper component with onboarding logic
export default function InventoryManagement() {
  const router = useRouter();
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if user has completed onboarding
    const onboardingCompleted = localStorage.getItem('zorgo_onboarding_completed');
    
    if (!onboardingCompleted) {
      // Redirect to onboarding if not completed
      router.push('/onboarding');
      return;
    }
    
    setHasCompletedOnboarding(true);
    setIsLoading(false);
  }, [router]);

  if (isLoading) {
    return (
      <Sidebar>
        <div className="p-4 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading...</p>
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
      <InventoryDashboard />
    </Sidebar>
  );
}
