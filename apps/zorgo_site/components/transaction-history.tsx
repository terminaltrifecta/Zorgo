"use client"
import { useState, useEffect, useMemo } from "react"
import { Search, Download, Package, ChefHat, AlertTriangle, TrendingUp, TrendingDown, X, ChevronLeft, ChevronRight, Calendar } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { format, subDays, addDays, startOfDay } from "date-fns"
import { useInventoryManagementStore } from '@/stores/inventory-management-store'
import { formatQuantityWithUnit } from '@/utils/inventory-utils'

interface IngredientTransaction {
  id: number
  ingredient_name: string
  type: string
  quantity: number
  cost?: number
  reason?: string
  supplier?: string
  date: Date
  user?: string
  location?: string
}

interface ComponentTransaction {
  id: number
  component_name: string
  type: string
  quantity: number
  date: Date
  user?: string
  location?: string
}

export function TransactionHistory({ onClose }: { onClose: () => void }) {
  const uiIngredientTransactions = useInventoryManagementStore(s => s.uiIngredientTransactions)
  const uiComponentTransactions = useInventoryManagementStore(s => s.uiComponentTransactions)
  const selectedLocationId = useInventoryManagementStore(s => s.selectedLocationId)
  const fetchInventoryTransactions = useInventoryManagementStore(s => s.fetchInventoryTransactions)
  const storeLoading = useInventoryManagementStore(s => s.loading)
  
  // Use local loading state instead of global store loading
  const [isLoading, setIsLoading] = useState(false)
  const [isMounted, setIsMounted] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [userFilter, setUserFilter] = useState<string>("all")
  const [currentDate, setCurrentDate] = useState<Date>(new Date())
  const [activeTab, setActiveTab] = useState<"ingredients" | "components">("ingredients")

  // Track mounted state
  useEffect(() => {
    setIsMounted(true)
    return () => setIsMounted(false)
  }, [])

  useEffect(() => {
    if (!isMounted) return
    
    const loadTransactions = async () => {
      console.log('TransactionHistory: Starting to load transactions...')
      console.log('Current uiIngredientTransactions:', uiIngredientTransactions.length)
      console.log('Current uiComponentTransactions:', uiComponentTransactions.length)
      console.log('Store loading state:', storeLoading)
      
      // If we already have transaction data, don't show loading
      if (uiIngredientTransactions.length > 0 || uiComponentTransactions.length > 0) {
        console.log('TransactionHistory: Using existing transaction data')
        if (isMounted) setIsLoading(false)
        return
      }
      
      // If store is already loading, wait for it to finish
      if (storeLoading) {
        console.log('TransactionHistory: Store already loading, waiting...')
        if (isMounted) setIsLoading(true)
        return
      }
      
      if (isMounted) setIsLoading(true)
      
      // Add a timeout to prevent infinite loading
      const timeoutId = setTimeout(() => {
        console.log('TransactionHistory: Timeout reached, stopping loading')
        if (isMounted) setIsLoading(false)
      }, 10000) // 10 second timeout
      
      try {
        const locId = selectedLocationId ?? 1 // fallback to main location
        console.log('TransactionHistory: Fetching transactions for location:', locId)
        await fetchInventoryTransactions(locId)
        console.log('TransactionHistory: Fetch completed successfully')
      } catch (error) {
        console.error('TransactionHistory: Failed to fetch transactions:', error)
      } finally {
        console.log('TransactionHistory: Setting isLoading to false')
        clearTimeout(timeoutId)
        if (isMounted) setIsLoading(false)
      }
    }
    
    loadTransactions()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMounted])

  // Also watch for changes in store loading state
  useEffect(() => {
    if (!storeLoading && isMounted) {
      console.log('TransactionHistory: Store finished loading, checking data...')
      console.log('Ingredient transactions:', uiIngredientTransactions.length)
      console.log('Component transactions:', uiComponentTransactions.length)
      setIsLoading(false)
    }
  }, [storeLoading, uiIngredientTransactions.length, uiComponentTransactions.length, isMounted])

  // Group transactions by date
  const groupedIngredientTransactions = useMemo(() => {
    const grouped: Record<string, IngredientTransaction[]> = {}
    uiIngredientTransactions.forEach(tx => {
      const dateKey = format(new Date(tx.date), 'yyyy-MM-dd')
      if (!grouped[dateKey]) {
        grouped[dateKey] = []
      }
      grouped[dateKey].push({
        ...tx,
        date: new Date(tx.date)
      })
    })
    return grouped
  }, [uiIngredientTransactions])

  const groupedComponentTransactions = useMemo(() => {
    const grouped: Record<string, ComponentTransaction[]> = {}
    uiComponentTransactions.forEach(tx => {
      const dateKey = format(new Date(tx.date), 'yyyy-MM-dd')
      if (!grouped[dateKey]) {
        grouped[dateKey] = []
      }
      grouped[dateKey].push({
        ...tx,
        date: new Date(tx.date)
      })
    })
    return grouped
  }, [uiComponentTransactions])

  // Get current date's transactions based on active tab
  const currentDateKey = format(currentDate, 'yyyy-MM-dd')
  const currentIngredientTransactions = groupedIngredientTransactions[currentDateKey] || []
  const currentComponentTransactions = groupedComponentTransactions[currentDateKey] || []

  // Get unique users and types for filters from current date's data
  const currentTransactions = activeTab === "ingredients" ? currentIngredientTransactions : currentComponentTransactions
  const uniqueUsers = Array.from(new Set(currentTransactions.map((t) => t.user ?? "Unknown")))
  const uniqueTypes = Array.from(new Set(currentTransactions.map((t) => t.type)))

  // Filter current date's transactions
  const filteredTransactions = currentTransactions.filter((transaction) => {
    const itemName = activeTab === "ingredients" 
      ? (transaction as IngredientTransaction).ingredient_name 
      : (transaction as ComponentTransaction).component_name
    
    const matchesSearch = itemName.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = typeFilter === "all" || transaction.type === typeFilter
    const matchesUser = userFilter === "all" || transaction.user === userFilter

    return matchesSearch && matchesType && matchesUser
  })

  // Calculate summary stats for current date
  const totalTransactions = filteredTransactions.length
  const totalReceived = 0 // cost data not yet available
  const totalWasted = activeTab === "ingredients" 
    ? filteredTransactions.filter((t) => t.type === "WASTE").reduce((sum, t) => sum + Math.abs(t.quantity), 0)
    : 0
  const totalPrepped = activeTab === "components"
    ? filteredTransactions.reduce((sum, t) => sum + t.quantity, 0)
    : filteredTransactions.filter((t) => t.type === "PREPARATION").reduce((sum, t) => sum + t.quantity, 0)

  const clearFilters = () => {
    setSearchTerm("")
    setTypeFilter("all")
    setUserFilter("all")
  }

  const hasActiveFilters = searchTerm !== "" || typeFilter !== "all" || userFilter !== "all"

  // Date navigation functions
  const goToPreviousDate = () => {
    setCurrentDate(prev => subDays(prev, 1))
  }

  const goToNextDate = () => {
    setCurrentDate(prev => addDays(prev, 1))
  }

  const goToToday = () => {
    setCurrentDate(new Date())
  }

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case "RECEIVE":
        return <Package className="h-4 w-4 text-gray-600" />
      case "PREPARATION":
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
      case "PREPARATION":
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

  const formatQuantity = (quantity: number, type: string, itemName: string) => {
    const absQuantity = Math.abs(quantity)
    const sign = quantity >= 0 ? "+" : "-"

    if (type === "PREPARATION") {
      return `${sign}${absQuantity} servings`
    }

    // Use the new unit formatting system
    const formattedUnit = formatQuantityWithUnit(absQuantity, itemName)
    return `${sign}${formattedUnit}`
  }

  const formatDateForDisplay = (date: Date) => {
    const today = startOfDay(new Date())
    const targetDate = startOfDay(date)
    
    if (targetDate.getTime() === today.getTime()) {
      return "Today"
    } else if (targetDate.getTime() === subDays(today, 1).getTime()) {
      return "Yesterday"
    } else if (targetDate.getTime() === addDays(today, 1).getTime()) {
      return "Tomorrow"
    } else {
      return format(date, "MMMM d, yyyy")
    }
  }

  const hasTransactionsOnDate = (date: Date) => {
    const dateKey = format(date, 'yyyy-MM-dd')
    return (groupedIngredientTransactions[dateKey]?.length || 0) + (groupedComponentTransactions[dateKey]?.length || 0) > 0
  }

  // Show loading state if either local or store loading is true
  if (isLoading || storeLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading transaction data...</p>
          <p className="text-sm text-gray-500 mt-2">
            {isLoading ? 'Component loading...' : 'Store loading...'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 h-[80vh] flex flex-col">
      {/* Date Navigation */}
      <div className="flex items-center justify-between flex-shrink-0">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={goToPreviousDate}
              className="h-8 w-8 p-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center space-x-2 min-w-[200px] justify-center">
              <Calendar className="h-4 w-4 text-gray-500" />
              <span className="font-medium text-lg">{formatDateForDisplay(currentDate)}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={goToNextDate}
              className="h-8 w-8 p-0"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          {!hasTransactionsOnDate(currentDate) && (
            <Badge variant="outline" className="text-gray-500">
              No transactions
            </Badge>
          )}
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={goToToday}
            className="hover:bg-purple-50 hover:border-purple-300"
          >
            Today
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="hover:bg-gray-50"
          >
            <X className="h-4 w-4 mr-2" />
            Close
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-4 gap-4 flex-shrink-0">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Transactions</p>
                <p className="text-2xl font-bold text-gray-900">{totalTransactions}</p>
              </div>
              <div className="p-2 bg-blue-50 rounded-lg">
                <Package className="h-5 w-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Received</p>
                <p className="text-2xl font-bold text-green-600">${totalReceived.toFixed(2)}</p>
              </div>
              <div className="p-2 bg-green-50 rounded-lg">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Wasted</p>
                <p className="text-2xl font-bold text-red-600">{totalWasted.toFixed(1)}</p>
              </div>
              <div className="p-2 bg-red-50 rounded-lg">
                <AlertTriangle className="h-5 w-5 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Prepped</p>
                <p className="text-2xl font-bold text-purple-600">{totalPrepped.toFixed(1)}</p>
              </div>
              <div className="p-2 bg-purple-50 rounded-lg">
                <ChefHat className="h-5 w-5 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs for Ingredient vs Component Transactions */}
      <div className="flex-1 min-h-0">
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "ingredients" | "components")} className="h-full flex flex-col">
          <TabsList className="grid w-full grid-cols-2 flex-shrink-0 mb-4">
            <TabsTrigger value="ingredients" className="flex items-center space-x-2">
              <Package className="h-4 w-4" />
              <span>Ingredients ({currentIngredientTransactions.length})</span>
            </TabsTrigger>
            <TabsTrigger value="components" className="flex items-center space-x-2">
              <ChefHat className="h-4 w-4" />
              <span>Components ({currentComponentTransactions.length})</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ingredients" className="flex-1 flex flex-col space-y-4 mt-0">
            {/* Ingredient Filters */}
            <div className="flex flex-col sm:flex-row gap-4 flex-shrink-0">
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

            {/* Ingredient Transactions Table with Fixed Height and Scrolling */}
            <div className="flex-1 min-h-0">
              <Card className="h-full">
                <div className="h-full max-h-[40vh] overflow-auto">
                  <Table>
                    <TableHeader className="sticky top-0 bg-white z-10 shadow-sm">
                      <TableRow>
                        <TableHead className="w-1/6">Time</TableHead>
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
                              <p className="text-gray-500">No ingredient transactions found</p>
                              <p className="text-sm text-gray-400">
                                {hasTransactionsOnDate(currentDate) 
                                  ? "Try adjusting your filters"
                                  : `No transactions recorded for ${formatDateForDisplay(currentDate)}`
                                }
                              </p>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredTransactions.map((transaction) => (
                          <TableRow
                            key={transaction.id}
                            className="hover:bg-gray-50"
                          >
                            <TableCell className="font-medium">
                              {format(transaction.date, "HH:mm")}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-2">
                                {getTransactionIcon(transaction.type)}
                                <span>{(transaction as IngredientTransaction).ingredient_name}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              {getTransactionBadge(transaction.type)}
                            </TableCell>
                            <TableCell>
                              <span className={`font-medium ${transaction.quantity >= 0 ? "text-green-600" : "text-red-600"}`}>
                                {formatQuantity(transaction.quantity, transaction.type, (transaction as IngredientTransaction).ingredient_name)}
                              </span>
                            </TableCell>
                            <TableCell>
                              <span className="text-gray-600">
                                {(transaction as IngredientTransaction).cost 
                                  ? `$${(transaction as IngredientTransaction).cost?.toFixed(2)}` 
                                  : "—"}
                              </span>
                            </TableCell>
                            <TableCell>
                              <div className="text-sm text-gray-600">
                                {(transaction as IngredientTransaction).supplier && (
                                  <p>Supplier: {(transaction as IngredientTransaction).supplier}</p>
                                )}
                                {(transaction as IngredientTransaction).reason && (
                                  <p>Reason: {(transaction as IngredientTransaction).reason}</p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <span className="text-sm text-gray-600">
                                {transaction.user || "Unknown"}
                              </span>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="components" className="flex-1 flex flex-col space-y-4 mt-0">
            {/* Component Filters */}
            <div className="flex flex-col sm:flex-row gap-4 flex-shrink-0">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search by component name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 focus:border-purple-300 focus:ring-purple-200"
                />
              </div>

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

            {/* Component Transactions Table with Fixed Height and Scrolling */}
            <div className="flex-1 min-h-0">
              <Card className="h-full">
                <div className="h-full max-h-[40vh] overflow-auto">
                  <Table>
                    <TableHeader className="sticky top-0 bg-white z-10 shadow-sm">
                      <TableRow>
                        <TableHead className="w-1/6">Time</TableHead>
                        <TableHead className="w-1/3">Component</TableHead>
                        <TableHead className="w-1/6">Type</TableHead>
                        <TableHead className="w-1/6">Servings</TableHead>
                        <TableHead className="w-1/6">User</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTransactions.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8">
                            <div className="flex flex-col items-center space-y-2">
                              <ChefHat className="h-8 w-8 text-gray-400" />
                              <p className="text-gray-500">No component transactions found</p>
                              <p className="text-sm text-gray-400">
                                {hasTransactionsOnDate(currentDate) 
                                  ? "Try adjusting your filters"
                                  : "Component transactions will appear here when you start prepping"
                                }
                              </p>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredTransactions.map((transaction) => (
                          <TableRow
                            key={transaction.id}
                            className="hover:bg-gray-50"
                          >
                            <TableCell className="font-medium">
                              {format(transaction.date, "HH:mm")}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-2">
                                <ChefHat className="h-4 w-4 text-purple-600" />
                                <span>{(transaction as ComponentTransaction).component_name}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary" className="bg-purple-100 text-purple-700 border-purple-200">
                                Prepped
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <span className="font-medium text-purple-600">
                                +{transaction.quantity} servings
                              </span>
                            </TableCell>
                            <TableCell>
                              <span className="text-sm text-gray-600">
                                {transaction.user || "Unknown"}
                              </span>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
