"use client"

import React from "react"
import { useState, useRef } from "react"
import { motion } from "framer-motion"

import {
  Search,
  MoreHorizontal,
  X,
  Plus,
  Minus,
  Building2,
  History,
  ShoppingCart,
  Edit,
  Phone,
  Mail,
  MapPin,
  DollarSign,
  Truck,
  Clock,
  ChevronDown,
  Trash2,
  AlertTriangle,
  CheckCircle,
  Printer,
  Calendar,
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
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import Sidebar from "@/components/sidebar"

// Mock data interfaces
interface CartItem {
  id: number
  name: string
  quantity: number
  unit: string
  estimatedCost: number
  supplier?: string
}

interface OrderItem {
  ingredientId: number
  name: string
  quantity: number
  unit: string
  pricePerUnit: number
  total: number
}

interface Order {
  id: number
  supplier: string
  status: "waiting_to_be_placed" | "scheduled_order" | "pending" | "completed"
  items: OrderItem[]
  total: number
  orderDate: Date
  notes?: string
}

interface Supplier {
  id: number
  name: string
  email?: string
  phone?: string
  location: string
  totalOrders: number
  categories: string[]
}

interface SupplierIngredient {
  id: number
  name: string
  category: string
  pricePerUnit: number
  unit: string
  description?: string
}

// Available categories
const availableCategories = [
  "Vegetables",
  "Fruits",
  "Herbs",
  "Meat",
  "Poultry",
  "Seafood",
  "Dairy",
  "Eggs",
  "Grains",
  "Spices",
]

// Mock supplier ingredients
const mockSupplierIngredients: Record<number, SupplierIngredient[]> = {
  1: [
    // Fresh Farm Co
    {
      id: 1,
      name: "Tomatoes",
      category: "Vegetables",
      pricePerUnit: 3.5,
      unit: "kg",
      description: "Fresh Roma tomatoes",
    },
    {
      id: 2,
      name: "Onions",
      category: "Vegetables",
      pricePerUnit: 2.25,
      unit: "kg",
      description: "Yellow onions",
    },
    {
      id: 3,
      name: "Lettuce",
      category: "Vegetables",
      pricePerUnit: 4.0,
      unit: "kg",
      description: "Fresh iceberg lettuce",
    },
    {
      id: 4,
      name: "Carrots",
      category: "Vegetables",
      pricePerUnit: 2.8,
      unit: "kg",
      description: "Fresh carrots",
    },
    {
      id: 5,
      name: "Basil",
      category: "Herbs",
      pricePerUnit: 12.0,
      unit: "kg",
      description: "Fresh basil leaves",
    },
  ],
  2: [
    // Valley Produce
    {
      id: 6,
      name: "Bell Peppers",
      category: "Vegetables",
      pricePerUnit: 5.5,
      unit: "kg",
      description: "Mixed bell peppers",
    },
    {
      id: 7,
      name: "Mushrooms",
      category: "Vegetables",
      pricePerUnit: 8.0,
      unit: "kg",
      description: "Button mushrooms",
    },
    {
      id: 8,
      name: "Milk",
      category: "Dairy",
      pricePerUnit: 1.2,
      unit: "L",
      description: "Whole milk",
    },
    {
      id: 9,
      name: "Cheese",
      category: "Dairy",
      pricePerUnit: 15.0,
      unit: "kg",
      description: "Mozzarella cheese",
    },
  ],
  3: [
    // Prime Meats Ltd
    {
      id: 10,
      name: "Ground Beef",
      category: "Meat",
      pricePerUnit: 12.0,
      unit: "kg",
      description: "80/20 ground beef",
    },
    {
      id: 11,
      name: "Chicken Breast",
      category: "Poultry",
      pricePerUnit: 8.5,
      unit: "kg",
      description: "Boneless chicken breast",
    },
    {
      id: 12,
      name: "Salmon",
      category: "Seafood",
      pricePerUnit: 25.0,
      unit: "kg",
      description: "Fresh Atlantic salmon",
    },
  ],
  4: [
    // Dairy Fresh
    {
      id: 13,
      name: "Butter",
      category: "Dairy",
      pricePerUnit: 6.0,
      unit: "kg",
      description: "Unsalted butter",
    },
    {
      id: 14,
      name: "Eggs",
      category: "Eggs",
      pricePerUnit: 0.25,
      unit: "piece",
      description: "Large eggs",
    },
    {
      id: 15,
      name: "Cream",
      category: "Dairy",
      pricePerUnit: 4.5,
      unit: "L",
      description: "Heavy cream",
    },
  ],
}

// Mock data - Updated with new statuses
const mockOrders: Order[] = []

const mockSuppliers: Supplier[] = [
  {
    id: 1,
    name: "Fresh Farm Co",
    email: "orders@freshfarm.com",
    phone: "555-0123",
    location: "Farmville",
    totalOrders: 45,
    categories: ["Vegetables", "Fruits", "Herbs"],
  },
  {
    id: 2,
    name: "Valley Produce",
    email: "sales@valleyproduce.com",
    phone: "555-0456",
    location: "Valley City",
    totalOrders: 32,
    categories: ["Vegetables", "Dairy"],
  },
  {
    id: 3,
    name: "Prime Meats Ltd",
    email: "orders@primemeats.com",
    phone: "555-0789",
    location: "Meat District",
    totalOrders: 28,
    categories: ["Meat", "Poultry", "Seafood"],
  },
  {
    id: 4,
    name: "Dairy Fresh",
    email: "contact@dairyfresh.com",
    phone: "555-0321",
    location: "Dairy City",
    totalOrders: 38,
    categories: ["Dairy", "Eggs"],
  },
]

// Mock spending data by supplier
const spendingDataBySupplier: Record<string, any[]> = {
  all: [
    { month: "Jan", amount: 2400 },
    { month: "Feb", amount: 2800 },
    { month: "Mar", amount: 2200 },
    { month: "Apr", amount: 3100 },
    { month: "May", amount: 2900 },
    { month: "Jun", amount: 3400 },
  ],
  "Fresh Farm Co": [
    { month: "Jan", amount: 800 },
    { month: "Feb", amount: 950 },
    { month: "Mar", amount: 720 },
    { month: "Apr", amount: 1100 },
    { month: "May", amount: 890 },
    { month: "Jun", amount: 1200 },
  ],
  "Valley Produce": [
    { month: "Jan", amount: 600 },
    { month: "Feb", amount: 750 },
    { month: "Mar", amount: 580 },
    { month: "Apr", amount: 820 },
    { month: "May", amount: 710 },
    { month: "Jun", amount: 900 },
  ],
  "Prime Meats Ltd": [
    { month: "Jan", amount: 700 },
    { month: "Feb", amount: 650 },
    { month: "Mar", amount: 600 },
    { month: "Apr", amount: 750 },
    { month: "May", amount: 800 },
    { month: "Jun", amount: 850 },
  ],
  "Dairy Fresh": [
    { month: "Jan", amount: 300 },
    { month: "Feb", amount: 450 },
    { month: "Mar", amount: 300 },
    { month: "Apr", amount: 430 },
    { month: "May", amount: 500 },
    { month: "Jun", amount: 450 },
  ],
}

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

export default function SupplierManagement() {
  const [searchTerm, setSearchTerm] = useState("")
  const [viewMode, setViewMode] = useState<"orders" | "suppliers">("orders")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [supplierFilter, setSupplierFilter] = useState<string>("all")
  const [categoryFilters, setCategoryFilters] = useState<string[]>([])
  const [spendingSupplierFilter, setSpendingSupplierFilter] = useState<string>("all")

  // Cart state (now scheduled orders)
  const [scheduledOrders, setScheduledOrders] = useState<CartItem[]>([])
  const [scheduledOrdersOpen, setScheduledOrdersOpen] = useState(false)

  // Modal states
  const [suppliersModal, setSuppliersModal] = useState(false)
  const [orderDetailsModal, setOrderDetailsModal] = useState<Order | null>(null)
  const [supplierDetailsModal, setSupplierDetailsModal] = useState<Supplier | null>(null)
  const [deleteConfirmModal, setDeleteConfirmModal] = useState<Supplier | null>(null)
  const [createOrderModal, setCreateOrderModal] = useState(false)
  const [editOrderModal, setEditOrderModal] = useState<Order | null>(null)
  const [preselectedSupplier, setPreselectedSupplier] = useState<Supplier | null>(null)
  const [orderSuccessModal, setOrderSuccessModal] = useState<{ orderId: string; supplier: string } | null>(null)
  const [monthlySpendingModal, setMonthlySpendingModal] = useState(false)
  const [supplierHistoryModal, setSupplierHistoryModal] = useState<Supplier | null>(null)
  const [cancelOrderModal, setCancelOrderModal] = useState<Order | null>(null)

  // Orders and suppliers state
  const [orders, setOrders] = useState<Order[]>(mockOrders)
  const [suppliers, setSuppliers] = useState<Supplier[]>(mockSuppliers)

  // Refs for scrolling
  const tabsRef = useRef<HTMLDivElement>(null)

  // Calculate KPIs
  const pendingOrders = orders.filter((order) => order.status === "pending").length
  const totalSpending = orders.reduce((sum, order) => sum + order.total, 0)
  const activeSuppliers = suppliers.length
  const scheduledOrdersCount = orders.filter((order) => order.status === "scheduled_order").length

  // Get current month orders for spending breakdown
  const currentMonth = new Date().getMonth()
  const currentYear = new Date().getFullYear()
  const currentMonthOrders = orders.filter((order) => {
    const orderDate = new Date(order.orderDate)
    return orderDate.getMonth() === currentMonth && orderDate.getFullYear() === currentYear
  })

  const removeFromScheduledOrders = (itemId: number) => {
    setScheduledOrders(scheduledOrders.filter((item) => item.id !== itemId))
  }

  const updateScheduledOrderQuantity = (itemId: number, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeFromScheduledOrders(itemId)
      return
    }
    setScheduledOrders(
      scheduledOrders.map((item) =>
        item.id === itemId ? { ...item, quantity: newQuantity, estimatedCost: (newQuantity / 1000) * 2.5 } : item,
      ),
    )
  }

  const getTotalScheduledOrdersCost = () => {
    return scheduledOrders.reduce((sum, item) => sum + item.estimatedCost, 0)
  }

  const formatWeight = (grams: number) => {
    if (grams >= 1000) {
      return `${(grams / 1000).toFixed(1)}kg`
    }
    return `${grams.toFixed(0)}g`
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "waiting_to_be_placed":
        return "bg-orange-100 text-orange-800 hover:bg-orange-200"
      case "scheduled_order":
        return "bg-purple-100 text-purple-800 hover:bg-purple-200"
      case "pending":
        return "bg-purple-100 text-purple-800 hover:bg-purple-200"
      case "completed":
        return "bg-purple-100 text-purple-800 hover:bg-purple-200"
      default:
        return "bg-gray-100 text-gray-800 hover:bg-gray-200"
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "waiting_to_be_placed":
        return "Waiting to be Placed"
      case "scheduled_order":
        return "Scheduled Order"
      case "pending":
        return "Pending"
      case "completed":
        return "Completed"
      default:
        return status
    }
  }

  const updateOrderStatus = (orderId: number, newStatus: Order["status"]) => {
    setOrders(orders.map((order) => (order.id === orderId ? { ...order, status: newStatus } : order)))
  }

  const updateOrder = (updatedOrder: Order) => {
    setOrders(orders.map((order) => (order.id === updatedOrder.id ? updatedOrder : order)))
  }

  const toggleCategoryFilter = (category: string) => {
    setCategoryFilters((prev) => (prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category]))
  }

  const handleCreateOrder = (supplier?: Supplier) => {
    setPreselectedSupplier(supplier || null)
    setCreateOrderModal(true)
  }

  const handleEditOrder = (order: Order) => {
    setEditOrderModal(order)
  }

  const handleOrderSuccess = (newOrder: Order) => {
    setCreateOrderModal(false)
    setOrders([newOrder, ...orders])
    setOrderSuccessModal({ orderId: newOrder.id.toString().padStart(4, "0"), supplier: newOrder.supplier })
  }

  const handleOrderUpdate = (updatedOrder: Order) => {
    setEditOrderModal(null)
    updateOrder(updatedOrder)
  }

  const handlePrintInvoice = (order: Order) => {
    // In a real app, this would generate and print an actual invoice
    alert(`Printing invoice for Order #${order.id.toString().padStart(4, "0")} - ${order.supplier}`)
  }

  // KPI Click Handlers
  const handleKPIClick = (type: string) => {
    switch (type) {
      case "pending":
        setViewMode("orders")
        setStatusFilter("pending")
        tabsRef.current?.scrollIntoView({ behavior: "smooth" })
        break
      case "scheduled":
        setViewMode("orders")
        setStatusFilter("scheduled_order")
        tabsRef.current?.scrollIntoView({ behavior: "smooth" })
        break
      case "suppliers":
        setViewMode("suppliers")
        tabsRef.current?.scrollIntoView({ behavior: "smooth" })
        break
      case "spending":
        setMonthlySpendingModal(true)
        break
    }
  }

  const handleSupplierHistory = (supplier: Supplier) => {
    setSupplierHistoryModal(supplier)
  }

  const handleCancelOrder = (order: Order) => {
    setOrders(orders.filter((o) => o.id !== order.id))
    setCancelOrderModal(null)
  }

  const handleDeleteSupplier = (supplier: Supplier) => {
    setSuppliers(suppliers.filter((s) => s.id !== supplier.id))
    setDeleteConfirmModal(null)
  }

  const handleSupplierUpdate = (updatedSuppliers: Supplier[]) => {
    setSuppliers(updatedSuppliers)
  }

  // Filter data
  const filteredOrders = orders
    .filter((order) => {
      const matchesSearch = order.supplier.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesStatus = statusFilter === "all" ? true : order.status === statusFilter
      const matchesSupplier = supplierFilter === "all" ? true : order.supplier === supplierFilter
      return matchesSearch && matchesStatus && matchesSupplier
    })
    .sort((a, b) => b.orderDate.getTime() - a.orderDate.getTime()) // Sort by most recent first

  const filteredSuppliers = suppliers.filter((supplier) => {
    const matchesSearch =
      supplier.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      supplier.categories.some((cat) => cat.toLowerCase().includes(searchTerm.toLowerCase()))

    const matchesCategories =
      categoryFilters.length === 0 || categoryFilters.some((filter) => supplier.categories.includes(filter))

    return matchesSearch && matchesCategories
  })

  const scheduledOrdersList = orders.filter((order) => order.status === "scheduled_order")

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
                <h1 className="text-3xl font-bold text-gray-900">Supplier Management</h1>
                <p className="text-gray-600 mt-1">Manage your suppliers, orders, and procurement processes.</p>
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

          {/* KPI Cards */}
          <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <Card
              className="border-l-4 border-l-purple-500 cursor-pointer hover:shadow-lg transition-all duration-200"
              onClick={() => handleKPIClick("pending")}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-sm font-medium">Pending Orders</CardTitle>
                <Clock className="h-5 w-5 text-purple-500" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-purple-600 mb-1">{pendingOrders}</div>
                <p className="text-xs text-gray-600">Awaiting delivery</p>
              </CardContent>
            </Card>

            <Card
              className="border-l-4 border-l-purple-500 cursor-pointer hover:shadow-lg transition-all duration-200"
              onClick={() => handleKPIClick("spending")}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-sm font-medium">Monthly Spending</CardTitle>
                <DollarSign className="h-5 w-5 text-purple-500" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-purple-600 mb-1">${totalSpending.toFixed(0)}</div>
                <p className="text-xs text-gray-600">This month</p>
              </CardContent>
            </Card>

            <Card
              className="border-l-4 border-l-purple-500 cursor-pointer hover:shadow-lg transition-all duration-200"
              onClick={() => handleKPIClick("scheduled")}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-sm font-medium">Scheduled Orders</CardTitle>
                <Truck className="h-5 w-5 text-purple-500" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-purple-600 mb-1">{scheduledOrdersCount}</div>
                <p className="text-xs text-gray-600">Ready for delivery</p>
              </CardContent>
            </Card>

            <Card
              className="border-l-4 border-l-purple-500 cursor-pointer hover:shadow-lg transition-all duration-200"
              onClick={() => handleKPIClick("suppliers")}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-sm font-medium">Active Suppliers</CardTitle>
                <Building2 className="h-5 w-5 text-purple-500" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-purple-600 mb-1">{activeSuppliers}</div>
                <p className="text-xs text-gray-600">Verified suppliers</p>
              </CardContent>
            </Card>
          </motion.div>

          {/* Management Actions */}
          <div className="mb-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                {/* Scheduled Orders Button */}
                <Button
                  onClick={() => setScheduledOrdersOpen(true)}
                  className="relative bg-purple-600 hover:bg-purple-700 text-white px-6 py-3"
                  size="lg"
                >
                  <Calendar className="h-5 w-5 mr-2" />
                  Scheduled Orders
                  {scheduledOrdersCount > 0 && (
                    <Badge className="absolute -top-2 -right-2 bg-red-500 text-white text-xs px-2 py-1 rounded-full">
                      {scheduledOrdersCount}
                    </Badge>
                  )}
                </Button>

                {/* Create Order Button */}
                <Button
                  onClick={() => handleCreateOrder()}
                  className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3"
                  size="lg"
                >
                  <Plus className="h-5 w-5 mr-2" />
                  Create Order
                </Button>
              </div>

              <div className="flex items-center space-x-3">
                <Button
                  variant="outline"
                  className="border-gray-200 hover:bg-gray-50 bg-transparent"
                  onClick={() => setSuppliersModal(true)}
                >
                  <Building2 className="h-4 w-4 mr-2" />
                  Manage Suppliers
                </Button>
              </div>
            </div>
          </div>

          {/* Search and Filter */}
          <div className="mb-8">
            <div className="flex items-center space-x-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search orders, suppliers, or categories"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 focus:border-purple-300 focus:ring-purple-200"
                />
              </div>

              {viewMode === "orders" && (
                <>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="waiting_to_be_placed">Waiting to be Placed</SelectItem>
                      <SelectItem value="scheduled_order">Scheduled Order</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={supplierFilter} onValueChange={setSupplierFilter}>
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Suppliers</SelectItem>
                      {suppliers.map((supplier) => (
                        <SelectItem key={supplier.id} value={supplier.name}>
                          {supplier.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              )}

              {viewMode === "suppliers" && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-48 justify-between bg-transparent">
                      Categories
                      {categoryFilters.length > 0 && (
                        <Badge variant="secondary" className="ml-2">
                          {categoryFilters.length}
                        </Badge>
                      )}
                      <ChevronDown className="h-4 w-4" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-56" align="start">
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm">Filter by Categories</h4>
                      {availableCategories.map((category) => (
                        <div key={category} className="flex items-center space-x-2">
                          <Checkbox
                            id={category}
                            checked={categoryFilters.includes(category)}
                            onCheckedChange={() => toggleCategoryFilter(category)}
                          />
                          <Label htmlFor={category} className="text-sm">
                            {category}
                          </Label>
                        </div>
                      ))}
                      {categoryFilters.length > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setCategoryFilters([])}
                          className="w-full mt-2"
                        >
                          Clear All
                        </Button>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              )}
            </div>
          </div>

          {/* Tabbed Interface */}
          <div ref={tabsRef}>
            <Tabs value={viewMode} onValueChange={(value: "orders" | "suppliers") => setViewMode(value)} className="mb-8">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="orders" className="flex items-center space-x-2">
                  <ShoppingCart className="h-4 w-4" />
                  <span>Orders ({filteredOrders.length})</span>
                </TabsTrigger>
                <TabsTrigger value="suppliers" className="flex items-center space-x-2">
                  <Building2 className="h-4 w-4" />
                  <span>Suppliers ({filteredSuppliers.length})</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="orders">
                {filteredOrders.length === 0 ? (
                  <Card>
                    <div className="text-center py-16">
                      <ShoppingCart className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">No orders found</h3>
                      <p className="text-gray-600 mb-6">
                        {searchTerm || statusFilter !== "all" || supplierFilter !== "all"
                          ? "Try adjusting your filters to see more orders"
                          : "Get started by placing your first order with a supplier"}
                      </p>
                      {!searchTerm && statusFilter === "all" && supplierFilter === "all" && (
                        <Button
                          onClick={() => handleCreateOrder()}
                          className="bg-purple-600 hover:bg-purple-700 text-white"
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Create Your First Order
                        </Button>
                      )}
                    </div>
                  </Card>
                ) : (
                  <Card>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-1/6">Order ID</TableHead>
                          <TableHead className="w-1/4">Supplier</TableHead>
                          <TableHead className="w-1/6">Status</TableHead>
                          <TableHead className="w-1/6">Items</TableHead>
                          <TableHead className="w-1/6">Total</TableHead>
                          <TableHead className="w-1/6">Order Date</TableHead>
                          <TableHead className="w-20"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredOrders.map((order) => (
                          <TableRow
                            key={order.id}
                            className="cursor-pointer hover:bg-purple-50 transition-colors"
                            onClick={() => setOrderDetailsModal(order)}
                          >
                            <TableCell className="font-medium">#{order.id.toString().padStart(4, "0")}</TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-2">
                                <Building2 className="h-4 w-4 text-gray-400" />
                                <span>{order.supplier}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                                  <Button variant="ghost" className="p-0 h-auto">
                                    <Badge className={`${getStatusColor(order.status)} cursor-pointer transition-colors`}>
                                      {getStatusLabel(order.status)}
                                      <ChevronDown className="h-3 w-3 ml-1" />
                                    </Badge>
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start">
                                  <DropdownMenuItem
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      updateOrderStatus(order.id, "waiting_to_be_placed")
                                    }}
                                  >
                                    Waiting to be Placed
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      updateOrderStatus(order.id, "scheduled_order")
                                    }}
                                  >
                                    Scheduled Order
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      updateOrderStatus(order.id, "pending")
                                    }}
                                  >
                                    Pending
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      updateOrderStatus(order.id, "completed")
                                    }}
                                  >
                                    Completed
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                            <TableCell>{order.items.length} items</TableCell>
                            <TableCell className="font-medium">${order.total.toFixed(2)}</TableCell>
                            <TableCell>
                              <div className="text-sm">
                                <div>{order.orderDate.toLocaleDateString()}</div>
                                <div className="text-gray-500">
                                  {order.orderDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handlePrintInvoice(order)
                                  }}
                                  className="h-8 w-8 p-0"
                                >
                                  <Printer className="h-4 w-4" />
                                </Button>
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
                                        handleEditOrder(order)
                                      }}
                                    >
                                      <Edit className="mr-2 h-4 w-4" />
                                      Edit Order
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        setCancelOrderModal(order)
                                      }}
                                    >
                                      <X className="mr-2 h-4 w-4" />
                                      Cancel Order
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="suppliers">
                {filteredSuppliers.length === 0 ? (
                  <Card>
                    <div className="text-center py-16">
                      <Building2 className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">No suppliers found</h3>
                      <p className="text-gray-600 mb-6">
                        {searchTerm || categoryFilters.length > 0
                          ? "Try adjusting your search or filters to see more suppliers"
                          : "Get started by adding your first supplier to begin ordering"}
                      </p>
                      {!searchTerm && categoryFilters.length === 0 && (
                        <Button
                          onClick={() => setSuppliersModal(true)}
                          className="bg-purple-600 hover:bg-purple-700 text-white"
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Add Your First Supplier
                        </Button>
                      )}
                    </div>
                  </Card>
                ) : (
                  <Card>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-1/4">Supplier</TableHead>
                          <TableHead className="w-1/5">Contact</TableHead>
                          <TableHead className="w-1/6">Location</TableHead>
                          <TableHead className="w-1/4">Categories</TableHead>
                          <TableHead className="w-32">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredSuppliers.map((supplier) => (
                          <TableRow
                            key={supplier.id}
                            className="cursor-pointer hover:bg-purple-50 transition-colors"
                            onClick={() => setSupplierDetailsModal(supplier)}
                          >
                            <TableCell className="font-medium">
                              <div className="text-base">{supplier.name}</div>
                            </TableCell>
                            <TableCell>
                              <div className="space-y-1">
                                {supplier.email && (
                                  <div className="flex items-center space-x-1 text-sm">
                                    <Mail className="h-3 w-3" />
                                    <span>{supplier.email}</span>
                                  </div>
                                )}
                                {supplier.phone && (
                                  <div className="flex items-center space-x-1 text-sm">
                                    <Phone className="h-3 w-3" />
                                    <span>{supplier.phone}</span>
                                  </div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-1">
                                <MapPin className="h-3 w-3" />
                                <span className="text-sm">{supplier.location}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {supplier.categories.slice(0, 2).map((category) => (
                                  <Badge key={category} variant="outline" className="text-xs">
                                    {category}
                                  </Badge>
                                ))}
                                {supplier.categories.length > 2 && (
                                  <Badge variant="outline" className="text-xs">
                                    +{supplier.categories.length - 2}
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex space-x-2" onClick={(e) => e.stopPropagation()}>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleCreateOrder(supplier)}
                                  className="flex items-center space-x-1"
                                >
                                  <ShoppingCart className="h-3 w-3" />
                                  <span>Order</span>
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleSupplierHistory(supplier)}
                                  className="flex items-center space-x-1"
                                >
                                  <History className="h-3 w-3" />
                                  <span>History</span>
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Card>
                )}
              </TabsContent>
            </Tabs>
          </div>

          {/* Spending Trends */}
          <div className="mb-8">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl">Monthly Spending Trends</CardTitle>
                    <p className="text-sm text-gray-600 mt-1">Track your procurement spending over time</p>
                  </div>
                  <Select value={spendingSupplierFilter} onValueChange={setSpendingSupplierFilter}>
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Suppliers</SelectItem>
                      {suppliers.map((supplier) => (
                        <SelectItem key={supplier.id} value={supplier.name}>
                          {supplier.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={spendingDataBySupplier[spendingSupplierFilter]}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip formatter={(value) => [`$${value}`, "Spending"]} />
                      <Line type="monotone" dataKey="amount" stroke="#8b5cf6" strokeWidth={3} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Scheduled Orders Modal */}
        <Dialog open={scheduledOrdersOpen} onOpenChange={setScheduledOrdersOpen}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2">
                <Calendar className="h-5 w-5" />
                <span>Scheduled Orders</span>
              </DialogTitle>
              <DialogDescription>View all orders that are scheduled for delivery</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {scheduledOrdersList.length === 0 ? (
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">No scheduled orders</p>
                  <p className="text-sm text-gray-500">Orders with scheduled status will appear here</p>
                </div>
              ) : (
                <Card>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Order ID</TableHead>
                        <TableHead>Supplier</TableHead>
                        <TableHead>Items</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Order Date</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {scheduledOrdersList.map((order) => (
                        <TableRow
                          key={order.id}
                          className="cursor-pointer hover:bg-purple-50 transition-colors"
                          onClick={() => {
                            setScheduledOrdersOpen(false)
                            setOrderDetailsModal(order)
                          }}
                        >
                          <TableCell className="font-medium">#{order.id.toString().padStart(4, "0")}</TableCell>
                          <TableCell>
                            <div className="flex items-center space-x-2">
                              <Building2 className="h-4 w-4 text-gray-400" />
                              <span>{order.supplier}</span>
                            </div>
                          </TableCell>
                          <TableCell>{order.items.length} items</TableCell>
                          <TableCell className="font-medium">${order.total.toFixed(2)}</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>{order.orderDate.toLocaleDateString()}</div>
                              <div className="text-gray-500">
                                {order.orderDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge className={getStatusColor(order.status)}>{getStatusLabel(order.status)}</Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Card>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Monthly Spending Modal */}
        <Dialog open={monthlySpendingModal} onOpenChange={setMonthlySpendingModal}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2">
                <DollarSign className="h-5 w-5" />
                <span>Monthly Spending Breakdown</span>
              </DialogTitle>
              <DialogDescription>
                Detailed breakdown of all orders placed this month (
                {new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })})
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {currentMonthOrders.length === 0 ? (
                <div className="text-center py-8">
                  <DollarSign className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">No orders this month</p>
                  <p className="text-sm text-gray-500">Orders placed this month will appear here</p>
                </div>
              ) : (
                <>
                  <Card>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Order ID</TableHead>
                          <TableHead>Supplier</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Items</TableHead>
                          <TableHead>Total</TableHead>
                          <TableHead>Order Date</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {currentMonthOrders.map((order) => (
                          <TableRow
                            key={order.id}
                            className="cursor-pointer hover:bg-purple-50 transition-colors"
                            onClick={() => {
                              setMonthlySpendingModal(false)
                              setOrderDetailsModal(order)
                            }}
                          >
                            <TableCell className="font-medium">#{order.id.toString().padStart(4, "0")}</TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-2">
                                <Building2 className="h-4 w-4 text-gray-400" />
                                <span>{order.supplier}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge className={getStatusColor(order.status)}>{getStatusLabel(order.status)}</Badge>
                            </TableCell>
                            <TableCell>{order.items.length} items</TableCell>
                            <TableCell className="font-medium">${order.total.toFixed(2)}</TableCell>
                            <TableCell>
                              <div className="text-sm">
                                <div>{order.orderDate.toLocaleDateString()}</div>
                                <div className="text-gray-500">
                                  {order.orderDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Card>
                  <div className="border-t pt-4">
                    <div className="flex justify-between items-center">
                      <span className="text-lg font-semibold">Total Monthly Spending:</span>
                      <span className="text-lg font-bold text-purple-600">
                        ${currentMonthOrders.reduce((sum, order) => sum + order.total, 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Supplier History Modal */}
        {supplierHistoryModal && (
          <Dialog open={!!supplierHistoryModal} onOpenChange={() => setSupplierHistoryModal(null)}>
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center space-x-2">
                  <History className="h-5 w-5" />
                  <span>Order History - {supplierHistoryModal.name}</span>
                </DialogTitle>
                <DialogDescription>All orders placed with this supplier</DialogDescription>
              </DialogHeader>
              <div className="space-y-6">
                {/* Orders Table */}
                <div>
                  {(() => {
                    const supplierOrders = orders.filter((order) => order.supplier === supplierHistoryModal.name)
                    return supplierOrders.length === 0 ? (
                      <div className="text-center py-8">
                        <History className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600">No orders found</p>
                        <p className="text-sm text-gray-500">Orders with this supplier will appear here</p>
                      </div>
                    ) : (
                      <Card>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Order ID</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Items</TableHead>
                              <TableHead>Total</TableHead>
                              <TableHead>Order Date</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {supplierOrders.map((order) => (
                              <TableRow
                                key={order.id}
                                className="cursor-pointer hover:bg-purple-50 transition-colors"
                                onClick={() => {
                                  setSupplierHistoryModal(null)
                                  setOrderDetailsModal(order)
                                }}
                              >
                                <TableCell className="font-medium">#{order.id.toString().padStart(4, "0")}</TableCell>
                                <TableCell>
                                  <Badge className={getStatusColor(order.status)}>{getStatusLabel(order.status)}</Badge>
                                </TableCell>
                                <TableCell>{order.items.length} items</TableCell>
                                <TableCell className="font-medium">${order.total.toFixed(2)}</TableCell>
                                <TableCell>
                                  <div className="text-sm">
                                    <div>{order.orderDate.toLocaleDateString()}</div>
                                    <div className="text-gray-500">
                                      {order.orderDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                    </div>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </Card>
                    )
                  })()}
                </div>

                {/* Spending Chart */}
                <div>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Spending History - {supplierHistoryModal.name}</CardTitle>
                      <p className="text-sm text-gray-600">Monthly spending with this supplier</p>
                    </CardHeader>
                    <CardContent>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={spendingDataBySupplier[supplierHistoryModal.name] || []}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="month" />
                            <YAxis />
                            <Tooltip formatter={(value) => [`$${value}`, "Spending"]} />
                            <Line type="monotone" dataKey="amount" stroke="#8b5cf6" strokeWidth={3} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Create Order Modal */}
        <CreateOrderModal
          open={createOrderModal}
          onClose={() => {
            setCreateOrderModal(false)
            setPreselectedSupplier(null)
          }}
          preselectedSupplier={preselectedSupplier}
          suppliers={suppliers}
          supplierIngredients={mockSupplierIngredients}
          onOrderSuccess={handleOrderSuccess}
          existingOrders={orders}
        />

        {/* Edit Order Modal */}
        {editOrderModal && (
          <EditOrderModal
            open={!!editOrderModal}
            onClose={() => setEditOrderModal(null)}
            order={editOrderModal}
            suppliers={suppliers}
            supplierIngredients={mockSupplierIngredients}
            onOrderUpdate={handleOrderUpdate}
          />
        )}

        {/* Order Success Modal */}
        <Dialog open={!!orderSuccessModal} onOpenChange={() => setOrderSuccessModal(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2 text-purple-600">
                <CheckCircle className="h-6 w-6" />
                <span>Order Created Successfully!</span>
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="text-center py-4">
                <p className="text-gray-600 mb-4">
                  Your order <span className="font-semibold">#{orderSuccessModal?.orderId}</span> for{" "}
                  <span className="font-semibold">{orderSuccessModal?.supplier}</span> has been successfully created.
                </p>
                <p className="text-sm text-gray-500">
                  You can print the invoice by viewing the order details and provide this to your supplier.
                </p>
              </div>
              <div className="flex space-x-2">
                <Button variant="outline" className="flex-1 bg-transparent" onClick={() => setOrderSuccessModal(null)}>
                  Close
                </Button>
                <Button
                  className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
                  onClick={() => {
                    // Handle print invoice
                    alert("Printing invoice...")
                    setOrderSuccessModal(null)
                  }}
                >
                  <Printer className="h-4 w-4 mr-2" />
                  Print Invoice
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Suppliers Management Modal */}
        <Dialog open={suppliersModal} onOpenChange={setSuppliersModal}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>Manage Suppliers</DialogTitle>
              <DialogDescription>Create, edit, and delete supplier information</DialogDescription>
            </DialogHeader>
            <SuppliersManagement
              suppliers={suppliers}
              onClose={() => setSuppliersModal(false)}
              onDeleteConfirm={(supplier) => setDeleteConfirmModal(supplier)}
              onSuppliersUpdate={handleSupplierUpdate}
            />
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Modal */}
        <Dialog open={!!deleteConfirmModal} onOpenChange={() => setDeleteConfirmModal(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2 text-red-600">
                <AlertTriangle className="h-6 w-6" />
                <span>Delete Supplier</span>
              </DialogTitle>
              <DialogDescription>
                Are you sure you want to delete this supplier? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="p-4 bg-red-50 rounded-lg">
                <p className="font-medium text-red-800">{deleteConfirmModal?.name}</p>
                <p className="text-sm text-red-600">{deleteConfirmModal?.location}</p>
              </div>
              <div className="flex space-x-2">
                <Button variant="outline" className="flex-1 bg-transparent" onClick={() => setDeleteConfirmModal(null)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={() => handleDeleteSupplier(deleteConfirmModal!)}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Order Details Modal */}
        {orderDetailsModal && (
          <Dialog open={!!orderDetailsModal} onOpenChange={() => setOrderDetailsModal(null)}>
            <DialogContent className="max-w-3xl">
              <DialogHeader>
                <DialogTitle>Order Details - #{orderDetailsModal.id.toString().padStart(4, "0")}</DialogTitle>
                <DialogDescription>View order information and items</DialogDescription>
              </DialogHeader>
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Supplier</Label>
                    <p className="font-medium">{orderDetailsModal.supplier}</p>
                  </div>
                  <div>
                    <Label>Order Date & Time</Label>
                    <p>
                      {orderDetailsModal.orderDate.toLocaleDateString()} at{" "}
                      {orderDetailsModal.orderDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                  <div>
                    <Label>Status</Label>
                    <div className="mt-1">
                      <Badge className={getStatusColor(orderDetailsModal.status)}>
                        {getStatusLabel(orderDetailsModal.status)}
                      </Badge>
                    </div>
                  </div>
                  <div>
                    <Label>Total</Label>
                    <p className="font-medium text-lg">${orderDetailsModal.total.toFixed(2)}</p>
                  </div>
                </div>

                {orderDetailsModal.notes && (
                  <div>
                    <Label>Order Notes</Label>
                    <p className="text-sm text-gray-600 mt-1">{orderDetailsModal.notes}</p>
                  </div>
                )}

                <div>
                  <Label>Order Items</Label>
                  <div className="mt-2 border rounded-lg">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Item</TableHead>
                          <TableHead>Quantity</TableHead>
                          <TableHead>Price per Unit</TableHead>
                          <TableHead>Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {orderDetailsModal.items.map((item) => (
                          <TableRow key={item.ingredientId}>
                            <TableCell className="font-medium">{item.name}</TableCell>
                            <TableCell>
                              {item.quantity} {item.unit}
                            </TableCell>
                            <TableCell>${item.pricePerUnit.toFixed(2)}</TableCell>
                            <TableCell className="font-medium">${item.total.toFixed(2)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-4 border-t">
                  <Button variant="outline" onClick={() => setOrderDetailsModal(null)}>
                    Close
                  </Button>
                  <Button
                    className="bg-purple-600 hover:bg-purple-700 text-white"
                    onClick={() => {
                      handlePrintInvoice(orderDetailsModal)
                      setOrderDetailsModal(null)
                    }}
                  >
                    <Printer className="h-4 w-4 mr-2" />
                    Print Invoice
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Supplier Details Modal */}
        {supplierDetailsModal && (
          <Dialog open={!!supplierDetailsModal} onOpenChange={() => setSupplierDetailsModal(null)}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="flex items-center space-x-2">
                  <Building2 className="h-5 w-5" />
                  <span>{supplierDetailsModal.name}</span>
                </DialogTitle>
                <DialogDescription>Supplier information and details</DialogDescription>
              </DialogHeader>
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <Label className="text-sm font-medium text-gray-700">Contact Information</Label>
                    <div className="mt-2 space-y-2">
                      {supplierDetailsModal.email && (
                        <div className="flex items-center space-x-2">
                          <Mail className="h-4 w-4 text-gray-400" />
                          <span className="text-sm">{supplierDetailsModal.email}</span>
                        </div>
                      )}
                      {supplierDetailsModal.phone && (
                        <div className="flex items-center space-x-2">
                          <Phone className="h-4 w-4 text-gray-400" />
                          <span className="text-sm">{supplierDetailsModal.phone}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-700">Location</Label>
                    <div className="mt-2">
                      <div className="flex items-center space-x-2">
                        <MapPin className="h-4 w-4 text-gray-400" />
                        <span className="text-sm">{supplierDetailsModal.location}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-700">Categories</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {supplierDetailsModal.categories.map((category) => (
                      <Badge key={category} variant="outline" className="text-sm">
                        {category}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-700">Order History</Label>
                  <div className="mt-2">
                    <p className="text-sm text-gray-600">
                      Total orders placed: <span className="font-medium">{supplierDetailsModal.totalOrders}</span>
                    </p>
                  </div>
                </div>

                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setSupplierDetailsModal(null)}>
                    Close
                  </Button>
                  <Button
                    className="bg-purple-600 hover:bg-purple-700 text-white"
                    onClick={() => {
                      setSupplierDetailsModal(null)
                      handleCreateOrder(supplierDetailsModal)
                    }}
                  >
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Schedule Order
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Cancel Order Confirmation Modal */}
        <Dialog open={!!cancelOrderModal} onOpenChange={() => setCancelOrderModal(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2 text-red-600">
                <AlertTriangle className="h-6 w-6" />
                <span>Cancel Order</span>
              </DialogTitle>
              <DialogDescription>
                Are you sure you want to cancel this order? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {cancelOrderModal && (
                <div className="p-4 bg-red-50 rounded-lg">
                  <p className="font-medium text-red-800">Order #{cancelOrderModal.id.toString().padStart(4, "0")}</p>
                  <p className="text-sm text-red-600">{cancelOrderModal.supplier}</p>
                  <p className="text-sm text-red-600">
                    ${cancelOrderModal.total.toFixed(2)} - {cancelOrderModal.items.length} items
                  </p>
                </div>
              )}
              <div className="flex space-x-2">
                <Button variant="outline" className="flex-1 bg-transparent" onClick={() => setCancelOrderModal(null)}>
                  Keep Order
                </Button>
                <Button variant="destructive" className="flex-1" onClick={() => handleCancelOrder(cancelOrderModal!)}>
                  <X className="h-4 w-4 mr-2" />
                  Cancel Order
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </motion.div>
    </Sidebar>
  )
}

// Create Order Modal Component
function CreateOrderModal({
  open,
  onClose,
  preselectedSupplier,
  suppliers,
  supplierIngredients,
  onOrderSuccess,
  existingOrders,
}: {
  open: boolean
  onClose: () => void
  preselectedSupplier: Supplier | null
  suppliers: Supplier[]
  supplierIngredients: Record<number, SupplierIngredient[]>
  onOrderSuccess: (order: Order) => void
  existingOrders: Order[]
}) {
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(preselectedSupplier)
  const [orderItems, setOrderItems] = useState<OrderItem[]>([])
  const [notes, setNotes] = useState("")
  const [orderType, setOrderType] = useState<"waiting_to_be_placed" | "scheduled_order">("waiting_to_be_placed")

  // Reset when modal opens/closes
  React.useEffect(() => {
    if (open) {
      setSelectedSupplier(preselectedSupplier)
      setOrderItems([])
      setNotes("")
      setOrderType("waiting_to_be_placed")
    }
  }, [open, preselectedSupplier])

  const availableIngredients = selectedSupplier
    ? supplierIngredients[selectedSupplier.id]?.filter(
        (ingredient) => !orderItems.some((item) => item.ingredientId === ingredient.id),
      ) || []
    : []

  const addIngredient = (ingredient: SupplierIngredient) => {
    const newOrderItem: OrderItem = {
      ingredientId: ingredient.id,
      name: ingredient.name,
      quantity: 1,
      unit: ingredient.unit,
      pricePerUnit: ingredient.pricePerUnit,
      total: ingredient.pricePerUnit,
    }
    setOrderItems([...orderItems, newOrderItem])
  }

  const updateQuantity = (ingredientId: number, newQuantity: number) => {
    if (newQuantity <= 0) {
      setOrderItems(orderItems.filter((item) => item.ingredientId !== ingredientId))
    } else {
      setOrderItems(
        orderItems.map((item) =>
          item.ingredientId === ingredientId
            ? { ...item, quantity: newQuantity, total: newQuantity * item.pricePerUnit }
            : item,
        ),
      )
    }
  }

  const removeItem = (ingredientId: number) => {
    setOrderItems(orderItems.filter((item) => item.ingredientId !== ingredientId))
  }

  const getTotalCost = () => {
    return orderItems.reduce((sum, item) => sum + item.total, 0)
  }

  const getNextOrderId = () => {
    if (existingOrders.length === 0) return 1
    const maxId = Math.max(...existingOrders.map((order) => order.id))
    return maxId + 1
  }

  const handleCreateOrder = () => {
    if (!selectedSupplier || orderItems.length === 0) return

    const newOrder: Order = {
      id: getNextOrderId(),
      supplier: selectedSupplier.name,
      status: orderType,
      items: orderItems,
      total: getTotalCost(),
      orderDate: new Date(),
      notes: notes || undefined,
    }

    onOrderSuccess(newOrder)
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create New Order</DialogTitle>
          <DialogDescription>Select a supplier and add ingredients to create an order</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Supplier Selection */}
          <div>
            <Label>Select Supplier</Label>
            <Select
              value={selectedSupplier?.id.toString() || ""}
              onValueChange={(value) => {
                const supplier = suppliers.find((s) => s.id.toString() === value)
                setSelectedSupplier(supplier || null)
                setOrderItems([]) // Clear items when supplier changes
              }}
              disabled={!!preselectedSupplier}
            >
              <SelectTrigger className="mt-2">
                <SelectValue placeholder="Choose a supplier" />
              </SelectTrigger>
              <SelectContent>
                {suppliers.map((supplier) => (
                  <SelectItem key={supplier.id} value={supplier.id.toString()}>
                    <div className="flex items-center space-x-2">
                      <Building2 className="h-4 w-4" />
                      <span>{supplier.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Order Type Selection */}
          <div>
            <Label>Order Type</Label>
            <RadioGroup value={orderType} onValueChange={setOrderType} className="mt-2">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="waiting_to_be_placed" id="waiting" />
                <Label htmlFor="waiting">Waiting to be Placed - Plan this order for later</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="scheduled_order" id="scheduled" />
                <Label htmlFor="scheduled">Scheduled Order - Ready to be sent to supplier</Label>
              </div>
            </RadioGroup>
          </div>

          {selectedSupplier && (
            <>
              {/* Available Ingredients */}
              <div>
                <Label>Available Ingredients</Label>
                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3 max-h-64 overflow-y-auto border rounded-lg p-4">
                  {availableIngredients.length === 0 ? (
                    <div className="col-span-2 text-center py-8 text-gray-500">
                      {orderItems.length > 0
                        ? "All available ingredients have been added to your order"
                        : "No ingredients available for this supplier"}
                    </div>
                  ) : (
                    availableIngredients.map((ingredient) => (
                      <Card key={ingredient.id} className="cursor-pointer hover:border-purple-300 transition-colors">
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <h4 className="font-medium">{ingredient.name}</h4>
                              <p className="text-sm text-gray-600">{ingredient.description}</p>
                              <div className="flex items-center space-x-2 mt-2">
                                <Badge variant="outline" className="text-xs">
                                  {ingredient.category}
                                </Badge>
                                <span className="text-sm font-medium">
                                  ${ingredient.pricePerUnit.toFixed(2)}/{ingredient.unit}
                                </span>
                              </div>
                            </div>
                            <Button size="sm" onClick={() => addIngredient(ingredient)} className="ml-2">
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </div>

              {/* Order Items */}
              {orderItems.length > 0 && (
                <div>
                  <Label>Order Items</Label>
                  <div className="mt-2 space-y-3 border rounded-lg p-4">
                    {orderItems.map((item) => (
                      <div
                        key={item.ingredientId}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                      >
                        <div className="flex-1">
                          <h4 className="font-medium">{item.name}</h4>
                          <p className="text-sm text-gray-600">
                            ${item.pricePerUnit.toFixed(2)} per {item.unit}
                          </p>
                        </div>
                        <div className="flex items-center space-x-3">
                          <div className="flex items-center space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateQuantity(item.ingredientId, item.quantity - 1)}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="text-sm font-medium w-16 text-center">
                              {item.quantity} {item.unit}
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateQuantity(item.ingredientId, item.quantity + 1)}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                          <div className="text-right w-20">
                            <p className="font-medium">${item.total.toFixed(2)}</p>
                          </div>
                          <Button size="sm" variant="ghost" onClick={() => removeItem(item.ingredientId)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}

                    <div className="border-t pt-3">
                      <div className="flex justify-between items-center">
                        <span className="text-lg font-semibold">Total:</span>
                        <span className="text-lg font-bold text-purple-600">${getTotalCost().toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Order Notes */}
              <div>
                <Label htmlFor="order-notes">Order Notes (Optional)</Label>
                <Textarea
                  id="order-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add any special instructions or notes for this order..."
                  rows={3}
                  className="mt-2"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end space-x-2 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleCreateOrder}
            disabled={!selectedSupplier || orderItems.length === 0}
            className="bg-purple-600 hover:bg-purple-700 text-white"
          >
            Create Order
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Edit Order Modal Component
function EditOrderModal({
  open,
  onClose,
  order,
  suppliers,
  supplierIngredients,
  onOrderUpdate,
}: {
  open: boolean
  onClose: () => void
  order: Order
  suppliers: Supplier[]
  supplierIngredients: Record<number, SupplierIngredient[]>
  onOrderUpdate: (order: Order) => void
}) {
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null)
  const [orderItems, setOrderItems] = useState<OrderItem[]>([])
  const [notes, setNotes] = useState("")
  const [orderType, setOrderType] = useState<Order["status"]>("waiting_to_be_placed")

  // Initialize form with order data
  React.useEffect(() => {
    if (open && order) {
      const supplier = suppliers.find((s) => s.name === order.supplier)
      setSelectedSupplier(supplier || null)
      setOrderItems([...order.items])
      setNotes(order.notes || "")
      setOrderType(order.status)
    }
  }, [open, order, suppliers])

  const availableIngredients = selectedSupplier
    ? supplierIngredients[selectedSupplier.id]?.filter(
        (ingredient) => !orderItems.some((item) => item.ingredientId === ingredient.id),
      ) || []
    : []

  const addIngredient = (ingredient: SupplierIngredient) => {
    const newOrderItem: OrderItem = {
      ingredientId: ingredient.id,
      name: ingredient.name,
      quantity: 1,
      unit: ingredient.unit,
      pricePerUnit: ingredient.pricePerUnit,
      total: ingredient.pricePerUnit,
    }
    setOrderItems([...orderItems, newOrderItem])
  }

  const updateQuantity = (ingredientId: number, newQuantity: number) => {
    if (newQuantity <= 0) {
      setOrderItems(orderItems.filter((item) => item.ingredientId !== ingredientId))
    } else {
      setOrderItems(
        orderItems.map((item) =>
          item.ingredientId === ingredientId
            ? { ...item, quantity: newQuantity, total: newQuantity * item.pricePerUnit }
            : item,
        ),
      )
    }
  }

  const removeItem = (ingredientId: number) => {
    setOrderItems(orderItems.filter((item) => item.ingredientId !== ingredientId))
  }

  const getTotalCost = () => {
    return orderItems.reduce((sum, item) => sum + item.total, 0)
  }

  const handleUpdateOrder = () => {
    if (!selectedSupplier || orderItems.length === 0) return

    const updatedOrder: Order = {
      ...order,
      supplier: selectedSupplier.name,
      status: orderType,
      items: orderItems,
      total: getTotalCost(),
      notes: notes || undefined,
    }

    onOrderUpdate(updatedOrder)
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Order #{order.id.toString().padStart(4, "0")}</DialogTitle>
          <DialogDescription>Modify order details and items</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Supplier Selection */}
          <div>
            <Label>Supplier</Label>
            <Select
              value={selectedSupplier?.id.toString() || ""}
              onValueChange={(value) => {
                const supplier = suppliers.find((s) => s.id.toString() === value)
                setSelectedSupplier(supplier || null)
                setOrderItems([]) // Clear items when supplier changes
              }}
            >
              <SelectTrigger className="mt-2">
                <SelectValue placeholder="Choose a supplier" />
              </SelectTrigger>
              <SelectContent>
                {suppliers.map((supplier) => (
                  <SelectItem key={supplier.id} value={supplier.id.toString()}>
                    <div className="flex items-center space-x-2">
                      <Building2 className="h-4 w-4" />
                      <span>{supplier.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Order Status Selection */}
          <div>
            <Label>Order Status</Label>
            <RadioGroup value={orderType} onValueChange={setOrderType} className="mt-2">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="waiting_to_be_placed" id="edit-waiting" />
                <Label htmlFor="edit-waiting">Waiting to be Placed</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="scheduled_order" id="edit-scheduled" />
                <Label htmlFor="edit-scheduled">Scheduled Order</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="pending" id="edit-pending" />
                <Label htmlFor="edit-pending">Pending</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="completed" id="edit-completed" />
                <Label htmlFor="edit-completed">Completed</Label>
              </div>
            </RadioGroup>
          </div>

          {selectedSupplier && (
            <>
              {/* Available Ingredients */}
              <div>
                <Label>Available Ingredients</Label>
                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3 max-h-64 overflow-y-auto border rounded-lg p-4">
                  {availableIngredients.length === 0 ? (
                    <div className="col-span-2 text-center py-8 text-gray-500">
                      {orderItems.length > 0
                        ? "All available ingredients have been added to your order"
                        : "No ingredients available for this supplier"}
                    </div>
                  ) : (
                    availableIngredients.map((ingredient) => (
                      <Card key={ingredient.id} className="cursor-pointer hover:border-purple-300 transition-colors">
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <h4 className="font-medium">{ingredient.name}</h4>
                              <p className="text-sm text-gray-600">{ingredient.description}</p>
                              <div className="flex items-center space-x-2 mt-2">
                                <Badge variant="outline" className="text-xs">
                                  {ingredient.category}
                                </Badge>
                                <span className="text-sm font-medium">
                                  ${ingredient.pricePerUnit.toFixed(2)}/{ingredient.unit}
                                </span>
                              </div>
                            </div>
                            <Button size="sm" onClick={() => addIngredient(ingredient)} className="ml-2">
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </div>

              {/* Order Items */}
              {orderItems.length > 0 && (
                <div>
                  <Label>Order Items</Label>
                  <div className="mt-2 space-y-3 border rounded-lg p-4">
                    {orderItems.map((item) => (
                      <div
                        key={item.ingredientId}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                      >
                        <div className="flex-1">
                          <h4 className="font-medium">{item.name}</h4>
                          <p className="text-sm text-gray-600">
                            ${item.pricePerUnit.toFixed(2)} per {item.unit}
                          </p>
                        </div>
                        <div className="flex items-center space-x-3">
                          <div className="flex items-center space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateQuantity(item.ingredientId, item.quantity - 1)}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="text-sm font-medium w-16 text-center">
                              {item.quantity} {item.unit}
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateQuantity(item.ingredientId, item.quantity + 1)}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                          <div className="text-right w-20">
                            <p className="font-medium">${item.total.toFixed(2)}</p>
                          </div>
                          <Button size="sm" variant="ghost" onClick={() => removeItem(item.ingredientId)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}

                    <div className="border-t pt-3">
                      <div className="flex justify-between items-center">
                        <span className="text-lg font-semibold">Total:</span>
                        <span className="text-lg font-bold text-purple-600">${getTotalCost().toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Order Notes */}
              <div>
                <Label htmlFor="edit-order-notes">Order Notes (Optional)</Label>
                <Textarea
                  id="edit-order-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add any special instructions or notes for this order..."
                  rows={3}
                  className="mt-2"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end space-x-2 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleUpdateOrder}
            disabled={!selectedSupplier || orderItems.length === 0}
            className="bg-purple-600 hover:bg-purple-700 text-white"
          >
            Update Order
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Updated SuppliersManagement component
function SuppliersManagement({
  suppliers,
  onClose,
  onDeleteConfirm,
  onSuppliersUpdate,
}: {
  suppliers: Supplier[]
  onClose: () => void
  onDeleteConfirm: (supplier: Supplier) => void
  onSuppliersUpdate: (suppliers: Supplier[]) => void
}) {
  const [localSuppliers, setLocalSuppliers] = useState<Supplier[]>(suppliers)
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    location: "",
    categories: [] as string[],
  })

  // Update local suppliers when prop changes
  React.useEffect(() => {
    setLocalSuppliers(suppliers)
  }, [suppliers])

  const availableCategories = [
    "Vegetables",
    "Fruits",
    "Herbs",
    "Meat",
    "Poultry",
    "Seafood",
    "Dairy",
    "Eggs",
    "Grains",
    "Spices",
  ]

  const handleSave = () => {
    let updatedSuppliers: Supplier[]

    if (editingSupplier) {
      updatedSuppliers = localSuppliers.map((supplier) =>
        supplier.id === editingSupplier.id ? { ...supplier, ...formData } : supplier,
      )
      setEditingSupplier(null)
    } else {
      const newSupplier: Supplier = {
        id: Math.max(...localSuppliers.map((s) => s.id), 0) + 1,
        totalOrders: 0,
        ...formData,
      }
      updatedSuppliers = [...localSuppliers, newSupplier]
      setIsCreating(false)
    }

    setLocalSuppliers(updatedSuppliers)
    onSuppliersUpdate(updatedSuppliers)
    resetForm()
  }

  const resetForm = () => {
    setFormData({
      name: "",
      email: "",
      phone: "",
      location: "",
      categories: [],
    })
  }

  const handleEdit = (supplier: Supplier) => {
    setEditingSupplier(supplier)
    setFormData({
      name: supplier.name,
      email: supplier.email || "",
      phone: supplier.phone || "",
      location: supplier.location,
      categories: supplier.categories || [],
    })
  }

  const handleDelete = (supplier: Supplier) => {
    onDeleteConfirm(supplier)
  }

  const handleCreate = () => {
    setIsCreating(true)
    resetForm()
  }

  const handleCancel = () => {
    setEditingSupplier(null)
    setIsCreating(false)
    resetForm()
  }

  const toggleCategory = (category: string) => {
    setFormData((prev) => ({
      ...prev,
      categories: prev.categories.includes(category)
        ? prev.categories.filter((c) => c !== category)
        : [...prev.categories, category],
    }))
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Supplier Management</h3>
        <Button onClick={handleCreate} className="flex items-center space-x-2">
          <Plus className="h-4 w-4" />
          <span>Add Supplier</span>
        </Button>
      </div>

      <div className="max-h-96 overflow-y-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Supplier Name</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Categories</TableHead>
              <TableHead className="w-24">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {localSuppliers.map((supplier) => (
              <TableRow key={supplier.id}>
                <TableCell className="font-medium">{supplier.name}</TableCell>
                <TableCell>
                  <div className="space-y-1">
                    {supplier.email && (
                      <div className="flex items-center space-x-1 text-sm">
                        <Mail className="h-3 w-3" />
                        <span>{supplier.email}</span>
                      </div>
                    )}
                    {supplier.phone && (
                      <div className="flex items-center space-x-1 text-sm">
                        <Phone className="h-3 w-3" />
                        <span>{supplier.phone}</span>
                      </div>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center space-x-1">
                    <MapPin className="h-3 w-3" />
                    <span className="text-sm">{supplier.location}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {supplier.categories.slice(0, 2).map((category) => (
                      <Badge key={category} variant="outline" className="text-xs">
                        {category}
                      </Badge>
                    ))}
                    {supplier.categories.length > 2 && (
                      <Badge variant="outline" className="text-xs">
                        +{supplier.categories.length - 2}
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleEdit(supplier)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit Supplier
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleDelete(supplier)}>
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete Supplier
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Edit/Create Form Modal */}
      <Dialog open={!!editingSupplier || isCreating} onOpenChange={handleCancel}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingSupplier ? "Edit Supplier" : "Create New Supplier"}</DialogTitle>
            <DialogDescription>
              {editingSupplier ? "Update supplier information" : "Add a new supplier to your database"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="supplier-name">Supplier Name</Label>
                <Input
                  id="supplier-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Company name"
                />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="contact@supplier.com"
                />
              </div>
              <div>
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="555-0123"
                />
              </div>
              <div>
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="City, State"
                />
              </div>
            </div>

            <div>
              <Label>Categories</Label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {availableCategories.map((category) => (
                  <div key={category} className="flex items-center space-x-2">
                    <Checkbox
                      id={`category-${category}`}
                      checked={formData.categories.includes(category)}
                      onCheckedChange={() => toggleCategory(category)}
                    />
                    <Label htmlFor={`category-${category}`} className="text-sm">
                      {category}
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end space-x-2 mt-4">
            <Button variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            <Button onClick={handleSave}>{editingSupplier ? "Update" : "Create"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
