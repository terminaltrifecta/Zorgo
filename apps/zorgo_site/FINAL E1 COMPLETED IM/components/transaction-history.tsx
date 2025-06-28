"use client"
import { useState } from "react"
import { Search, Download, Package, ChefHat, AlertTriangle, TrendingUp, TrendingDown, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DatePickerWithRange } from "@/components/ui/date-range-picker"
import { addDays, format } from "date-fns"
import type { DateRange } from "react-day-picker"

interface Transaction {
  id: number
  ingredient_name: string
  type: "RECEIVE" | "PREP" | "WASTE" | "SALE" | "ADJUSTMENT"
  quantity: number
  cost?: number
  reason?: string
  supplier?: string
  date: Date
  user: string
  location?: string
}

// Extended mock data with more transactions
const mockTransactions: Transaction[] = [
  {
    id: 1,
    ingredient_name: "Tomatoes",
    type: "RECEIVE",
    quantity: 2000.0,
    cost: 50.0,
    supplier: "Fresh Farm Co",
    date: new Date("2024-06-22T10:30:00"),
    user: "John Doe",
    location: "17 Mile Road",
  },
  {
    id: 2,
    ingredient_name: "Marinara Sauce",
    type: "PREP",
    quantity: 5.0,
    reason: "Daily prep batch",
    date: new Date("2024-06-22T14:20:00"),
    user: "Chef Mike",
    location: "17 Mile Road",
  },
  {
    id: 3,
    ingredient_name: "Ground Beef",
    type: "WASTE",
    quantity: -200.0,
    reason: "Spoilage - past expiration",
    date: new Date("2024-06-21T16:45:00"),
    user: "John Doe",
    location: "17 Mile Road",
  },
  {
    id: 4,
    ingredient_name: "Mozzarella Cheese",
    type: "RECEIVE",
    quantity: 1500.0,
    cost: 75.0,
    supplier: "Dairy Fresh",
    date: new Date("2024-06-21T09:15:00"),
    user: "Sarah Wilson",
    location: "17 Mile Road",
  },
  {
    id: 5,
    ingredient_name: "Pizza Dough",
    type: "PREP",
    quantity: 12.0,
    reason: "Morning prep for lunch rush",
    date: new Date("2024-06-21T08:30:00"),
    user: "Chef Mike",
    location: "17 Mile Road",
  },
  {
    id: 6,
    ingredient_name: "Onions",
    type: "WASTE",
    quantity: -150.0,
    reason: "Prep error - over chopped",
    date: new Date("2024-06-20T15:20:00"),
    user: "Kitchen Staff",
    location: "17 Mile Road",
  },
  {
    id: 7,
    ingredient_name: "Chicken Breast",
    type: "RECEIVE",
    quantity: 3000.0,
    cost: 120.0,
    supplier: "Prime Meats Ltd",
    date: new Date("2024-06-20T11:00:00"),
    user: "John Doe",
    location: "17 Mile Road",
  },
  {
    id: 8,
    ingredient_name: "House Salad Mix",
    type: "PREP",
    quantity: 8.0,
    reason: "Daily salad prep",
    date: new Date("2024-06-20T07:45:00"),
    user: "Kitchen Staff",
    location: "17 Mile Road",
  },
  {
    id: 9,
    ingredient_name: "Marinara Sauce",
    type: "SALE",
    quantity: -2.5,
    reason: "Used in pizza orders",
    date: new Date("2024-06-22T19:30:00"),
    user: "POS System",
    location: "17 Mile Road",
  },
  {
    id: 10,
    ingredient_name: "Bell Peppers",
    type: "ADJUSTMENT",
    quantity: -50.0,
    reason: "Inventory count correction",
    date: new Date("2024-06-19T17:00:00"),
    user: "Manager",
    location: "17 Mile Road",
  },
  {
    id: 11,
    ingredient_name: "Flour",
    type: "RECEIVE",
    quantity: 5000.0,
    cost: 25.0,
    supplier: "Valley Produce",
    date: new Date("2024-06-19T14:30:00"),
    user: "Sarah Wilson",
    location: "17 Mile Road",
  },
  {
    id: 12,
    ingredient_name: "Grilled Chicken",
    type: "PREP",
    quantity: 6.0,
    reason: "Prep for dinner service",
    date: new Date("2024-06-19T16:15:00"),
    user: "Chef Mike",
    location: "17 Mile Road",
  },
]

export function TransactionHistory({ onClose }: { onClose: () => void }) {
  const [searchTerm, setSearchTerm] = useState("")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [userFilter, setUserFilter] = useState<string>("all")
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: addDays(new Date(), -7),
    to: new Date(),
  })

  // Get unique users and types for filters
  const uniqueUsers = Array.from(new Set(mockTransactions.map((t) => t.user)))
  const uniqueTypes = Array.from(new Set(mockTransactions.map((t) => t.type)))

  // Filter transactions
  const filteredTransactions = mockTransactions.filter((transaction) => {
    const matchesSearch = transaction.ingredient_name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = typeFilter === "all" || transaction.type === typeFilter
    const matchesUser = userFilter === "all" || transaction.user === userFilter
    const matchesDate =
      !dateRange?.from || !dateRange?.to || (transaction.date >= dateRange.from && transaction.date <= dateRange.to)

    return matchesSearch && matchesType && matchesUser && matchesDate
  })

  // Calculate summary stats
  const totalTransactions = filteredTransactions.length
  const totalReceived = filteredTransactions
    .filter((t) => t.type === "RECEIVE")
    .reduce((sum, t) => sum + (t.cost || 0), 0)
  const totalWasted = filteredTransactions
    .filter((t) => t.type === "WASTE")
    .reduce((sum, t) => sum + Math.abs(t.quantity), 0)
  const totalPrepped = filteredTransactions.filter((t) => t.type === "PREP").reduce((sum, t) => sum + t.quantity, 0)

  const clearFilters = () => {
    setSearchTerm("")
    setTypeFilter("all")
    setUserFilter("all")
    setDateRange({
      from: addDays(new Date(), -7),
      to: new Date(),
    })
  }

  const hasActiveFilters = searchTerm !== "" || typeFilter !== "all" || userFilter !== "all"

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case "RECEIVE":
        return <Package className="h-4 w-4 text-gray-600" />
      case "PREP":
        return <ChefHat className="h-4 w-4 text-purple-600" />
      case "WASTE":
        return <AlertTriangle className="h-4 w-4 text-red-600" />
      case "SALE":
        return <TrendingDown className="h-4 w-4 text-gray-600" />
      case "ADJUSTMENT":
        return <TrendingUp className="h-4 w-4 text-gray-600" />
      default:
        return <Package className="h-4 w-4 text-gray-600" />
    }
  }

  const getTransactionBadge = (type: string) => {
    switch (type) {
      case "RECEIVE":
        return (
          <Badge variant="outline" className="border-gray-300 text-gray-600">
            Received
          </Badge>
        )
      case "PREP":
        return (
          <Badge variant="secondary" className="bg-purple-100 text-purple-700 border-purple-200">
            Prepped
          </Badge>
        )
      case "WASTE":
        return <Badge variant="destructive">Wasted</Badge>
      case "SALE":
        return (
          <Badge variant="outline" className="border-gray-300 text-gray-600">
            Sold
          </Badge>
        )
      case "ADJUSTMENT":
        return (
          <Badge variant="outline" className="border-gray-300 text-gray-600">
            Adjusted
          </Badge>
        )
      default:
        return <Badge variant="outline">Unknown</Badge>
    }
  }

  const formatQuantity = (quantity: number, type: string) => {
    const absQuantity = Math.abs(quantity)
    const sign = quantity >= 0 ? "+" : "-"

    if (type === "PREP" || type === "SALE") {
      return `${sign}${absQuantity} servings`
    }

    if (absQuantity >= 1000) {
      return `${sign}${(absQuantity / 1000).toFixed(1)}kg`
    }
    return `${sign}${absQuantity.toFixed(0)}g`
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Transactions</CardTitle>
            <Package className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalTransactions}</div>
            <p className="text-xs text-gray-600">In selected period</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Received</CardTitle>
            <TrendingUp className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalReceived.toFixed(2)}</div>
            <p className="text-xs text-gray-600">Cost of received items</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Wasted</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{totalWasted.toFixed(0)}g</div>
            <p className="text-xs text-gray-600">Wasted inventory</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Prepped</CardTitle>
            <ChefHat className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{totalPrepped.toFixed(1)}</div>
            <p className="text-xs text-gray-600">Servings prepared</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder="Search by ingredient name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 focus:border-purple-300 focus:ring-purple-200"
          />
        </div>

        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="All Types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {uniqueTypes.map((type) => (
              <SelectItem key={type} value={type}>
                {type}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={userFilter} onValueChange={setUserFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="All Users" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Users</SelectItem>
            {uniqueUsers.map((user) => (
              <SelectItem key={user} value={user}>
                {user}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <DatePickerWithRange date={dateRange} setDate={setDateRange} />

        {hasActiveFilters && (
          <Button variant="outline" onClick={clearFilters} className="flex items-center space-x-2 bg-transparent">
            <X className="h-4 w-4" />
            <span>Clear</span>
          </Button>
        )}

        <Button
          variant="outline"
          className="flex items-center space-x-2 hover:bg-purple-50 hover:border-purple-300 bg-transparent"
        >
          <Download className="h-4 w-4" />
          <span>Export</span>
        </Button>
      </div>

      {/* Transactions Table */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-1/6">Date & Time</TableHead>
              <TableHead className="w-1/4">Ingredient</TableHead>
              <TableHead className="w-1/8">Type</TableHead>
              <TableHead className="w-1/8">Quantity</TableHead>
              <TableHead className="w-1/8">Cost</TableHead>
              <TableHead className="w-1/6">Details</TableHead>
              <TableHead className="w-1/8">User</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTransactions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  <div className="flex flex-col items-center space-y-2">
                    <Package className="h-8 w-8 text-gray-400" />
                    <p className="text-gray-500">No transactions found</p>
                    <p className="text-sm text-gray-400">Try adjusting your filters</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredTransactions.map((transaction) => (
                <TableRow key={transaction.id} className="hover:bg-purple-50 transition-colors">
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">{format(transaction.date, "MMM dd, yyyy")}</span>
                      <span className="text-xs text-gray-500">{format(transaction.date, "HH:mm")}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      {getTransactionIcon(transaction.type)}
                      <span className="font-medium">{transaction.ingredient_name}</span>
                    </div>
                  </TableCell>
                  <TableCell>{getTransactionBadge(transaction.type)}</TableCell>
                  <TableCell>
                    <span className={`font-medium ${transaction.quantity > 0 ? "text-gray-900" : "text-red-600"}`}>
                      {formatQuantity(transaction.quantity, transaction.type)}
                    </span>
                  </TableCell>
                  <TableCell>
                    {transaction.cost ? (
                      <span className="font-medium">${transaction.cost.toFixed(2)}</span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm text-gray-600">
                      {transaction.supplier && <div>From: {transaction.supplier}</div>}
                      {transaction.reason && <div>{transaction.reason}</div>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-gray-600">{transaction.user}</span>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Footer */}
      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-600">
          Showing {filteredTransactions.length} of {mockTransactions.length} transactions
        </p>
        <Button onClick={onClose} className="bg-purple-600 hover:bg-purple-700 text-white">
          Close
        </Button>
      </div>
    </div>
  )
}
