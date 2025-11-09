"use client"

import * as React from "react"
import { useState } from "react"
import {
  Search,
  MoreHorizontal,
  X,
  TrendingUp,
  Package,
  DollarSign,
  AlertTriangle,
  Plus,
  Minus,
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
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { UnitsManagement as UnitsManagementComponent } from "@/components/units-management"
import { SuppliersManagement as SuppliersManagementComponent } from "@/components/suppliers-management"
import { IngredientForm as IngredientFormComponent } from "@/components/ingredient-form"
import { AdvancedFilters as AdvancedFiltersComponent } from "@/components/advanced-filters"

// Mock data (same as provided in original snippet)
const inventoryData = [
  {
    id: 1,
    ingredient: "Tomatoes",
    totalUsed: "50 lbs",
    remaining: 45,
    costPerUnit: 1.5,
    totalCost: 75.0,
    threshold: 20,
    usedIn: ["Marinara Sauce", "House Salad", "Bruschetta", "Pizza Margherita"],
    supplier: "Fresh Farm Co",
    lastReceived: "2025-01-20",
  },
  {
    id: 2,
    ingredient: "Onions",
    totalUsed: "30 lbs",
    remaining: 25,
    costPerUnit: 0.8,
    totalCost: 24.0,
    threshold: 15,
    usedIn: ["French Onion Soup", "Burger Toppings", "Stir Fry"],
    supplier: "Valley Produce",
    lastReceived: "2025-01-19",
  },
  {
    id: 3,
    ingredient: "Steak",
    totalUsed: "10 lbs",
    remaining: 8,
    costPerUnit: 2.0,
    totalCost: 20.0,
    threshold: 12,
    usedIn: ["Ribeye Steak", "Steak Sandwich", "Beef Stir Fry"],
    supplier: "Prime Meats Ltd",
    lastReceived: "2025-01-18",
  },
  {
    id: 4,
    ingredient: "Corn",
    totalUsed: "5 lbs",
    remaining: 4,
    costPerUnit: 3.0,
    totalCost: 15.0,
    threshold: 8,
    usedIn: ["Corn Chowder", "Mexican Bowl", "Side Vegetables"],
    supplier: "Fresh Farm Co",
    lastReceived: "2025-01-17",
  },
  {
    id: 5,
    ingredient: "Cheese",
    totalUsed: "20 lbs",
    remaining: 18,
    costPerUnit: 4.0,
    totalCost: 80.0,
    threshold: 10,
    usedIn: ["Pizza", "Pasta Dishes", "Grilled Cheese", "Salads"],
    supplier: "Dairy Fresh",
    lastReceived: "2025-01-21",
  },
]

const usageChartData = [
  { date: "Jun 18", usage: 12 },
  { date: "Jun 19", usage: 15 },
  { date: "Jun 20", usage: 8 },
  { date: "Jun 21", usage: 18 },
  { date: "Jun 22", usage: 14 },
]

const predictedChartData = [
  ...usageChartData,
  { date: "Jun 23", usage: 16, predicted: true },
  { date: "Jun 24", usage: 13, predicted: true },
  { date: "Jun 25", usage: 17, predicted: true },
  { date: "Jun 26", usage: 15, predicted: true },
  { date: "Jun 27", usage: 19, predicted: true },
]

const unitsData = [
  { id: 1, name: "lbs", fullName: "Pounds" },
  { id: 2, name: "kg", fullName: "Kilograms" },
  { id: 3, name: "oz", fullName: "Ounces" },
  { id: 4, name: "each", fullName: "Each" },
  { id: 5, name: "pint", fullName: "Pint" },
]

const suppliersData = [
  {
    id: 1,
    name: "Fresh Farm Co",
    contactName: "John Smith",
    phone: "555-0123",
    email: "john@freshfarm.com",
    address: "123 Farm Rd",
    city: "Farmville",
    state: "CA",
    zipCode: "90210",
  },
  {
    id: 2,
    name: "Valley Produce",
    contactName: "Sarah Johnson",
    phone: "555-0456",
    email: "sarah@valleyproduce.com",
    address: "456 Valley St",
    city: "Valley City",
    state: "CA",
    zipCode: "90211",
  },
  {
    id: 3,
    name: "Prime Meats Ltd",
    contactName: "Mike Wilson",
    phone: "555-0789",
    email: "mike@primemeats.com",
    address: "789 Meat Ave",
    city: "Meattown",
    state: "CA",
    zipCode: "90212",
  },
  {
    id: 4,
    name: "Dairy Fresh",
    contactName: "Lisa Brown",
    phone: "555-0321",
    email: "lisa@dairyfresh.com",
    address: "321 Dairy Ln",
    city: "Dairy City",
    state: "CA",
    zipCode: "90213",
  },
]

const cogsData = [
  { date: "Jun 18", cogs: 28.5, revenue: 850 },
  { date: "Jun 19", cogs: 32.1, revenue: 920 },
  { date: "Jun 20", cogs: 25.8, revenue: 780 },
  { date: "Jun 21", cogs: 35.2, revenue: 1050 },
  { date: "Jun 22", cogs: 30.7, revenue: 890 },
]

export default function InventoryDashboard() {
  const [searchTerm, setSearchTerm] = useState("")
  const [filterLowStock, setFilterLowStock] = useState(false)
  const [selectedIngredient, setSelectedIngredient] = useState<(typeof inventoryData)[0] | null>(null)
  const [expandedRow, setExpandedRow] = useState<number | null>(null)
  const [receiveStockModal, setReceiveStockModal] = useState<(typeof inventoryData)[0] | null>(null)
  const [wasteModal, setWasteModal] = useState<(typeof inventoryData)[0] | null>(null)
  const [spendBreakdownModal, setSpendBreakdownModal] = useState(false)
  const [activeTab, setActiveTab] = useState("history")

  const [unitsModal, setUnitsModal] = useState(false)
  const [suppliersModal, setSuppliersModal] = useState(false)
  const [ingredientModal, setIngredientModal] = useState<{ mode: "create" | "edit"; ingredient?: any } | null>(null)
  const [advancedFiltersModal, setAdvancedFiltersModal] = useState(false)
  const [activeFilters, setActiveFilters] = useState<any[]>([])
  const [savedFilters, setSavedFilters] = useState<any[]>([])
  const [showPrediction, setShowPrediction] = useState(false)

  // Calculate KPIs
  const lowStockItems = inventoryData.filter((item) => item.remaining <= item.threshold)
  const mostUsedItem = inventoryData.reduce((prev, current) =>
    Number.parseFloat(prev.totalUsed) > Number.parseFloat(current.totalUsed) ? prev : current,
  )
  const weeklySpend = inventoryData.reduce((sum, item) => sum + item.totalCost, 0)

  // Filter data
  const filteredData = inventoryData.filter((item) => {
    const matchesSearch = item.ingredient.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesFilter = filterLowStock ? item.remaining <= item.threshold : true
    return matchesSearch && matchesFilter
  })

  const handleKPIClick = (type: string) => {
    switch (type) {
      case "lowStock":
        setFilterLowStock(true)
        setSearchTerm("")
        break
      case "mostUsed":
        setSelectedIngredient(mostUsedItem)
        setActiveTab("history")
        document.getElementById("usage-trends")?.scrollIntoView({ behavior: "smooth" })
        break
      case "weeklySpend":
        setSpendBreakdownModal(true)
        break
    }
  }

  const clearFilter = () => {
    setFilterLowStock(false)
    setSearchTerm("")
  }

  const handleRowClick = (item: (typeof inventoryData)[0]) => {
    setExpandedRow(expandedRow === item.id ? null : item.id)
  }

  const handleReceiveStock = (ingredient: (typeof inventoryData)[0], quantity: number, cost: number) => {
    console.log(`Received ${quantity} units of ${ingredient.ingredient} at $${cost} per unit`)
    setReceiveStockModal(null)
  }

  const handleLogWaste = (ingredient: (typeof inventoryData)[0], quantity: number, reason: string) => {
    console.log(`Logged ${quantity} units of ${ingredient.ingredient} as waste due to ${reason}`)
    setWasteModal(null)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div className="flex-1 max-w-md">
              <h1 className="text-3xl font-bold text-gray-900">Inventory Management</h1>
              <p className="text-gray-600 mt-1">Manage your ingredients efficiently and effectively.</p>
            </div>
            <div className="flex space-x-4">
              <Select defaultValue="17-mile-road">
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="17-mile-road">17 Mile Road</SelectItem>
                  <SelectItem value="downtown">Downtown Location</SelectItem>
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
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card
            className="cursor-pointer hover:shadow-md hover:border-purple-200 transition-all"
            onClick={() => handleKPIClick("lowStock")}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Low Stock Items</CardTitle>
              <AlertTriangle className="h-4 w-4 text-orange-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{lowStockItems.length} Ingredients</div>
              <p className="text-xs text-muted-foreground">Click to reveal which ones are below threshold</p>
            </CardContent>
          </Card>

          <Card
            className="cursor-pointer hover:shadow-md hover:border-purple-200 transition-all"
            onClick={() => handleKPIClick("mostUsed")}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Most Used</CardTitle>
              <TrendingUp className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{mostUsedItem.ingredient}</div>
              <p className="text-xs text-muted-foreground">Click to reveal which ones are below threshold</p>
            </CardContent>
          </Card>

          <Card
            className="cursor-pointer hover:shadow-md hover:border-purple-200 transition-all"
            onClick={() => handleKPIClick("weeklySpend")}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Weekly Spend</CardTitle>
              <DollarSign className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${weeklySpend.toFixed(0)}</div>
              <p className="text-xs text-muted-foreground">Last week: $390</p>
            </CardContent>
          </Card>
        </div>

        {/* Management Actions */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div className="flex space-x-3">
              <Button
                variant="outline"
                className="border-purple-200 hover:bg-purple-50 hover:border-purple-300"
                onClick={() => setUnitsModal(true)}
              >
                Manage Units
              </Button>
              <Button
                variant="outline"
                className="border-purple-200 hover:bg-purple-50 hover:border-purple-300"
                onClick={() => setSuppliersModal(true)}
              >
                Manage Suppliers
              </Button>
              <Button
                variant="outline"
                className="border-purple-200 hover:bg-purple-50 hover:border-purple-300"
                onClick={() => setIngredientModal({ mode: "create" })}
              >
                Add Ingredient
              </Button>
            </div>
            <Button variant="outline" onClick={() => setAdvancedFiltersModal(true)}>
              Advanced Filters
            </Button>
          </div>
        </div>

        {/* Search and Filter */}
        <div className="mb-6">
          <div className="flex items-center space-x-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search ingredients"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 focus:border-purple-300 focus:ring-purple-200"
              />
            </div>
            {filterLowStock && (
              <Button variant="outline" onClick={clearFilter} className="flex items-center space-x-2">
                <X className="h-4 w-4" /> <span>Clear Filter</span>
              </Button>
            )}
          </div>
        </div>

        {/* Inventory Table */}
        <Card className="mb-8">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ingredient</TableHead>
                <TableHead>Total Quantity Used</TableHead>
                <TableHead className="flex items-center space-x-1">
                  <span>Quantity Remaining</span>
                  <div className="relative group">
                    <AlertTriangle className="h-3 w-3 text-gray-400 cursor-help" />
                    <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                      This is your theoretical on-hand quantity. For 100% accuracy, perform a stock take.
                    </div>
                  </div>
                </TableHead>
                <TableHead>Cost per Unit</TableHead>
                <TableHead>Total Cost</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredData.map((item) => (
                <React.Fragment key={item.id}>
                  <TableRow
                    className="cursor-pointer hover:bg-purple-50 transition-colors"
                    onClick={() => handleRowClick(item)}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center space-x-2">
                        <span>{item.ingredient}</span>
                        {item.remaining <= item.threshold && (
                          <Badge variant="destructive" className="text-xs">
                            Low Stock
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{item.totalUsed}</TableCell>
                    <TableCell>
                      <span className={item.remaining <= item.threshold ? "text-red-600 font-semibold" : ""}>
                        {item.remaining} lbs
                      </span>
                    </TableCell>
                    <TableCell>${item.costPerUnit.toFixed(2)}</TableCell>
                    <TableCell>${item.totalCost.toFixed(2)}</TableCell>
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
                            <Package className="mr-2 h-4 w-4" /> Receive Stock
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              setWasteModal(item)
                            }}
                          >
                            <Minus className="mr-2 h-4 w-4" /> Log Waste
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Plus className="mr-2 h-4 w-4" /> Add to Purchase Order
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                  {expandedRow === item.id && (
                    <TableRow>
                      <TableCell colSpan={6} className="bg-gray-50 p-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                          {/* Individual Ingredient COGS Chart */}
                          <div>
                            <div className="flex items-center justify-between mb-4">
                              <h4 className="font-semibold">Cost of Goods Sold - {item.ingredient}</h4>
                              <Button variant="outline" size="sm" onClick={() => setShowPrediction(!showPrediction)}>
                                {showPrediction ? "Hide" : "Show"} Prediction
                              </Button>
                            </div>
                            <div className="h-64">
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
                            {showPrediction && (
                              <div className="mt-2 text-sm text-gray-600">
                                Dotted line shows predicted COGS percentage for next 3 days based on historical trends.
                              </div>
                            )}
                          </div>

                          {/* Used in and settings */}
                          <div className="space-y-4">
                            <div>
                              <h4 className="font-semibold mb-4">Used In</h4>
                              <div className="space-y-2">
                                {item.usedIn.map((menuItem, index) => (
                                  <div
                                    key={index}
                                    className="flex items-center space-x-2 p-2 bg-white rounded border border-purple-100"
                                  >
                                    <div className="w-2 h-2 bg-purple-500 rounded-full" />
                                    <span className="text-sm">{menuItem}</span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="p-3 bg-purple-50 rounded space-y-3 border border-purple-100">
                              <div className="text-sm text-gray-600">
                                <div>
                                  Supplier: <span className="font-medium">{item.supplier}</span>
                                </div>
                                <div>
                                  Last Received: <span className="font-medium">{item.lastReceived}</span>
                                </div>
                              </div>

                              <div className="flex items-center space-x-2">
                                <Label htmlFor="threshold" className="text-sm">
                                  Reorder Threshold:
                                </Label>
                                <Input
                                  id="threshold"
                                  type="number"
                                  defaultValue={item.threshold}
                                  className="w-20 h-8"
                                  onChange={(e) => {
                                    console.log(`Updated threshold for ${item.ingredient} to ${e.target.value}`)
                                  }}
                                />
                                <span className="text-sm text-gray-500">lbs</span>
                              </div>

                              <div className="flex space-x-2">
                                <Button size="sm" variant="outline" onClick={() => setIngredientModal({ mode: "edit", ingredient: item })}>
                                  Edit Ingredient
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
        </Card>

        {/* Usage Trends */}
        <div id="usage-trends" className="mb-8">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Cost of Goods Sold (COGS) Trends</CardTitle>
                  <p className="text-sm text-gray-600 mt-1">Track COGS as percentage of revenue over time</p>
                </div>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowPrediction(!showPrediction)}
                    className="flex items-center space-x-1"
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
              <div className="mt-4 text-sm text-gray-600">
                {showPrediction && "Dotted line shows predicted COGS percentage for next 3 days based on historical trends."}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modals */}
      <Dialog open={!!receiveStockModal} onOpenChange={() => setReceiveStockModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Receive Stock - {receiveStockModal?.ingredient}</DialogTitle>
            <DialogDescription>Add new inventory to your stock levels</DialogDescription>
          </DialogHeader>
          <ReceiveStockForm ingredient={receiveStockModal} onSubmit={handleReceiveStock} onCancel={() => setReceiveStockModal(null)} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!wasteModal} onOpenChange={() => setWasteModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Waste - {wasteModal?.ingredient}</DialogTitle>
            <DialogDescription>Record wasted inventory for tracking purposes</DialogDescription>
          </DialogHeader>
          <LogWasteForm ingredient={wasteModal} onSubmit={handleLogWaste} onCancel={() => setWasteModal(null)} />
        </DialogContent>
      </Dialog>

      <Dialog open={spendBreakdownModal} onOpenChange={setSpendBreakdownModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Weekly Spend Breakdown</DialogTitle>
            <DialogDescription>Detailed breakdown of your weekly ingredient spending</DialogDescription>
          </DialogHeader>
          <SpendBreakdown onClose={() => setSpendBreakdownModal(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={unitsModal} onOpenChange={setUnitsModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Manage Units</DialogTitle>
            <DialogDescription>Create, edit, and delete units of measurement</DialogDescription>
          </DialogHeader>
          <UnitsManagementComponent onClose={() => setUnitsModal(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={suppliersModal} onOpenChange={setSuppliersModal}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Manage Suppliers</DialogTitle>
            <DialogDescription>Create, edit, and delete supplier information</DialogDescription>
          </DialogHeader>
          <SuppliersManagementComponent onClose={() => setSuppliersModal(false)} onDeleteConfirm={() => { }} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!ingredientModal} onOpenChange={() => setIngredientModal(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{ingredientModal?.mode === "create" ? "Add New Ingredient" : "Edit Ingredient"}</DialogTitle>
            <DialogDescription>
              {ingredientModal?.mode === "create" ? "Create a new ingredient for your inventory" : "Update ingredient information"}
            </DialogDescription>
          </DialogHeader>
          <IngredientFormComponent
            mode={ingredientModal?.mode || "create"}
            ingredient={ingredientModal?.ingredient}
            onClose={() => setIngredientModal(null)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={advancedFiltersModal} onOpenChange={setAdvancedFiltersModal}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Advanced Filters</DialogTitle>
            <DialogDescription>Create complex, stackable filters for your inventory</DialogDescription>
          </DialogHeader>
          <AdvancedFiltersComponent
            onClose={() => setAdvancedFiltersModal(false)}
            onApplyFilters={setActiveFilters}
            savedFilters={savedFilters}
            onSaveFilter={(filter) => setSavedFilters([...savedFilters, filter])}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ----- Helper Components -----
function ReceiveStockForm({
  ingredient,
  onSubmit,
  onCancel,
}: {
  ingredient: any
  onSubmit: (ingredient: any, quantity: number, cost: number) => void
  onCancel: () => void
}) {
  const [quantity, setQuantity] = useState("")
  const [cost, setCost] = useState(ingredient?.costPerUnit.toString() || "")
  const [supplier, setSupplier] = useState(ingredient?.supplier || "")
  const [expirationDate, setExpirationDate] = useState("")
  const [units, setUnits] = useState(ingredient?.unit || "lbs")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(ingredient, Number.parseFloat(quantity), Number.parseFloat(cost))
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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
        <Label htmlFor="cost">Cost per Unit</Label>
        <Input
          id="cost"
          type="number"
          step="0.01"
          value={cost}
          onChange={(e) => setCost(e.target.value)}
          placeholder="Enter cost per unit"
          required
        />
      </div>

      <div>
        <Label htmlFor="units">Units</Label>
        <Select value={units} onValueChange={setUnits}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="lbs">lbs (Pounds)</SelectItem>
            <SelectItem value="kg">kg (Kilograms)</SelectItem>
            <SelectItem value="oz">oz (Ounces)</SelectItem>
            <SelectItem value="each">each (Each)</SelectItem>
            <SelectItem value="pint">pint (Pint)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label htmlFor="supplier">Supplier</Label>
        <Select value={supplier} onValueChange={setSupplier}>
          <SelectTrigger>
            <SelectValue />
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
        <Button type="submit" className="bg-purple-600 hover:bg-purple-700">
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
  ingredient: any
  onSubmit: (ingredient: any, quantity: number, reason: string) => void
  onCancel: () => void
}) {
  const [quantity, setQuantity] = useState("")
  const [reason, setReason] = useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(ingredient, Number.parseFloat(quantity), reason)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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
        <Label htmlFor="reason">Reason</Label>
        <Select value={reason} onValueChange={setReason} required>
          <SelectTrigger>
            <SelectValue placeholder="Select reason" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="spoilage">Spoilage</SelectItem>
            <SelectItem value="prep-error">Prep Error</SelectItem>
            <SelectItem value="dropped">Dropped</SelectItem>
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

function SpendBreakdown({ onClose }: { onClose: () => void }) {
  const topSpenders = [
    { ingredient: "Cheese", cost: 80.0, percentage: 37 },
    { ingredient: "Tomatoes", cost: 75.0, percentage: 35 },
    { ingredient: "Onions", cost: 24.0, percentage: 11 },
    { ingredient: "Steak", cost: 20.0, percentage: 9 },
    { ingredient: "Corn", cost: 15.0, percentage: 7 },
  ]

  const supplierBreakdown = [
    { supplier: "Fresh Farm Co", cost: 90.0, percentage: 42 },
    { supplier: "Dairy Fresh", cost: 80.0, percentage: 37 },
    { supplier: "Valley Produce", cost: 24.0, percentage: 11 },
    { supplier: "Prime Meats Ltd", cost: 20.0, percentage: 9 },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h4 className="font-semibold mb-3">Top 5 Costliest Ingredients</h4>
        <div className="space-y-2">
          {topSpenders.map((item, index) => (
            <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
              <span className="text-sm font-medium">{item.ingredient}</span>
              <div className="flex items-center space-x-2">
                <span className="text-sm">${item.cost.toFixed(2)}</span>
                <span className="text-xs text-gray-500">({item.percentage}%)</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h4 className="font-semibold mb-3">Spend by Supplier</h4>
        <div className="space-y-2">
          {supplierBreakdown.map((item, index) => (
            <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
              <span className="text-sm font-medium">{item.supplier}</span>
              <div className="flex items-center space-x-2">
                <span className="text-sm">${item.cost.toFixed(2)}</span>
                <span className="text-xs text-gray-500">({item.percentage}%)</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  )
} 