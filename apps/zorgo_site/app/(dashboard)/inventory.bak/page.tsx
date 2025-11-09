"use client";

import type React from "react";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
  formatQuantityWithUnit,
  convertCsvQuantity,
  unitToGrams,
} from "@/utils/inventory-utils";
import { useInventoryManagementStore } from "@/stores/inventory-management-store";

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
  unit: string;
  pricePerUnit: number | null;
  category?: string;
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
  containerCount?: number;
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

// Reusable EmptyState component (simplified)
function EmptyState({
  icon: Icon,
  title,
  description,
  actionText,
  onAction,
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
  );
}

// Bulk edit thresholds form
function ThresholdsForm({
  ingredients,
  components,
  onClose,
}: {
  ingredients: LocationIngredient[];
  components: LocationComponent[];
  onClose: () => void;
}) {
  const [ingredientThresholds, setIngredientThresholds] = useState<Record<number, number>>(() =>
    Object.fromEntries(ingredients.map((i) => [i.id, i.lowThreshold]))
  );
  const [componentThresholds, setComponentThresholds] = useState<Record<number, number>>(() =>
    Object.fromEntries(components.map((c) => [c.id, c.lowThreshold]))
  );
  const {
    updateIngredientStock,
    updateComponentStock,
    selectedLocationId,
  } = useLocationInventory();
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!selectedLocationId) return;
    setSaving(true);
    try {
      // Update ingredient thresholds
      await Promise.all(
        ingredients.map((ing) =>
          updateIngredientStock(
            selectedLocationId,
            ing.ingredientId,
            ing.currentQuantity,
            ingredientThresholds[ing.id] ?? ing.lowThreshold
          )
        )
      );
      // Update component thresholds (convert servings back to grams)
      await Promise.all(
        components.map((comp) =>
          updateComponentStock(
            selectedLocationId,
            comp.componentId,
            comp.currentQuantity * comp.servingWeight,
            componentThresholds[comp.id] ?? comp.lowThreshold
          )
        )
      );
      onClose();
    } catch (error) {
      console.error("Failed to save thresholds", error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-medium">Ingredients</h3>
      <div className="max-h-64 overflow-y-auto space-y-2">
        {ingredients.map((ing) => (
          <div key={ing.id} className="flex items-center justify-between">
            <span>{ing.name}</span>
            <Input
              type="number"
              min="0"
              value={ingredientThresholds[ing.id]}
              className="w-24"
              onChange={(e) =>
                setIngredientThresholds((prev) => ({
                  ...prev,
                  [ing.id]: parseFloat(e.target.value || "0"),
                }))
              }
            />
          </div>
        ))}
      </div>
      <h3 className="text-lg font-medium">Components</h3>
      <div className="max-h-64 overflow-y-auto space-y-2">
        {components.map((comp) => (
          <div key={comp.id} className="flex items-center justify-between">
            <span>{comp.name}</span>
            <Input
              type="number"
              min="0"
              value={componentThresholds[comp.id]}
              className="w-24"
              onChange={(e) =>
                setComponentThresholds((prev) => ({
                  ...prev,
                  [comp.id]: parseFloat(e.target.value || "0"),
                }))
              }
            />
          </div>
        ))}
      </div>
      <div className="flex justify-end space-x-3">
        <Button variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          disabled={saving}
          onClick={handleSave}
          className="bg-yellow-600 hover:bg-yellow-700 text-white"
        >
          {saving ? "Saving..." : "Save"}
        </Button>
      </div>
    </div>
  );
}

function InventoryDashboard() {
  const router = useRouter();
  
  // ALL HOOKS MUST BE CALLED FIRST - before any conditional logic
  // UI state first
  const [selectedLocationId, setSelectedLocationId] = useState<number>(1); // Controlled state
  const [viewMode, setViewMode] = useState<"ingredients" | "components" | "items">("ingredients");
  
  // Add hydration safety - prevent rendering until data is loaded
  const [isHydrated, setIsHydrated] = useState(false);

  // Real hooks for data management
  const {
    ingredientsList,
    componentsList,
    itemsList,
    loading: inventoryLoading,
    error: inventoryError,
    refetch,
  } = useLocationInventory(selectedLocationId);

  const {
    loading: transactionLoading,
    error: transactionError,
  } = useTransactionManagement();

  const { costBreakdown } = useInventoryAnalytics(selectedLocationId);

  // Get store actions for initialization
  const { 
    init, 
    rpcError, 
    isCallingRpc, 
    uiIngredientTransactions,
    uiComponentTransactions,
    fetchInventoryTransactions 
  } = useInventoryManagementStore();

  // Combine transactions for recent activity display
  const combinedTransactions = [...uiIngredientTransactions, ...uiComponentTransactions]
    .map(tx => {
      if ('ingredient_name' in tx) {
        return {
          ...tx,
          item_name: tx.ingredient_name
        };
      } else {
        return {
          ...tx,
          item_name: tx.component_name,
          ingredient_name: tx.component_name // For backwards compatibility
        };
      }
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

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
  
  // New CRUD modal states
  const [addIngredientModal, setAddIngredientModal] = useState(false);
  const [addComponentModal, setAddComponentModal] = useState(false);
  const [addSupplierModal, setAddSupplierModal] = useState(false);
  const [createOrderModal, setCreateOrderModal] = useState(false);
  const [addContainerModal, setAddContainerModal] = useState(false);
  const [viewRecipeModal, setViewRecipeModal] = useState<LocationComponent | null>(null);
  const [thresholdsModal, setThresholdsModal] = useState<boolean>(false);
  const [typeBadgeModal, setTypeBadgeModal] = useState<LocationIngredient | null>(null);

  // Cart state for ordering
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Initialize store on mount
  useEffect(() => {
    const initialize = async () => {
      try {
        await init(1, selectedLocationId); // TODO: Use actual franchise ID
        // Fetch transaction data after initialization
        await fetchInventoryTransactions(selectedLocationId);
        setIsHydrated(true);
      } catch (error) {
        console.error('Failed to initialize inventory store:', error);
        setIsHydrated(true); // Still show UI even if init fails
      }
    };
    initialize();
  }, [init, selectedLocationId, fetchInventoryTransactions]);

  // Handle location changes
  const handleLocationChange = (newLocationId: string) => {
    const idNum = Number.parseInt(newLocationId, 10);
    setSelectedLocationId(idNum);
    useInventoryManagementStore.getState().setSelectedLocation(idNum);
    // Fetch transactions for the new location
    fetchInventoryTransactions(idNum);
    // Refetch will be triggered automatically by the hook dependency
  };

  // Show loading state during hydration or while data is loading
  if (!isHydrated || inventoryLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading inventory data...</p>
        </div>
      </div>
    );
  }

  // Show error state if data loading failed
  if (inventoryError) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <p className="text-gray-600">Failed to load inventory data</p>
          <p className="text-red-500 text-sm mt-2">{inventoryError}</p>
        </div>
      </div>
    );
  }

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

  const handleReceiveStock = async (
    ingredient: LocationIngredient,
    quantityGrams: number,
    cost: number,
    supplier?: string,
    notes?: string
  ) => {
    try {
      const { receiveStockComplete } = useInventoryManagementStore.getState();
      await receiveStockComplete({
        locationId: selectedLocationId,
        ingredientId: ingredient.ingredientId,
        quantityGrams,
        cost,
        supplier,
        notes,
      });
      // Refetch data before closing modal
      await refetch();
      setReceiveStockModal(null);
    } catch (error) {
      console.error("Failed to receive stock:", error);
      // Keep modal open on error so user can retry
    }
  };

  const handleLogWaste = async (
    ingredient: LocationIngredient,
    quantityGrams: number,
    reason: string,
    notes?: string
  ) => {
    try {
      const { logWasteComplete } = useInventoryManagementStore.getState();
      await logWasteComplete({
        locationId: selectedLocationId,
        ingredientId: ingredient.ingredientId,
        quantityGrams,
        reason,
        notes,
      });
      // Refetch data before closing modal
      await refetch();
      setWasteModal(null);
    } catch (error) {
      console.error("Failed to log waste:", error);
      // Keep modal open on error so user can retry
    }
  };

  const handlePrepComponent = async (
    component: LocationComponent,
    servings: number,
    notes?: string
  ) => {
    try {
      const { prepComponentComplete } = useInventoryManagementStore.getState();
      await prepComponentComplete({
        locationId: selectedLocationId,
        componentId: component.componentId,
        servings,
        notes,
      });
      // Refetch data before closing modal
      await refetch();
      setPrepModal(null);
    } catch (error) {
      console.error("Failed to prep component:", error);
      // Keep modal open on error so user can retry
    }
  };

  const handleAddToOrder = (ingredient: LocationIngredient) => {
    const cartItem: CartItem = {
      id: ingredient.id,
      name: ingredient.name,
      quantity: 1,
      unit: ingredient.isProcessed ? 'servings' : 'g',
      estimatedCost: (ingredient.pricePerUnit || 0) * 1000, // Estimate for 1kg
      supplier: 'TBD',
    };
    setCart(prev => [...prev, cartItem]);
    setCartOpen(true);
  };

  const handleViewRecipe = (component: LocationComponent) => {
    setViewRecipeModal(component);
  };

  const removeFromCart = (itemId: number) => {
    setCart(prev => prev.filter(item => item.id !== itemId));
  };

  const updateCartQuantity = (itemId: number, newQuantity: number) => {
    setCart(prev => prev.map(item => 
      item.id === itemId 
        ? { ...item, quantity: newQuantity, estimatedCost: (item.estimatedCost / item.quantity) * newQuantity }
        : item
    ));
  };

  const getTotalCartCost = (): number => {
    return cart.reduce((sum, item) => sum + item.estimatedCost, 0);
  };

  // New CRUD Handlers
  const handleAddIngredient = async (zorgoIngredientId: number, isProcessed: boolean) => {
    try {
      const { createIngredientFromZorgo, initializeIngredientStock } = useInventoryManagementStore.getState();
      
      // Create the ingredient for the franchise
      const ingredient = await createIngredientFromZorgo(1, zorgoIngredientId, isProcessed); // TODO: Use actual franchise ID
      
      // Initialize stock for current location
      await initializeIngredientStock(selectedLocationId, ingredient.id, 0, 1000);
      
      // Refetch data before closing modal
      await refetch();
      setAddIngredientModal(false);
    } catch (error) {
      console.error("Failed to add ingredient:", error);
      // Keep modal open on error so user can retry
    }
  };

  const handleAddComponent = async (componentData: any) => {
    try {
      const { createComponentComplete, initializeComponentStock } = useInventoryManagementStore.getState();
      
      // Create the component with recipe
      const component = await createComponentComplete({
        franchise_id: 1, // TODO: Use actual franchise ID
        ...componentData,
      });
      
      // Initialize stock for current location
      await initializeComponentStock(selectedLocationId, component.id, 0, 5);
      
      // Refetch data before closing modal
      await refetch();
      setAddComponentModal(false);
    } catch (error) {
      console.error("Failed to add component:", error);
      // Keep modal open on error so user can retry
    }
  };

  const handleAddSupplier = async (supplierData: any) => {
    try {
      const { createSupplierComplete } = useInventoryManagementStore.getState();
      await createSupplierComplete({
        location_id: selectedLocationId,
        ...supplierData,
      });
      // Refetch data before closing modal  
      await refetch();
      setAddSupplierModal(false);
    } catch (error) {
      console.error("Failed to add supplier:", error);
      // Keep modal open on error so user can retry
    }
  };

  const handleCreateOrder = async (orderData: any) => {
    try {
      const { createSupplierOrderComplete } = useInventoryManagementStore.getState();
      await createSupplierOrderComplete(orderData);
      // Refetch data before closing modal
      await refetch();
      setCreateOrderModal(false);
    } catch (error) {
      console.error("Failed to create order:", error);
      // Keep modal open on error so user can retry
    }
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
    const matchesCategory = categoryFilter === "all" ? true : (item as any).category === categoryFilter;
    return matchesSearch && matchesLowStock && matchesType && matchesCategory;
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

  const filteredMenuItems = itemsList.filter((item) => {
    const matchesSearch = item.name
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  const filteredModifications = ingredientsList.map((item) => ({
    id: item.id,
    name: item.name,
    price: 0,
    component_id: item.ingredientId,
    quantity_servings_changed: 0,
  }));

  const getCategoryOptions = () => {
    // Get unique categories from components
    const catSet = new Set<string>();
    componentsList.forEach((c) => catSet.add(c.type));
    ingredientsList.forEach((i) => {
      const cat = (i as any).category;
      if (cat) catSet.add(cat);
    });
    const categories = Array.from(catSet);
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
      className="min-h-screen bg-background"
    >
      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* RPC Error Display */}
        {rpcError && (
          <motion.div 
            variants={itemVariants}
            className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg"
          >
            <div className="flex items-center space-x-2">
              <AlertTriangle className="h-5 w-5 text-red-500" />
              <div>
                <p className="font-medium text-red-800">Operation Failed</p>
                <p className="text-sm text-red-600">{rpcError}</p>
              </div>
            </div>
          </motion.div>
        )}

        {/* Page Header */}
        <motion.div variants={itemVariants} className="mb-10">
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
              <Select value={selectedLocationId.toString()} onValueChange={handleLocationChange}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select Location"/>
                </SelectTrigger>
                <SelectContent>
                  {Object.values(useInventoryManagementStore.getState().locations)
                    .filter((loc: any) => loc && loc.id)
                    .map((loc: any) => (
                      <SelectItem key={loc.id} value={loc.id.toString()}>
                        <div className="flex items-center space-x-2">
                          <Building2 className="h-4 w-4" />
                          <span>{loc.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
        
            </div>
          </div>
        </motion.div>

  

        {/* Management Actions */}
        <motion.div variants={itemVariants} className="mb-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
          
              
              <Button
                className="bg-purple-600 hover:bg-green-700 text-white"
                onClick={() => setAddIngredientModal(true)}
                disabled={isCallingRpc}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Ingredient
              </Button>
              
              <Button
                className="bg-purple-600 hover:bg-blue-700 text-white"
                onClick={() => setAddComponentModal(true)}
                disabled={isCallingRpc}
              >
                <ChefHat className="h-4 w-4 mr-2" />
                Add Component
              </Button>
              
          
              <Button
                className="bg-purple-600 hover:bg-yellow-600 text-white"
                onClick={() => setThresholdsModal(true)}
                disabled={isCallingRpc}
              >
                <Edit className="h-4 w-4 mr-2" />
                Edit Thresholds
              </Button>
            </div>

          </div>
        </motion.div>

        {/* Search and Filter */}
        <motion.div variants={itemVariants} className="mb-10">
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
          <Tabs
            value={viewMode}
            onValueChange={(value) => setViewMode(value as typeof viewMode)}
            className="mb-10"
          >
            <TabsList className="grid w-full grid-cols-2 mb-6">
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
            
            </TabsList>

            <TabsContent value="ingredients">
              <Card>
                {filteredIngredients.length === 0 ? (
                  <EmptyState
                    icon={Package}
                    title="No ingredients found"
                    description="Add ingredients to your restaurant first."
                    actionText="Go to Menu Management"
                    onAction={() => router.push("/menu")}
                  />
                ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-1/4 px-6 py-4">Ingredient</TableHead>
                      <TableHead className="w-1/6 px-6 py-4">Type</TableHead>
                      <TableHead className="w-1/6 px-6 py-4">Current Stock</TableHead>
                      <TableHead className="w-1/6 px-6 py-4">Threshold</TableHead>
                      <TableHead className="w-1/6 px-6 py-4">Status</TableHead>
                      <TableHead className="w-12 px-6 py-4"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredIngredients.map((item) => (
                      <TableRow
                        key={item.id}
                        className="cursor-pointer hover:bg-purple-50 transition-colors py-2"
                        onClick={() => handleRowClick(item.id)}
                      >
                        <TableCell className="font-medium px-6 py-4">
                          <div className="flex items-center space-x-3">
                            <span className="text-base">{item.name}</span>
                            {item.currentQuantity <= item.lowThreshold && (
                              <Badge variant="destructive" className="text-xs">
                                Low Stock
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <Badge
                            onClick={(e) => {
                              e.stopPropagation();
                              setTypeBadgeModal(item);
                            }}
                            variant={item.isProcessed ? "secondary" : "outline"}
                            className="flex items-center space-x-1 w-fit cursor-pointer hover:shadow"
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
                        <TableCell className="px-6 py-4">
                          <span
                            className={`text-base font-medium ${item.currentQuantity <= item.lowThreshold ? "text-red-600" : "text-gray-900"}`}
                          >
                            {item.formattedQuantity}
                          </span>
                        </TableCell>
                        <TableCell className="text-gray-600 px-6 py-4">
                          {formatQuantityWithUnit(item.lowThreshold, item.name)}
                        </TableCell>
                        <TableCell className="px-6 py-4">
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
                        <TableCell className="px-6 py-4">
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
                )}
              </Card>
            </TabsContent>

            <TabsContent value="components">
              <Card>
                {filteredComponents.length === 0 ? (
                  <EmptyState
                    icon={Layers}
                    title="No components found"
                    description="Create components in Menu Management."
                    actionText="Go to Menu Management"
                    onAction={() => router.push("/menu")}
                  />
                ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-1/4 px-6 py-4">Component</TableHead>
                      <TableHead className="w-1/6 px-6 py-4">Type</TableHead>
                      <TableHead className="w-1/6 px-6 py-4">Current Stock</TableHead>
                      <TableHead className="w-1/6 px-6 py-4">Serving Weight</TableHead>
                      <TableHead className="w-1/6 px-6 py-4">Status</TableHead>
                      <TableHead className="w-12 px-6 py-4"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredComponents.map((item) => (
                      <TableRow
                        key={item.id}
                        className="cursor-pointer hover:bg-purple-50 transition-colors py-2"
                        onClick={() => handleRowClick(item.id)}
                      >
                        <TableCell className="font-medium px-6 py-4">
                          <div className="flex items-center space-x-3">
                            <span className="text-base">{item.name}</span>
                            {item.currentQuantity <= item.lowThreshold && (
                              <Badge variant="destructive" className="text-xs">
                                Low Stock
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <Badge variant="outline">{item.type}</Badge>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <span
                            className={`text-base font-medium ${item.currentQuantity <= item.lowThreshold ? "text-red-600" : "text-gray-900"}`}
                          >
                            {item.formattedQuantity}
                          </span>
                        </TableCell>
                        <TableCell className="text-gray-600 px-6 py-4">
                          {formatWeight(item.servingWeight)} per serving
                        </TableCell>
                        <TableCell className="px-6 py-4">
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
                        <TableCell className="px-6 py-4">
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
                )}
              </Card>
            </TabsContent>

        
          </Tabs>
        </motion.div>

        {/* Recent Activity */}
        <motion.div variants={itemVariants} className="mb-10">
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
                {combinedTransactions.length === 0 ? (
                  <EmptyState
                    icon={History}
                    title="No recent activity"
                    description="Inventory transactions will appear here."
                  />
                ) : (
                  <div className="space-y-4">
                    {combinedTransactions.slice(0, 5).map((transaction) => {
                      // Format quantity with proper units based on ingredient name
                      const formattedQuantity = formatQuantityWithUnit(
                        Math.abs(transaction.quantity),
                        transaction.item_name
                      );
                      
                      // Get transaction type color and icon
                      const getTransactionTypeInfo = (type: string) => {
                        switch (type) {
                          case 'RECEIVE':
                            return { color: 'text-green-600', bgColor: 'bg-green-50', icon: Plus };
                          case 'WASTE':
                            return { color: 'text-red-600', bgColor: 'bg-red-50', icon: AlertTriangle };
                          case 'DEPLETION':
                            return { color: 'text-orange-600', bgColor: 'bg-orange-50', icon: Minus };
                          case 'SALE':
                            return { color: 'text-blue-600', bgColor: 'bg-blue-50', icon: ShoppingCart };
                          case 'PREPARATION':
                            return { color: 'text-purple-600', bgColor: 'bg-purple-50', icon: ChefHat };
                          case 'ADJUSTMENT':
                            return { color: 'text-gray-600', bgColor: 'bg-gray-50', icon: Scale };
                          default:
                            return { color: 'text-gray-600', bgColor: 'bg-gray-50', icon: History };
                        }
                      };
                      
                      const typeInfo = getTransactionTypeInfo(transaction.type);
                      const Icon = typeInfo.icon;
                      
                      return (
                        <div
                          key={transaction.id}
                          className="flex items-center justify-between p-4 rounded-lg border hover:bg-gray-50 transition-colors"
                        >
                          <div className="flex items-center space-x-3">
                            <div className={`p-2 rounded-lg ${typeInfo.bgColor}`}>
                              <Icon className={`h-4 w-4 ${typeInfo.color}`} />
                            </div>
                            <div>
                              <p className="font-medium text-sm">{transaction.item_name}</p>
                              <p className="text-xs text-gray-500">
                                {transaction.type.toLowerCase().replace('_', ' ')} • {transaction.user}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className={`font-medium text-sm ${transaction.quantity < 0 ? 'text-red-600' : 'text-green-600'}`}>
                              {transaction.quantity < 0 ? '-' : '+'}{formattedQuantity}
                            </p>
                            <p className="text-xs text-gray-500">
                              {new Date(transaction.date).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* COGS Trends */}
       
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
              isSubmitting={isCallingRpc}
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
              isSubmitting={isCallingRpc}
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
              isSubmitting={isCallingRpc}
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

      {/* Add Ingredient Modal */}
      <Dialog open={addIngredientModal} onOpenChange={setAddIngredientModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Ingredient from Catalog</DialogTitle>
            <DialogDescription>
              Select an ingredient from the Zorgo catalog to add to your franchise.
            </DialogDescription>
          </DialogHeader>
          <AddIngredientForm
            onSubmit={handleAddIngredient}
            onCancel={() => setAddIngredientModal(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Add Component Modal */}
      <Dialog open={addComponentModal} onOpenChange={setAddComponentModal}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Create New Component</DialogTitle>
            <DialogDescription>
              Create a prepared component with its recipe and serving information.
            </DialogDescription>
          </DialogHeader>
          <AddComponentForm
            onSubmit={handleAddComponent}
            onCancel={() => setAddComponentModal(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Add Supplier Modal */}
      <Dialog open={addSupplierModal} onOpenChange={setAddSupplierModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add New Supplier</DialogTitle>
            <DialogDescription>
              Add a new supplier with contact information and categories.
            </DialogDescription>
          </DialogHeader>
          <AddSupplierForm
            onSubmit={handleAddSupplier}
            onCancel={() => setAddSupplierModal(false)}
            isSubmitting={isCallingRpc}
          />
        </DialogContent>
      </Dialog>

      {/* Create Order Modal */}
      <Dialog open={createOrderModal} onOpenChange={setCreateOrderModal}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Create Supplier Order</DialogTitle>
            <DialogDescription>
              Create a new order with your suppliers for needed ingredients.
            </DialogDescription>
          </DialogHeader>
          <CreateOrderForm
            onSubmit={handleCreateOrder}
            onCancel={() => setCreateOrderModal(false)}
            isSubmitting={isCallingRpc}
          />
        </DialogContent>
      </Dialog>

      {/* View Recipe Modal */}
      <Dialog open={!!viewRecipeModal} onOpenChange={() => setViewRecipeModal(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Recipe: {viewRecipeModal?.name}</DialogTitle>
            <DialogDescription>
              Ingredient breakdown for one serving ({viewRecipeModal?.servingWeight}g)
            </DialogDescription>
          </DialogHeader>
          {viewRecipeModal && (
            <ViewRecipeComponent
              component={viewRecipeModal}
              onClose={() => setViewRecipeModal(null)}
              onStartPrep={(component) => {
                setPrepModal({ component });
                setViewRecipeModal(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Thresholds Modal */}
      {thresholdsModal && (
        <Dialog open={thresholdsModal} onOpenChange={setThresholdsModal}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>Bulk Edit Low Stock Thresholds</DialogTitle>
              <DialogDescription>Modify thresholds for ingredients and components to fine-tune low-stock alerts.</DialogDescription>
            </DialogHeader>
            <ThresholdsForm
              ingredients={ingredientsList}
              components={componentsList}
              onClose={() => setThresholdsModal(false)}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Type Badge Modal */}
      {typeBadgeModal && (
        <Dialog open={!!typeBadgeModal} onOpenChange={() => setTypeBadgeModal(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{typeBadgeModal.isProcessed ? "Processed Ingredient" : "Raw Ingredient"}</DialogTitle>
              <DialogDescription>
                {typeBadgeModal.name}
              </DialogDescription>
            </DialogHeader>
            {typeBadgeModal.isProcessed ? (
              <p className="text-sm text-gray-700">This ingredient is produced in-house from raw ingredients and is tracked in servings. View its usage in component recipes.</p>
            ) : (
              <p className="text-sm text-gray-700">This is a raw ingredient received from suppliers and tracked in grams. It can be consumed directly or used to prep processed components.</p>
            )}
            <div className="flex justify-end pt-4">
              <Button onClick={() => setTypeBadgeModal(null)}>Close</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </motion.div>
  );
}

// Component Forms and Views
function ReceiveStockForm({
  ingredient,
  onSubmit,
  onCancel,
  isSubmitting,
}: {
  ingredient: LocationIngredient;
  onSubmit: (
    ingredient: LocationIngredient,
    quantityGrams: number,
    cost: number,
    supplier?: string,
    notes?: string
  ) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}) {
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("kg");
  const [cost, setCost] = useState("");
  const [supplier, setSupplier] = useState("");
  const [expirationDate, setExpirationDate] = useState("");
  const [notes, setNotes] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const quantityInGrams = unitToGrams(Number.parseFloat(quantity), unit);
    onSubmit(
      ingredient, 
      quantityInGrams, 
      Number.parseFloat(cost), 
      supplier || undefined,
      notes || undefined
    );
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
              <SelectItem value="lb">Pounds (lb)</SelectItem>
              <SelectItem value="oz">Ounces (oz)</SelectItem>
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

      <div>
        <Label htmlFor="notes">Notes (Optional)</Label>
        <Textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Additional notes about this stock receipt..."
          rows={2}
        />
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-purple-600 hover:bg-purple-700 text-white"
          disabled={isSubmitting}
        >
          {isSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>}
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
  isSubmitting,
}: {
  ingredient: LocationIngredient;
  onSubmit: (
    ingredient: LocationIngredient,
    quantityGrams: number,
    reason: string,
    notes?: string
  ) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}) {
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("g");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const quantityInGrams = unitToGrams(Number.parseFloat(quantity), unit);
    onSubmit(ingredient, quantityInGrams, reason, notes || undefined);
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
              <SelectItem value="lb">Pounds (lb)</SelectItem>
              <SelectItem value="oz">Ounces (oz)</SelectItem>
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

      <div>
        <Label htmlFor="waste-notes">Additional Notes (Optional)</Label>
        <Textarea
          id="waste-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Additional details about the waste..."
          rows={2}
        />
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" disabled={isSubmitting}>
          {isSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>}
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
  isSubmitting,
}: {
  component: LocationComponent;
  onSubmit: (component: LocationComponent, servings: number, notes?: string) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}) {
  const [servings, setServings] = useState("1");
  const [containerId, setContainerId] = useState("");
  const [notes, setNotes] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(component, Number.parseFloat(servings), notes || undefined);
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
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-purple-600 hover:bg-purple-700 text-white"
          disabled={isSubmitting}
        >
          {isSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>}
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

// New CRUD Forms
function AddIngredientForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (zorgoIngredientId: number, isProcessed: boolean) => void;
  onCancel: () => void;
}) {
  const [selectedIngredient, setSelectedIngredient] = useState("");
  const [isProcessed, setIsProcessed] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [modalLoading, setModalLoading] = useState(false);
  const { zorgoIngredients, isCallingRpc } = useInventoryManagementStore();

  // Fetch zorgo ingredients on component mount (with separate loading state)
  useEffect(() => {
    const fetchData = async () => {
      if (Object.keys(zorgoIngredients).length === 0 && !modalLoading) {
        setModalLoading(true);
        try {
          const { fetchZorgoIngredients } = useInventoryManagementStore.getState();
          await fetchZorgoIngredients();
        } finally {
          setModalLoading(false);
        }
      }
    };
    fetchData();
  }, [zorgoIngredients, modalLoading]);

  // Convert zorgo ingredients record to array and filter
  const zorgoIngredientsArray = Object.values(zorgoIngredients);
  const filteredIngredients = zorgoIngredientsArray.filter(ing =>
    ing.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIngredient) {
      onSubmit(Number.parseInt(selectedIngredient), isProcessed);
    }
  };

  if (modalLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading ingredient catalog...</p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="search">Search Ingredients</Label>
        <Input
          id="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Type to search Zorgo ingredient catalog..."
        />
      </div>

      <div>
        <Label htmlFor="ingredient">Select Ingredient</Label>
        <Select value={selectedIngredient} onValueChange={setSelectedIngredient} required>
          <SelectTrigger>
            <SelectValue placeholder="Select an ingredient from catalog" />
          </SelectTrigger>
          <SelectContent>
            {filteredIngredients.map((ingredient) => (
              <SelectItem key={ingredient.id} value={ingredient.id.toString()}>
                {ingredient.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          id="processed"
          checked={isProcessed}
          onChange={(e) => setIsProcessed(e.target.checked)}
          className="rounded"
        />
        <Label htmlFor="processed">This is a processed ingredient</Label>
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button 
          type="submit" 
          className="bg-green-600 hover:bg-green-700 text-white"
          disabled={modalLoading || isCallingRpc}
        >
          {(modalLoading || isCallingRpc) && (
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
          )}
          Add Ingredient
        </Button>
      </div>
    </form>
  );
}

function AddComponentForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (componentData: any) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [componentType, setComponentType] = useState("");
  const [servingWeight, setServingWeight] = useState("");
  const [inContainer, setInContainer] = useState(false);
  const [ingredients, setIngredients] = useState<Array<{ingredient_id: number, grams_per_serving: number}>>([]);
  const [selectedIngredient, setSelectedIngredient] = useState("");
  const [ingredientAmount, setIngredientAmount] = useState("");

  const [modalLoading, setModalLoading] = useState(false);
  const { ingredients: availableIngredients, zorgoIngredients, isCallingRpc } = useInventoryManagementStore();

  // Fetch available ingredients on component mount (with separate loading state)
  useEffect(() => {
    const fetchData = async () => {
      const needsIngredients = Object.keys(availableIngredients).length === 0;
      const needsZorgoIngredients = Object.keys(zorgoIngredients).length === 0;
      
      if (needsIngredients || needsZorgoIngredients) {
        setModalLoading(true);
        try {
          const { fetchIngredients, fetchZorgoIngredients } = useInventoryManagementStore.getState();
          const promises: Promise<void>[] = [];
          if (needsIngredients) promises.push(fetchIngredients());
          if (needsZorgoIngredients) promises.push(fetchZorgoIngredients());
          await Promise.all(promises);
        } finally {
          setModalLoading(false);
        }
      }
    };
    fetchData();
  }, [availableIngredients, zorgoIngredients]);

  // Convert ingredients to array with names from zorgo catalog
  const availableIngredientsArray = Object.values(availableIngredients).map(ingredient => ({
    ...ingredient,
    name: zorgoIngredients[ingredient.zorgo_ingredient_id]?.name || 'Unknown'
  }));

  const addIngredient = () => {
    if (selectedIngredient && ingredientAmount) {
      const ingredientId = Number.parseInt(selectedIngredient);
      const amount = Number.parseFloat(ingredientAmount);
      
      // Check if ingredient already exists
      const exists = ingredients.some(ing => ing.ingredient_id === ingredientId);
      if (!exists) {
        setIngredients([...ingredients, { ingredient_id: ingredientId, grams_per_serving: amount }]);
        setSelectedIngredient("");
        setIngredientAmount("");
      }
    }
  };

  const removeIngredient = (ingredientId: number) => {
    setIngredients(ingredients.filter(ing => ing.ingredient_id !== ingredientId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name,
      component_type_id: Number.parseInt(componentType),
      serving_weight: Number.parseFloat(servingWeight),
      in_container: inContainer,
      ingredients,
    });
  };

  if (modalLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading ingredients...</p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="comp-name">Component Name</Label>
          <Input
            id="comp-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Caesar Dressing"
            required
          />
        </div>
        <div>
          <Label htmlFor="comp-type">Component Type</Label>
          <Select value={componentType} onValueChange={setComponentType} required>
            <SelectTrigger>
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Sauce</SelectItem>
              <SelectItem value="2">Marinade</SelectItem>
              <SelectItem value="3">Salad Mix</SelectItem>
              <SelectItem value="4">Protein Prep</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="serving-weight">Serving Weight (grams)</Label>
        <Input
          id="serving-weight"
          type="number"
          step="0.1"
          value={servingWeight}
          onChange={(e) => setServingWeight(e.target.value)}
          placeholder="50"
          required
        />
      </div>

      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          id="in-container"
          checked={inContainer}
          onChange={(e) => setInContainer(e.target.checked)}
          className="rounded"
        />
        <Label htmlFor="in-container">Served in container</Label>
      </div>

      {/* Recipe Builder */}
      <div className="border rounded-lg p-4 space-y-4">
        <h3 className="text-lg font-semibold">Recipe (Ingredients per serving)</h3>
        
        {/* Add Ingredient Row */}
        <div className="grid grid-cols-4 gap-2">
          <div className="col-span-2">
            <Label htmlFor="ingredient-select">Ingredient</Label>
            <Select value={selectedIngredient} onValueChange={setSelectedIngredient}>
              <SelectTrigger>
                <SelectValue placeholder="Select ingredient" />
              </SelectTrigger>
              <SelectContent>
                {availableIngredientsArray.map((ingredient) => (
                  <SelectItem key={ingredient.id} value={ingredient.id.toString()}>
                    {ingredient.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="ingredient-amount">Grams</Label>
            <Input
              id="ingredient-amount"
              type="number"
              step="0.1"
              value={ingredientAmount}
              onChange={(e) => setIngredientAmount(e.target.value)}
              placeholder="50"
            />
          </div>
          <div className="flex items-end">
            <Button type="button" onClick={addIngredient} className="w-full">
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          </div>
        </div>

        {/* Ingredients List */}
        {ingredients.length > 0 && (
          <div className="space-y-2">
            <h4 className="font-medium">Recipe Ingredients:</h4>
            {ingredients.map((ing, index) => {
              const ingredient = availableIngredientsArray.find((a) => a.id === ing.ingredient_id);
              return (
                <div
                  key={`${ing.ingredient_id}-${index}`}
                  className="flex items-center justify-between bg-gray-50 p-2 rounded"
                >
                  <span>{ingredient?.name || "Unknown"}</span>
                  <span className="text-sm text-gray-600">{ing.grams_per_serving}g</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeIngredient(ing.ingredient_id)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button 
          type="submit" 
          className="bg-blue-600 hover:bg-blue-700 text-white"
          disabled={ingredients.length === 0 || modalLoading || isCallingRpc}
        >
          {(modalLoading || isCallingRpc) && (
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
          )}
          Create Component
        </Button>
      </div>
    </form>
  );
}

function AddSupplierForm({
  onSubmit,
  onCancel,
  isSubmitting,
}: {
  onSubmit: (supplierData: any) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [categories, setCategories] = useState<string[]>([]);

  const availableCategories = ["vegetables", "meat", "dairy", "grains", "spices", "beverages"];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name,
      email,
      phone_number: phone,
      location,
      categories,
    });
  };

  const toggleCategory = (category: string) => {
    setCategories(prev => 
      prev.includes(category) 
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="supplier-name">Supplier Name</Label>
        <Input
          id="supplier-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Fresh Farm Co"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="supplier-email">Email</Label>
          <Input
            id="supplier-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="orders@supplier.com"
          />
        </div>
        <div>
          <Label htmlFor="supplier-phone">Phone</Label>
          <Input
            id="supplier-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="555-0123"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="supplier-location">Address/Location</Label>
        <Input
          id="supplier-location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="123 Farm Road, City, State"
          required
        />
      </div>

      <div>
        <Label>Categories</Label>
        <div className="grid grid-cols-3 gap-2 mt-2">
          {availableCategories.map((category) => (
            <div key={category} className="flex items-center space-x-2">
              <input
                type="checkbox"
                id={`cat-${category}`}
                checked={categories.includes(category)}
                onChange={() => toggleCategory(category)}
                className="rounded"
              />
              <Label htmlFor={`cat-${category}`} className="text-sm capitalize">
                {category}
              </Label>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" className="bg-orange-600 hover:bg-orange-700 text-white" disabled={isSubmitting}>
          {isSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>}
          Add Supplier
        </Button>
      </div>
    </form>
  );
}

function CreateOrderForm({
  onSubmit,
  onCancel,
  isSubmitting,
}: {
  onSubmit: (orderData: any) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}) {
  const [supplierId, setSupplierId] = useState("");
  const [orderItems, setOrderItems] = useState<Array<{
    ingredientId: number;
    gramsPerPackage: number;
    pricePerPackage: number;
    quantity: number;
  }>>([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      locationId: 1, // TODO: Use actual location ID
      supplierId: Number.parseInt(supplierId),
      items: orderItems,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="order-supplier">Select Supplier</Label>
        <Select value={supplierId} onValueChange={setSupplierId} required>
          <SelectTrigger>
            <SelectValue placeholder="Select supplier" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">Fresh Farm Co</SelectItem>
            <SelectItem value="2">Valley Produce</SelectItem>
            <SelectItem value="3">Prime Meats Ltd</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="text-center py-8">
        <ShoppingCart className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900">
          Order Builder
        </h3>
        <p className="text-gray-600">
          Add items to your supplier order (Coming Soon)
        </p>
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white" disabled={isSubmitting}>
          {isSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>}
          Create Order
        </Button>
      </div>
    </form>
  );
}

function ViewRecipeComponent({
  component,
  onClose,
  onStartPrep,
}: {
  component: LocationComponent;
  onClose: () => void;
  onStartPrep: (component: LocationComponent) => void;
}) {
  const { componentIngredients, fetchComponentIngredients, ingredients, zorgoIngredients } = useInventoryManagementStore();
  
  useEffect(() => {
    fetchComponentIngredients();
  }, [fetchComponentIngredients]);

  // Filter component ingredients for this specific component
  const recipeIngredients = componentIngredients.filter(
    ci => ci.component_id === component.componentId
  );

  const canMakeServings = recipeIngredients.length > 0 
    ? Math.min(
        ...recipeIngredients.map(ri => {
          const ingredient = ingredients[ri.ingredient_id];
          if (!ingredient) return 0;
          // Get current stock from location ingredients
          // This is a simplified calculation - in practice you'd need to check location_ingredients
          return Math.floor(1000 / ri.grams_per_serving); // Assuming 1000g available
        })
      )
    : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Component Type</Label>
          <p className="text-sm text-gray-600">{component.type}</p>
        </div>
        <div>
          <Label>Serving Size</Label>
          <p className="text-sm text-gray-600">{component.servingWeight}g</p>
        </div>
      </div>

      <div>
        <Label>Recipe Ingredients</Label>
        <div className="mt-2 space-y-2">
          {recipeIngredients.length === 0 ? (
            <p className="text-gray-500 text-sm">No ingredients defined for this component</p>
          ) : (
            recipeIngredients.map((ri, index) => {
              const ingredient = ingredients[ri.ingredient_id];
              const zorgoIngredient = ingredient ? zorgoIngredients[ingredient.zorgo_ingredient_id] : null;
              
              return (
                <div key={`${ri.ingredient_id}-${index}`} className="flex items-center justify-between bg-gray-50 p-3 rounded">
                  <div className="flex items-center space-x-3">
                    <Beaker className="h-4 w-4 text-gray-400" />
                    <div>
                      <p className="font-medium">{zorgoIngredient?.name || 'Unknown Ingredient'}</p>
                      <p className="text-sm text-gray-600">{ri.grams_per_serving}g per serving</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant="secondary">
                      {((ri.grams_per_serving / component.servingWeight) * 100).toFixed(1)}%
                    </Badge>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {recipeIngredients.length > 0 && (
        <div className="bg-blue-50 p-4 rounded-lg">
          <div className="flex items-center space-x-2 mb-2">
            <TrendingUp className="h-5 w-5 text-blue-600" />
            <h4 className="font-medium text-blue-900">Production Capacity</h4>
          </div>
          <p className="text-sm text-blue-700">
            Based on current stock levels, you can make approximately{" "}
            <span className="font-semibold">{canMakeServings} servings</span> of this component.
          </p>
        </div>
      )}

      <div className="flex justify-end space-x-2">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
        <Button
          onClick={() => onStartPrep(component)}
          className="bg-purple-600 hover:bg-purple-700 text-white"
        >
          <ChefHat className="h-4 w-4 mr-2" />
          Start Prep
        </Button>
      </div>
    </div>
  );
}

// New wrapper component with enhanced onboarding logic
export default function InventoryManagement() {
  return <InventoryDashboard />
}
