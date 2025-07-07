"use client";

import type React from "react";

import { useState, useEffect } from "react";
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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { ComponentManagement as ComponentManagementComponent } from "@/components/component-management";
import { TransactionHistory as TransactionHistoryComponent } from "@/components/transaction-history";
import { motion } from "framer-motion";

// Import real hooks
import {
  useLocationInventory,
  useInventoryAnalytics,
  useTransactionManagement,
} from "@/hooks/use-inventory";
import {
  formatWeight,
  type StockLevel,
} from "@/utils/inventory-utils";

// Updated interfaces to match our real data structure
interface LocationIngredient {
  id: number;
  ingredientId: number;
  name: string;
  currentQuantity: number;
  lowThreshold: number;
  formattedQuantity: string;
  stockLevel: StockLevel;
  statusColor: string;
  isProcessed: boolean;
}

interface LocationComponent {
  id: number;
  componentId: number;
  name: string;
  type: string;
  currentQuantity: number;
  lowThreshold: number;
  formattedQuantity: string;
  stockLevel: StockLevel;
  statusColor: string;
  servingWeight: number;
  pricePerServing: number;
  formattedPrice: string;
}

interface CartItem {
  id: number;
  name: string;
  quantity: number;
  unit: string;
  estimatedCost: number;
  supplier?: string;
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

function InventoryDashboard() {
  // UI state first
  const [selectedLocationId] = useState<number>(1); // Hardcode first location for now

  // Real hooks for data management
  const {
    ingredientsList,
    componentsList,
  } = useLocationInventory(selectedLocationId);

  const {
    loading: transactionLoading,
    error: transactionError,
  } = useTransactionManagement();

  // UI state
  const [searchTerm, setSearchTerm] = useState("");
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [ingredientTypeFilter, setIngredientTypeFilter] =
    useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Modal states
  const [componentModal, setComponentModal] = useState(false);
  const [transactionHistoryModal, setTransactionHistoryModal] = useState(false);
  const [containerModal, setContainerModal] = useState(false);
  const [menuItemModal, setMenuItemModal] = useState(false);
  const [modificationModal, setModificationModal] = useState(false);
  const [receiveStockModal, setReceiveStockModal] = useState<{
    ingredient: LocationIngredient;
  } | null>(null);
  const [wasteModal, setWasteModal] = useState<{
    ingredient: LocationIngredient;
  } | null>(null);
  const [prepModal, setPrepModal] = useState<{
    component: LocationComponent;
  } | null>(null);

  // Cart state for ordering
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Calculate KPIs from real data
  const lowStockIngredients = ingredientsList.filter(
    (item) =>
      item.stockLevel.status === "low-stock" ||
      item.stockLevel.status === "out-of-stock"
  );
  const lowStockComponents = componentsList.filter(
    (item) =>
      item.stockLevel.status === "low-stock" ||
      item.stockLevel.status === "out-of-stock"
  );
  const totalLowStock = lowStockIngredients.length + lowStockComponents.length;

  const totalIngredientWeight = ingredientsList.reduce(
    (sum, item) => sum + item.currentQuantity,
    0
  );
  const totalComponentServings = componentsList.reduce(
    (sum, item) => sum + item.currentQuantity,
    0
  );

  const handleKPIClick = (type: string) => {
    switch (type) {
      case "lowStock":
        setFilterLowStock(true);
        setSearchTerm("");
        setIngredientTypeFilter("all");
        setCategoryFilter("all");
        break;
      case "containers":
        setContainerModal(true);
        break;
      case "menuItems":
        setMenuItemModal(true);
        break;
    }
  };

  const clearFilter = () => {
    setFilterLowStock(false);
    setSearchTerm("");
    setIngredientTypeFilter("all");
    setCategoryFilter("all");
  };

  const handleRowClick = (itemId: number) => {
    console.log("handleRowClick", itemId);
  };

  const handleReceiveStock = (
    ingredient: LocationIngredient,
    quantityGrams: number,
    cost: number
  ) => {
    console.log("handleReceiveStock", ingredient, quantityGrams, cost);
  };

  const handleLogWaste = (
    ingredient: LocationIngredient,
    quantityGrams: number,
    reason: string
  ) => {
    console.log("handleLogWaste", ingredient, quantityGrams, reason);
  };

  const handlePrepComponent = (
    component: LocationComponent,
    servings: number
  ) => {
    console.log("handlePrepComponent", component, servings);
  };

  const handleAddToOrder = (ingredient: LocationIngredient) => {
    console.log("handleAddToOrder", ingredient);
  };

  const handleViewRecipe = (component: LocationComponent) => {
    console.log("handleViewRecipe", component);
  };

  const removeFromCart = (itemId: number) => {
    console.log("removeFromCart", itemId);
  };

  const updateCartQuantity = (itemId: number, newQuantity: number) => {
    console.log("updateCartQuantity", itemId, newQuantity);
  };

  const getTotalCartCost = (): number => {
    return cart.reduce((sum, item) => sum + item.estimatedCost, 0);
  };

  // Filter data
  const filteredIngredients = ingredientsList.filter((item) => {
    const matchesSearch = item.name
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    const matchesLowStock = filterLowStock
      ? item.currentQuantity <= item.lowThreshold
      : true;
    const matchesType =
      ingredientTypeFilter === "all"
        ? true
        : ingredientTypeFilter === "raw"
          ? !item.isProcessed
          : ingredientTypeFilter === "processed"
            ? item.isProcessed
            : true;
    return matchesSearch && matchesLowStock && matchesType;
  });

  const filteredComponents = componentsList.filter((item) => {
    const matchesSearch = item.name
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    const matchesLowStock = filterLowStock
      ? item.currentQuantity <= item.lowThreshold
      : true;
    const matchesCategory =
      categoryFilter === "all" ? true : item.type === categoryFilter;
    return matchesSearch && matchesLowStock && matchesCategory;
  });

  const filteredMenuItems = ingredientsList.map((item) => ({
    id: item.id,
    name: item.name,
    price: item.currentQuantity * 2.5, // Rough price calculation for now
    category: { name: "General" }, // Default category for now
  }));

  const filteredModifications = ingredientsList.map((item) => ({
    id: item.id,
    name: item.name,
    price: 0,
    component_id: item.ingredientId,
    quantity_servings_changed: 0,
  }));

  const getCategoryOptions = () => {
    // Get unique categories from components
    const categories = Array.from(
      new Set(componentsList.map((item) => item.type))
    );
    return categories.map((category) => ({
      value: category,
      label: category,
    }));
  };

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
              <h1 className="text-3xl font-bold text-gray-900">
                Inventory Management
              </h1>
              <p className="text-gray-600 mt-1">
                Track and manage your current inventory levels across all
                locations.
              </p>
            </div>
            <div className="flex space-x-4">
              <Select defaultValue="1">
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select Location"/>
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
                  <SelectValue placeholder="Select Period"/>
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
        <motion.div
          variants={itemVariants}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8"
        >
          <Card
            className="cursor-pointer hover:shadow-lg transition-all duration-200 border-l-4 border-l-red-500"
            onClick={() => handleKPIClick("lowStock")}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-medium">
                Low Stock Items
              </CardTitle>
              <AlertTriangle className="h-5 w-5 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600 mb-1">
                {totalLowStock}
              </div>
              <p className="text-xs text-gray-600">
                {lowStockIngredients.length} ingredients,{" "}
                {lowStockComponents.length} components
              </p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-gray-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-medium">
                Total Inventory
              </CardTitle>
              <Scale className="h-5 w-5 text-gray-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900 mb-1">
                {formatWeight(totalIngredientWeight)}
              </div>
              <p className="text-xs text-gray-600">
                {ingredientsList.length} ingredients
              </p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-gray-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-medium">
                Ready Servings
              </CardTitle>
              <Users className="h-5 w-5 text-gray-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900 mb-1">
                {totalComponentServings.toFixed(0)}
              </div>
              <p className="text-xs text-gray-600">
                {componentsList.length} components prepped
              </p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Management Actions */}
        <motion.div variants={itemVariants} className="mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              {/* Empty space for consistency */}
            </div>

            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                className="border-gray-200 hover:bg-gray-50 bg-transparent"
                onClick={() => setTransactionHistoryModal(true)}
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

            {ingredientTypeFilter !== "all" && (
              <Select
                value={ingredientTypeFilter}
                onValueChange={(value: string) =>
                  setIngredientTypeFilter(value)
                }
              >
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Select Type"/>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="raw">Raw Only</SelectItem>
                  <SelectItem value="processed">Processed Only</SelectItem>
                </SelectContent>
              </Select>
            )}

            {(ingredientTypeFilter === "all" ||
              ingredientTypeFilter === "raw" ||
              ingredientTypeFilter === "processed") && (
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select Category"/>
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

            {(filterLowStock ||
              ingredientTypeFilter !== "all" ||
              categoryFilter !== "all") && (
              <Button
                variant="outline"
                onClick={clearFilter}
                className="flex items-center space-x-2 bg-transparent"
              >
                <X className="h-4 w-4" />
                <span>Clear Filters</span>
              </Button>
            )}
          </div>
        </motion.div>

        {/* Tabbed Interface */}
        <motion.div variants={itemVariants}>
          <Tabs value="ingredients" className="mb-8">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger
                value="ingredients"
                className="flex items-center space-x-2"
              >
                <Package className="h-4 w-4" />
                <span>Ingredients ({filteredIngredients.length})</span>
              </TabsTrigger>
              <TabsTrigger
                value="components"
                className="flex items-center space-x-2"
              >
                <Layers className="h-4 w-4" />
                <span>Components ({filteredComponents.length})</span>
              </TabsTrigger>
              <TabsTrigger
                value="items"
                className="flex items-center space-x-2"
              >
                <Menu className="h-4 w-4" />
                <span>Items ({filteredMenuItems.length})</span>
              </TabsTrigger>
              <TabsTrigger
                value="modifications"
                className="flex items-center space-x-2"
              >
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
                            <span className="text-base">{item.name}</span>
                            {item.currentQuantity <= item.lowThreshold && (
                              <Badge variant="destructive" className="text-xs">
                                Low Stock
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={item.isProcessed ? "secondary" : "outline"}
                            className="flex items-center space-x-1 w-fit"
                          >
                            {item.isProcessed ? (
                              <Beaker className="h-3 w-3" />
                            ) : (
                              <Package className="h-3 w-3" />
                            )}
                            <span>
                              {item.isProcessed ? "Processed" : "Raw"}
                            </span>
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span
                            className={`text-base font-medium ${item.currentQuantity <= item.lowThreshold ? "text-red-600" : "text-gray-900"}`}
                          >
                            {formatWeight(item.currentQuantity)}
                          </span>
                        </TableCell>
                        <TableCell className="text-gray-600">
                          {formatWeight(item.lowThreshold)}
                        </TableCell>
                        <TableCell>
                          {item.currentQuantity <= item.lowThreshold ? (
                            <Badge variant="destructive">Low Stock</Badge>
                          ) : item.currentQuantity <= item.lowThreshold * 2 ? (
                            <Badge
                              variant="outline"
                              className="border-red-300 text-red-600"
                            >
                              Running Low
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-gray-300 text-gray-600"
                            >
                              In Stock
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              asChild
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReceiveStockModal({ ingredient: item });
                                }}
                              >
                                <Package className="mr-2 h-4 w-4" />
                                Receive Stock
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setWasteModal({ ingredient: item });
                                }}
                              >
                                <Minus className="mr-2 h-4 w-4" />
                                Log Waste
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddToOrder(item);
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
                            <span className="text-base">{item.name}</span>
                            {item.currentQuantity <= item.lowThreshold && (
                              <Badge variant="destructive" className="text-xs">
                                Low Stock
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{item.type}</Badge>
                        </TableCell>
                        <TableCell>
                          <span
                            className={`text-base font-medium ${item.currentQuantity <= item.lowThreshold ? "text-red-600" : "text-gray-900"}`}
                          >
                            {item.currentQuantity.toFixed(1)} servings
                          </span>
                        </TableCell>
                        <TableCell className="text-gray-600">
                          {formatWeight(item.servingWeight)} per serving
                        </TableCell>
                        <TableCell>
                          {item.currentQuantity <= item.lowThreshold ? (
                            <Badge variant="destructive">Low Stock</Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-gray-300 text-gray-600"
                            >
                              In Stock
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              asChild
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPrepModal({ component: item });
                                }}
                              >
                                <ChefHat className="mr-2 h-4 w-4" />
                                Prep Component
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleViewRecipe(item);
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
                      <TableRow
                        key={item.id}
                        className="cursor-pointer hover:bg-purple-50 transition-colors"
                      >
                        <TableCell className="font-medium text-base">
                          {item.name}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {item.category?.name || "Uncategorized"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-base font-medium">
                          ${item.price.toFixed(2)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className="border-gray-300 text-gray-600"
                          >
                            Active
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-gray-600">
                            2 components
                          </span>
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
                      <TableRow
                        key={item.id}
                        className="cursor-pointer hover:bg-purple-50 transition-colors"
                      >
                        <TableCell className="font-medium text-base">
                          {item.name}
                        </TableCell>
                        <TableCell className="text-base font-medium">
                          {item.price > 0
                            ? `+${item.price.toFixed(2)}`
                            : item.price < 0
                              ? `-${Math.abs(item.price).toFixed(2)}`
                              : "Free"}
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-gray-600">
                            Component #{item.component_id}
                          </span>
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
                          <Badge
                            variant="outline"
                            className="border-gray-300 text-gray-600"
                          >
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
                  onClick={() => setTransactionHistoryModal(true)}
                  className="hover:bg-purple-50 hover:border-purple-300"
                >
                  View All
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Recent activity content will be populated here */}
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
                  <CardTitle className="text-xl">
                    Cost of Goods Sold (COGS) Trends
                  </CardTitle>
                  <p className="text-sm text-gray-600 mt-1">
                    Track COGS as percentage of revenue over time
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {}}
                    className="flex items-center space-x-1 hover:bg-purple-50 hover:border-purple-300"
                  >
                    <TrendingUp className="h-4 w-4" />
                    <span>Show Prediction</span>
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={[]}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip
                      formatter={(value, name) => [
                        name === "cogsPercentage" ? `${value}%` : `${value}`,
                        name === "cogsPercentage" ? "COGS %" : "Revenue",
                      ]}
                    />
                    <Line
                      type="monotone"
                      dataKey={(data) =>
                        ((data.cogs / data.revenue) * 100).toFixed(1)
                      }
                      stroke="#8b5cf6"
                      strokeWidth={3}
                      name="cogsPercentage"
                    />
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
            <DialogDescription>
              Review and manage your supplier order
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {cart.length === 0 ? (
              <div className="text-center py-8">
                <ShoppingCart className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">Your cart is empty</p>
                <p className="text-sm text-gray-500">
                  Add items from the inventory to create an order
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {cart.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                    >
                      <div className="flex-1">
                        <h4 className="font-medium">{item.name}</h4>
                        <p className="text-sm text-gray-600">
                          Supplier: {item.supplier}
                        </p>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              updateCartQuantity(item.id, item.quantity - 500)
                            }
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="text-sm font-medium w-16 text-center">
                            {formatWeight(item.quantity)}
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              updateCartQuantity(item.id, item.quantity + 500)
                            }
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                        <div className="text-right w-20">
                          <p className="font-medium">
                            ${item.estimatedCost.toFixed(2)}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => removeFromCart(item.id)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="border-t pt-4">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-lg font-semibold">
                      Total Estimated Cost:
                    </span>
                    <span className="text-lg font-bold text-purple-600">
                      ${getTotalCartCost().toFixed(2)}
                    </span>
                  </div>
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      className="flex-1 bg-transparent"
                      onClick={() => {
                        setCart([]);
                        setCartOpen(false);
                      }}
                    >
                      Clear Cart
                    </Button>
                    <Button
                      className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
                      onClick={() => {
                        alert(
                          `Order placed for ${cart.length} items totaling ${getTotalCartCost().toFixed(2)}`
                        );
                        setCart([]);
                        setCartOpen(false);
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
        <Dialog
          open={!!receiveStockModal}
          onOpenChange={() => setReceiveStockModal(null)}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Receive Stock - {receiveStockModal.ingredient.name}
              </DialogTitle>
              <DialogDescription>
                Add new inventory to your stock levels
              </DialogDescription>
            </DialogHeader>
            <ReceiveStockForm
              ingredient={receiveStockModal.ingredient}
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
              <DialogTitle>
                Log Waste - {wasteModal.ingredient.name}
              </DialogTitle>
              <DialogDescription>
                Record wasted inventory for tracking purposes
              </DialogDescription>
            </DialogHeader>
            <LogWasteForm
              ingredient={wasteModal.ingredient}
              onSubmit={handleLogWaste}
              onCancel={() => setWasteModal(null)}
            />
          </DialogContent>
        </Dialog>
      )}

      {prepModal && (
        <Dialog open={!!prepModal} onOpenChange={() => setPrepModal(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Prep Component - {prepModal.component.name}
              </DialogTitle>
              <DialogDescription>
                How many servings would you like to prepare?
              </DialogDescription>
            </DialogHeader>
            <PrepComponentForm
              component={prepModal.component}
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
            <DialogDescription>
              Manage your prepared components and recipes
            </DialogDescription>
          </DialogHeader>
          <ComponentManagementComponent
            onClose={() => setComponentModal(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog
        open={transactionHistoryModal}
        onOpenChange={setTransactionHistoryModal}
      >
        <DialogContent className="max-w-6xl">
          <DialogHeader>
            <DialogTitle>Transaction History</DialogTitle>
            <DialogDescription>
              View and analyze all inventory transactions
            </DialogDescription>
          </DialogHeader>
          <TransactionHistoryComponent
            onClose={() => setTransactionHistoryModal(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={containerModal} onOpenChange={setContainerModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Container Management</DialogTitle>
            <DialogDescription>
              Manage containers for portion control
            </DialogDescription>
          </DialogHeader>
          <ContainerManagement onClose={() => setContainerModal(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={menuItemModal} onOpenChange={setMenuItemModal}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Menu Item Management</DialogTitle>
            <DialogDescription>
              Manage your menu items and their components
            </DialogDescription>
          </DialogHeader>
          <MenuItemManagement onClose={() => setMenuItemModal(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={modificationModal} onOpenChange={setModificationModal}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Modification Management</DialogTitle>
            <DialogDescription>
              Manage modifications for menu items
            </DialogDescription>
          </DialogHeader>
          <ModificationManagement onClose={() => setModificationModal(false)} />
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}

// Component Forms and Views
function ReceiveStockForm({
  ingredient,
  onSubmit,
  onCancel,
}: {
  ingredient: LocationIngredient;
  onSubmit: (
    ingredient: LocationIngredient,
    quantityGrams: number,
    cost: number
  ) => void;
  onCancel: () => void;
}) {
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("kg");
  const [cost, setCost] = useState("");
  const [supplier, setSupplier] = useState("");
  const [expirationDate, setExpirationDate] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const quantityInGrams =
      unit === "kg"
        ? Number.parseFloat(quantity) * 1000
        : Number.parseFloat(quantity);
    onSubmit(ingredient, quantityInGrams, Number.parseFloat(cost));
  };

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
              <SelectValue placeholder="Select Unit"/>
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
        <Input
          id="expiration"
          type="date"
          value={expirationDate}
          onChange={(e) => setExpirationDate(e.target.value)}
        />
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-purple-600 hover:bg-purple-700 text-white"
        >
          Add to Stock
        </Button>
      </div>
    </form>
  );
}

function LogWasteForm({
  ingredient,
  onSubmit,
  onCancel,
}: {
  ingredient: LocationIngredient;
  onSubmit: (
    ingredient: LocationIngredient,
    quantityGrams: number,
    reason: string
  ) => void;
  onCancel: () => void;
}) {
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("g");
  const [reason, setReason] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const quantityInGrams =
      unit === "kg"
        ? Number.parseFloat(quantity) * 1000
        : Number.parseFloat(quantity);
    onSubmit(ingredient, quantityInGrams, reason);
  };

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
              <SelectValue placeholder="Select Unit"/>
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
  );
}

function PrepComponentForm({
  component,
  onSubmit,
  onCancel,
}: {
  component: LocationComponent;
  onSubmit: (component: LocationComponent, servings: number) => void;
  onCancel: () => void;
}) {
  const [servings, setServings] = useState("1");
  const [containerId, setContainerId] = useState("");
  const [notes, setNotes] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(component, Number.parseFloat(servings));
  };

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
        <Button
          type="submit"
          className="bg-purple-600 hover:bg-purple-700 text-white"
        >
          Start Prep
        </Button>
      </div>
    </form>
  );
}

// Placeholder components for modals
function ContainerManagement({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-4">
      <div className="text-center py-8">
        <ContainerIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900">
          Container Management
        </h3>
        <p className="text-gray-600">
          Manage containers for portion control and prep batches
        </p>
      </div>
      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  );
}

function MenuItemManagement({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-4">
      <div className="text-center py-8">
        <Menu className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900">
          Menu Item Management
        </h3>
        <p className="text-gray-600">
          Manage your menu items, components, and modifications
        </p>
      </div>
      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  );
}

function ModificationManagement({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-4">
      <div className="text-center py-8">
        <Settings className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900">
          Modification Management
        </h3>
        <p className="text-gray-600">
          Create and manage modifications for menu items
        </p>
      </div>
      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  );
}

// New wrapper component with enhanced onboarding logic
export default function InventoryManagement() {
  return <InventoryDashboard />
}
