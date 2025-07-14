"use client"

import React from "react"
import { useState, useRef, useEffect } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import dynamic from "next/dynamic"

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

// Import real hooks
import { useSupplierManagement } from "@/hooks/use-inventory"
import { useLocationInventory } from "@/hooks/use-inventory"
import { formatPrice, formatLastUpdated } from "@/utils/inventory-utils"

// Updated interfaces to match real data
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
  supplierId: number
  supplierName: string
  orderDate: string
  expectedDelivery?: string
  status: string
  totalAmount: number
  formattedTotal: string
  itemCount: number
  items: OrderItem[]
  notes?: string
}

interface Supplier {
  id: number
  name: string
  email?: string | null
  phone?: string | null
  address?: string | null
  categories: string[]
  orderCount: number
  totalSpent: number
  lastOrderDate?: string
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

// Renamed main component
function SupplierManagementComponent() {
  // --- Hard-coded demo data --------------------------------------------------
  // These will be used as a fallback until the backend/API is wired up.
  const hardcodedSuppliers: Supplier[] = [
    {
      id: 1,
      name: "Fresh Farm Co",
      email: "sales@freshfarm.com",
      phone: "555-1234",
      address: "123 Farm Lane, Countryside",
      categories: ["Vegetables", "Fruits"],
      // orderCount and totalSpent will be derived dynamically
    } as Supplier,
    {
      id: 2,
      name: "Prime Meats Ltd",
      email: "orders@primemeats.com",
      phone: "555-5678",
      address: "456 Butcher Blvd, City Centre",
      categories: ["Meat"],
    } as Supplier,
    {
      id: 3,
      name: "Dairy Fresh",
      email: "hello@dairyfresh.com",
      phone: "555-9012",
      address: "789 Milk St, Pasture Town",
      categories: ["Dairy"],
    } as Supplier,
  ];

  const hardcodedOrders: Order[] = [
    {
      id: 1,
      supplierId: 1,
      supplierName: "Fresh Farm Co",
      orderDate: "07/05/2025 06:53 PM",
      status: "waiting_to_be_placed",
      totalAmount: 23.25,
      formattedTotal: "$23.25",
      itemCount: 2,
      items: [
        {
          ingredientId: 1,
          name: "Tomatoes",
          quantity: 4,
          unit: "kg",
          pricePerUnit: 3.5,
          total: 14,
        },
        {
          ingredientId: 2,
          name: "Lettuce",
          quantity: 3,
          unit: "units",
          pricePerUnit: 3.0833,
          total: 9.25,
        },
      ],
    },
    {
      id: 2,
      supplierId: 2,
      supplierName: "Prime Meats Ltd",
      orderDate: "2025-07-04T14:15:00Z",
      status: "waiting_to_be_placed",
      totalAmount: 320,
      formattedTotal: "$320.00",
      itemCount: 2,
      items: [
        {
          ingredientId: 3,
          name: "Beef Sirloin",
          quantity: 20,
          unit: "kg",
          pricePerUnit: 10,
          total: 200,
        },
        {
          ingredientId: 4,
          name: "Pork Belly",
          quantity: 15,
          unit: "kg",
          pricePerUnit: 8,
          total: 120,
        },
      ],
    },
    {
      id: 3,
      supplierId: 3,
      supplierName: "Dairy Fresh",
      orderDate: "2025-07-06T09:00:00Z",
      status: "scheduled_order",
      totalAmount: 135,
      formattedTotal: "$135.00",
      itemCount: 2,
      items: [
        {
          ingredientId: 5,
          name: "Whole Milk",
          quantity: 30,
          unit: "ltr",
          pricePerUnit: 2.5,
          total: 75,
        },
        {
          ingredientId: 6,
          name: "Cheddar Cheese",
          quantity: 10,
          unit: "kg",
          pricePerUnit: 6,
          total: 60,
        },
      ],
    },
  ];
  // -------------------------------------------------------------------------

  // Helper to attach metrics (orderCount & totalSpent) derived from orders
  const attachSupplierMetrics = (suppliers: Supplier[], orders: Order[]): Supplier[] => {
    return suppliers.map((supplier) => {
      const supplierOrders = orders.filter((o) => o.supplierId === supplier.id)
      const orderCount = supplierOrders.length
      const totalSpent = supplierOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0)
      const lastOrderDate =
        supplierOrders.sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime())[0]?.orderDate

      return {
        ...supplier,
        orderCount,
        totalSpent,
        lastOrderDate,
      }
    })
  }

  const suppliersFallback = attachSupplierMetrics(hardcodedSuppliers, hardcodedOrders)

  // Real hooks for data management
  const {
    suppliersList,
    ordersList,
    loading,
    error,
    selectedLocationId,
    setSelectedLocationId,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    createSupplierOrder,
    updateSupplierOrder,
    deleteSupplierOrder,
    addSupplierOrderItem,
    updateSupplierOrderItem,
    removeSupplierOrderItem,
  } = useSupplierManagement(1) // Using location ID 1 for now

  // UI State (falls back to hard-coded data if hooks return empty arrays)
  const [suppliers, setSuppliers] = useState(
    suppliersList && suppliersList.length > 0
      ? suppliersList.map((s: any) => ({ ...s, categories: s.categories || [] }))
      : suppliersFallback,
  )
  const [orders, setOrders] = useState(
    ordersList && ordersList.length > 0
      ? ordersList.map((o: any) => ({ ...o, orderDate: o.orderDate || new Date().toISOString() }))
      : hardcodedOrders,
  )
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [supplierFilter, setSupplierFilter] = useState("all")
  const [viewMode, setViewMode] = useState<"orders" | "suppliers">("orders")
  const [categoryFilters, setCategoryFilters] = useState<string[]>([])

  // Add the missing tabsRef
  const tabsRef = useRef<HTMLDivElement>(null)

  // Modal states
  const [createOrderModal, setCreateOrderModal] = useState(false)
  const [editOrderModal, setEditOrderModal] = useState<any>(null)
  const [orderSuccessModal, setOrderSuccessModal] = useState<{ orderId: string; supplier: string } | null>(null)
  const [supplierHistoryModal, setSupplierHistoryModal] = useState<any>(null)
  const [supplierDetailsModal, setSupplierDetailsModal] = useState<any>(null)
  const [deleteConfirmModal, setDeleteConfirmModal] = useState<any>(null)
  const [orderDetailsModal, setOrderDetailsModal] = useState<any>(null)
  const [cancelOrderModal, setCancelOrderModal] = useState<any>(null)
  const [suppliersModal, setSuppliersModal] = useState(false)
  const [monthlySpendingModal, setMonthlySpendingModal] = useState(false)
  const [preselectedSupplier, setPreselectedSupplier] = useState<any>(null)
  const [scheduledOrdersOpen, setScheduledOrdersOpen] = useState(false)

  // Add missing state for spending analysis
  const [spendingSupplierFilter, setSpendingSupplierFilter] = useState("all")

  // Scheduled orders state
  const [scheduledOrders, setScheduledOrders] = useState<CartItem[]>([])

  // Mock data for now (will be replaced with real data)
  const mockSupplierIngredients: Record<number, SupplierIngredient[]> = {}

  // Mock spending data by supplier (deterministic to avoid hydration issues)
  const generateDeterministicSeries = (base: number) => [
    { month: "Jan", amount: base + 100 },
    { month: "Feb", amount: base + 200 },
    { month: "Mar", amount: base + 300 },
    { month: "Apr", amount: base + 400 },
    { month: "May", amount: base + 500 },
    { month: "Jun", amount: base + 600 },
  ]

  const spendingDataBySupplier: Record<string, Array<{ month: string; amount: number }>> = {
    all: generateDeterministicSeries(1000),
    ...Object.fromEntries(
      suppliers.map((supplier, idx) => [supplier.name, generateDeterministicSeries(500 + idx * 200)])
    ),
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

  // Calculate KPIs
  const pendingOrders = orders.filter((order) => order.status === "pending").length
  const totalSpending = orders.reduce((sum, order) => sum + order.totalAmount, 0)
  const activeSuppliers = suppliers.length
  const scheduledOrdersCount = orders.filter((order) => order.status === "scheduled_order").length

  // Get current month orders for spending breakdown
  const currentMonth = new Date().getMonth()
  const currentYear = new Date().getFullYear()
  const currentMonthOrders = orders.filter((order) => {
    if (!order.orderDate) return false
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

  // Nicely formats an ISO or other date string for the Orders tables
  const formatOrderDate = (dateStr?: string) => {
    if (!dateStr) return "N/A"
    const d = new Date(dateStr)
    return isNaN(d.getTime())
      ? dateStr
      : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) + ","
  }

  const formatOrderTime = (dateStr?: string) => {
    if (!dateStr) return ""
    const d = new Date(dateStr)
    return isNaN(d.getTime()) ? "" : d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })
  }

  // After formatOrderTime definition
  const formatOrderDateWithAt = (dateStr?: string) => {
    const datePart = formatOrderDate(dateStr).replace(/,$/, '')
    const timePart = formatOrderTime(dateStr)
    if (!datePart || !timePart) return datePart || timePart || "N/A"
    return `${datePart} at ${timePart}`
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

  const updateOrderStatus = (orderId: number, newStatus: string) => {
    setOrders(orders.map((order) => (order.id === orderId ? { ...order, status: newStatus } : order)))
  }

  const updateOrder = (updatedOrder: any) => {
    setOrders(orders.map((order) => (order.id === updatedOrder.id ? updatedOrder : order)))
  }

  const toggleCategoryFilter = (category: string) => {
    setCategoryFilters((prev) => (prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category]))
  }

  const handleCreateOrder = (supplier?: any) => {
    setPreselectedSupplier(supplier || null)
    setCreateOrderModal(true)
  }

  const handleEditOrder = (order: any) => {
    setEditOrderModal(order)
  }

  const handleOrderSuccess = (newOrder: any) => {
    setCreateOrderModal(false)
    setOrders([newOrder, ...orders])
    setOrderSuccessModal({ orderId: newOrder.id.toString().padStart(4, "0"), supplier: newOrder.supplierName })
  }

  const handleOrderUpdate = (updatedOrder: any) => {
    setEditOrderModal(null)
    updateOrder(updatedOrder)
  }

  const handlePrintInvoice = (order: any) => {
    const supplierInfo = suppliers.find((s) => s.id === order.supplierId)
    console.log("[PrintReceipt] Supplier Order Data:", { order, supplier: supplierInfo })
    alert(`Printing invoice for Order #${order.id.toString().padStart(4, "0")} - ${order.supplierName}`)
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

  const handleSupplierHistory = (supplier: any) => {
    setSupplierHistoryModal(supplier)
  }

  const handleCancelOrder = (order: any) => {
    setOrders(orders.filter((o) => o.id !== order.id))
    setCancelOrderModal(null)
  }

  const handleDeleteSupplier = (supplier: any) => {
    setSuppliers(suppliers.filter((s) => s.id !== supplier.id))
    setDeleteConfirmModal(null)
  }

  const handleSupplierUpdate = (updatedSuppliers: any[]) => {
    setSuppliers(updatedSuppliers)
  }

  // Filter data
  const filteredOrders = orders
    .filter((order) => {
      const matchesSearch = order.supplierName.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesStatus = statusFilter === "all" ? true : order.status === statusFilter
      const matchesSupplier = supplierFilter === "all" ? true : order.supplierName === supplierFilter
      return matchesSearch && matchesStatus && matchesSupplier
    })
    .sort((a, b) => b.id - a.id) // Sort by descending Order ID (e.g., 003, 002, 001)

  const filteredSuppliers = suppliers.filter((supplier: any) => {
    const matchesSearch =
      supplier.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (supplier.categories || []).some((cat: string) => cat.toLowerCase().includes(searchTerm.toLowerCase()))

    const matchesCategories =
      categoryFilters.length === 0 || categoryFilters.some((filter: string) => (supplier.categories || []).includes(filter))

    return matchesSearch && matchesCategories
  })

  const scheduledOrdersList = orders.filter((order) => order.status === "scheduled_order")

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
            <Tabs value={viewMode} onValueChange={(value: string) => setViewMode(value as "orders" | "suppliers")} className="mb-8">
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
                          <TableHead className="w-1/6 pl-6">Order ID</TableHead>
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
                            <TableCell className="font-medium pl-4">#{order.id.toString().padStart(4, "0")}</TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-2">
                                <Building2 className="h-4 w-4 text-gray-400" />
                                <span>{order.supplierName}</span>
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
                            <TableCell className="font-medium">${order.totalAmount.toFixed(2)}</TableCell>
                            <TableCell>
                              <div className="text-sm">
                                <div>{formatOrderDate(order.orderDate)}</div>
                                <div className="text-gray-500 whitespace-nowrap">{formatOrderTime(order.orderDate)}</div>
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
                                <span className="text-sm">{supplier.address}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {((supplier as any).categories || []).slice(0, 2).map((category: string) => (
                                  <Badge key={category} variant="outline" className="text-xs">
                                    {category}
                                  </Badge>
                                ))}
                                {((supplier as any).categories || []).length > 2 && (
                                  <Badge variant="outline" className="text-xs">
                                    +{((supplier as any).categories || []).length - 2}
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
                      <Tooltip formatter={(value) => [`${value}`, "Spending"]} />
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
                              <span>{order.supplierName}</span>
                            </div>
                          </TableCell>
                          <TableCell>{order.items.length} items</TableCell>
                          <TableCell className="font-medium">${order.totalAmount.toFixed(2)}</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>{formatOrderDate(order.orderDate)}</div>
                              <div className="text-gray-500 whitespace-nowrap">{formatOrderTime(order.orderDate)}</div>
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
                                <span>{order.supplierName}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge className={getStatusColor(order.status)}>{getStatusLabel(order.status)}</Badge>
                            </TableCell>
                            <TableCell>{order.items.length} items</TableCell>
                            <TableCell className="font-medium">${order.totalAmount.toFixed(2)}</TableCell>
                            <TableCell>
                              <div className="text-sm">
                                <div>{formatOrderDate(order.orderDate)}</div>
                                <div className="text-gray-500 whitespace-nowrap">{formatOrderTime(order.orderDate)}</div>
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
                        ${currentMonthOrders.reduce((sum, order) => sum + order.totalAmount, 0).toFixed(2)}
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
                    const supplierOrders = orders.filter((order) => order.supplierName === supplierHistoryModal.name)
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
                                <TableCell className="font-medium">${order.totalAmount.toFixed(2)}</TableCell>
                                <TableCell>
                                  <div className="text-sm">
                                    <div>{formatOrderDate(order.orderDate)}</div>
                                    <div className="text-gray-500 whitespace-nowrap">{formatOrderTime(order.orderDate)}</div>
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
                            <Tooltip formatter={(value) => [`${value}`, "Spending"]} />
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
          suppliers={suppliers as any}
          supplierIngredients={mockSupplierIngredients}
          onOrderSuccess={handleOrderSuccess}
          existingOrders={orders as any}
        />

        {/* Edit Order Modal */}
        {editOrderModal && (
          <EditOrderModal
            open={!!editOrderModal}
            onClose={() => setEditOrderModal(null)}
            order={editOrderModal}
            suppliers={suppliers as any}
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
              suppliers={suppliers as any}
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
                <p className="text-sm text-red-600">{deleteConfirmModal?.address}</p>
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
                    <p className="font-medium">{orderDetailsModal.supplierName}</p>
                  </div>
                  <div>
                    <Label>Order Date & Time</Label>
                    <p>{formatOrderDateWithAt(orderDetailsModal.orderDate)}</p>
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
                    <p className="font-medium text-lg">${orderDetailsModal.totalAmount.toFixed(2)}</p>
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
                        <span className="text-sm">{supplierDetailsModal.address}</span>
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
                      Total orders placed: <span className="font-medium">{supplierDetailsModal.orderCount}</span>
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
                  <p className="text-sm text-red-600">{cancelOrderModal.supplierName}</p>
                  <p className="text-sm text-red-600">
                    ${cancelOrderModal.totalAmount.toFixed(2)} - {cancelOrderModal.items.length} items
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
      supplierId: selectedSupplier.id,
      supplierName: selectedSupplier.name,
      orderDate: new Date().toISOString(),
      status: "waiting_to_be_placed",
      totalAmount: getTotalCost(),
      formattedTotal: `$${getTotalCost().toFixed(2)}`,
      itemCount: orderItems.length,
      items: orderItems,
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
            <RadioGroup value={orderType} onValueChange={(value: string) => setOrderType(value as "waiting_to_be_placed" | "scheduled_order")} className="mt-2">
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
      const supplier = suppliers.find((s) => s.name === order.supplierName)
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
      supplierId: selectedSupplier.id,
      supplierName: selectedSupplier.name,
      status: orderType,
      totalAmount: getTotalCost(),
      formattedTotal: `$${getTotalCost().toFixed(2)}`,
      itemCount: orderItems.length,
      items: orderItems,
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
    address: "",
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
      const newSupplier = {
        id: Math.max(...localSuppliers.map((s) => s.id), 0) + 1,
        totalSpent: 0,
        orderCount: 0,
        lastOrderDate: undefined,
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
      address: "",
      categories: [],
    })
  }

  const handleEdit = (supplier: Supplier) => {
    setEditingSupplier(supplier)
    setFormData({
      name: supplier.name,
      email: supplier.email || "",
      phone: supplier.phone || "",
      address: supplier.address || "",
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
                    <span className="text-sm">{supplier.address}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {((supplier as any).categories || []).slice(0, 2).map((category: string) => (
                      <Badge key={category} variant="outline" className="text-xs">
                        {category}
                      </Badge>
                    ))}
                    {((supplier as any).categories || []).length > 2 && (
                      <Badge variant="outline" className="text-xs">
                        +{((supplier as any).categories || []).length - 2}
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
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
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

const SupplierManagement = () => <SupplierManagementComponent />

export default dynamic(() => Promise.resolve(SupplierManagement), { ssr: false })
