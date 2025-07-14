import { format } from 'date-fns';
import { InventoryItem } from "@/stores/inventory-store";

// Types for calculations
export interface StockLevel {
  current: number;
  threshold: number;
  status: 'in-stock' | 'low-stock' | 'out-of-stock';
  daysRemaining?: number;
}

export interface CostBreakdown {
  ingredient: string;
  cost: number;
  percentage: number;
  category: string;
}

export interface SupplierMetrics {
  supplierId: number;
  name: string;
  totalOrders: number;
  totalSpent: number;
  averageOrderValue: number;
  onTimeDeliveries: number;
  deliveryRate: number;
  lastOrderDate: string;
}

export interface RecipeCost {
  componentId: number;
  componentName: string;
  costPerServing: number;
  ingredients: {
    ingredientId: number;
    name: string;
    gramsPerServing: number;
    costPerGram: number;
    totalCost: number;
  }[];
}

export interface MenuItemAnalytics {
  itemId: number;
  name: string;
  price: number; // in cents
  cost: number; // in cents
  margin: number; // percentage
  profitPerItem: number; // in cents
}

// ========== UNIT TYPES AND CONVERSION ==========

export type UnitType = 'grams' | 'each' | 'pounds' | 'bags' | 'servings' | 'pieces' | 'gallons' | 'liters' | 'cans' | 'bottles' | 'cases' | 'boxes';

export interface UnitMapping {
  type: UnitType;
  displayName: string;
  multiplier?: number; // For converting to base unit
  baseUnit?: string; // What this converts to
}

// Unit mappings for different ingredient types
export const UNIT_MAPPINGS: Record<string, UnitMapping> = {
  'pita bags (10 Each)': { type: 'bags', displayName: 'bags', multiplier: 10, baseUnit: 'each' },
  'Each': { type: 'each', displayName: 'each' },
  'Pound': { type: 'pounds', displayName: 'lbs' },
  'Gallon': { type: 'gallons', displayName: 'gal' },
  'Liter': { type: 'liters', displayName: 'L' },
  'Can': { type: 'cans', displayName: 'cans' },
  'Bottle': { type: 'bottles', displayName: 'bottles' },
  'Case': { type: 'cases', displayName: 'cases' },
  'Box': { type: 'boxes', displayName: 'boxes' },
  'Bags (Bag)': { type: 'bags', displayName: 'bags' },
  'Kilogram': { type: 'grams', displayName: 'kg', multiplier: 1000 },
  'Tub': { type: 'pieces', displayName: 'tubs' },
  'Sleeves': { type: 'pieces', displayName: 'sleeves' },
};

// Ingredient-specific unit mappings based on ingredient names
export const INGREDIENT_UNIT_MAPPINGS: Record<string, UnitMapping> = {
  'Bread, Pita': { type: 'bags', displayName: 'pita bags', multiplier: 10, baseUnit: 'pitas' },
  'Bread, Dough Ball': { type: 'each', displayName: 'each' },
  'Wrap, Gluten Free 9"': { type: 'each', displayName: 'wraps' },
  'French Fries': { type: 'pounds', displayName: 'lbs' },
  'Cucumbers, Fresh': { type: 'each', displayName: 'cucumbers' },
  'Lettuce, Romaine': { type: 'cases', displayName: 'cases' },
  'Onions, Red': { type: 'pounds', displayName: 'lbs' },
  'Onions, Yellow': { type: 'pounds', displayName: 'lbs' },
  'Tomatoes, Roma': { type: 'pounds', displayName: 'lbs' },
  'Chicken, Breast': { type: 'pounds', displayName: 'lbs' },
  'Gyro Cone, Large (Beef/Lamb)': { type: 'pounds', displayName: 'lbs' },
  'Pork, Belly': { type: 'pounds', displayName: 'lbs' },
  'Oil, Olive Extra Virgin': { type: 'liters', displayName: 'L' },
  'Vinegar, Red Wine': { type: 'gallons', displayName: 'gal' },
  'Vinegar, White': { type: 'gallons', displayName: 'gal' },
  'Mayonnaise': { type: 'gallons', displayName: 'gal' },
  'Greek Dressing': { type: 'gallons', displayName: 'gal' },
  'Pepperoncini': { type: 'gallons', displayName: 'gal' },
  'Peppers, Banana': { type: 'gallons', displayName: 'gal' },
  'Peppers, Jalapeno Sliced': { type: 'gallons', displayName: 'gal' },
  'Water, Bottled 16.9oz': { type: 'bottles', displayName: 'bottles' },
  'Pure Leaf Iced Tea Unsweetened Green Tea 18.5oz Bottle': { type: 'bottles', displayName: 'bottles' },
  'Pure Leaf Unsweetened Iced Black Tea 16.9oz Bottle': { type: 'bottles', displayName: 'bottles' },
};

/**
 * Detect unit type from ingredient name or unit description
 */
export function detectUnitType(ingredientNameOrUnitDescription: string): UnitMapping {
  // First check ingredient-specific mappings
  if (INGREDIENT_UNIT_MAPPINGS[ingredientNameOrUnitDescription]) {
    return INGREDIENT_UNIT_MAPPINGS[ingredientNameOrUnitDescription];
  }
  
  // Check exact matches in general unit mappings
  if (UNIT_MAPPINGS[ingredientNameOrUnitDescription]) {
    return UNIT_MAPPINGS[ingredientNameOrUnitDescription];
  }
  
  // Check for partial matches in ingredient name
  const lowerName = ingredientNameOrUnitDescription.toLowerCase();
  for (const [key, mapping] of Object.entries(INGREDIENT_UNIT_MAPPINGS)) {
    if (lowerName.includes(key.toLowerCase())) {
      return mapping;
    }
  }
  
  // Check for partial matches in general mappings
  for (const [key, mapping] of Object.entries(UNIT_MAPPINGS)) {
    if (lowerName.includes(key.toLowerCase())) {
      return mapping;
    }
  }
  
  // Default to units if no match found
  return { type: 'each', displayName: 'units' };
}

/**
 * Format quantity with proper unit type based on ingredient name
 */
export function formatQuantityWithUnit(quantity: number, ingredientName: string): string {
  const unitMapping = detectUnitType(ingredientName);
  
  if (unitMapping.type === 'grams') {
    return formatWeight(quantity);
  }
  
  // For other unit types, show the actual number with unit
  const absQuantity = Math.abs(quantity);
  
  if (unitMapping.multiplier && unitMapping.baseUnit) {
    // Convert to base units (e.g., pita bags to individual pitas)
    const baseQuantity = quantity * unitMapping.multiplier;
    return `${absQuantity.toFixed(0)} ${unitMapping.displayName} (${Math.abs(baseQuantity)} ${unitMapping.baseUnit})`;
  }
  
  // Special handling for fractional units
  if (absQuantity < 1 && (unitMapping.type === 'each' || unitMapping.type === 'pieces')) {
    return `${absQuantity.toFixed(2)} ${unitMapping.displayName}`;
  }
  
  return `${absQuantity.toFixed(absQuantity < 10 ? 1 : 0)} ${unitMapping.displayName}`;
}

/**
 * Convert CSV unit to proper display format
 */
export function convertCsvQuantity(quantity: number, unitDescription: string): {
  displayQuantity: number;
  displayUnit: string;
  formattedQuantity: string;
} {
  const unitMapping = detectUnitType(unitDescription);
  
  if (unitMapping.multiplier && unitMapping.baseUnit) {
    // Convert to base units (e.g., -54.7 pita bags becomes -547 pitas)
    const baseQuantity = quantity * unitMapping.multiplier;
    return {
      displayQuantity: baseQuantity,
      displayUnit: unitMapping.baseUnit,
      formattedQuantity: `${baseQuantity.toFixed(0)} ${unitMapping.baseUnit}`,
    };
  }
  
  return {
    displayQuantity: quantity,
    displayUnit: unitMapping.displayName,
    formattedQuantity: `${quantity.toFixed(1)} ${unitMapping.displayName}`,
  };
}

// ========== FORMATTING UTILITIES ==========

/**
 * Format weight from grams to appropriate unit
 */
export function formatWeight(grams: number, precision: number = 1): string {
  if (grams >= 1000) {
    return `${(grams / 1000).toFixed(precision)}kg`;
  }
  return `${grams.toFixed(0)} grams`;
}

/**
 * Convert grams to kilograms
 */
export function gramsToKg(grams: number): number {
  return grams / 1000;
}

/**
 * Convert kilograms to grams
 */
export function kgToGrams(kg: number): number {
  return kg * 1000;
}

/**
 * Format price from cents to dollars
 */
export function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/**
 * Convert dollars to cents
 */
export function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100);
}

/**
 * Convert cents to dollars
 */
export function centsToDollars(cents: number): number {
  return cents / 100;
}

/**
 * Format quantity with appropriate unit
 */
export function formatQuantity(quantity: number, unit: 'grams' | 'servings' | 'pieces'): string {
  if (unit === 'grams') {
    return formatWeight(quantity);
  } else if (unit === 'servings') {
    return `${quantity.toFixed(1)} servings`;
  } else {
    return `${quantity} pieces`;
  }
}

/**
 * Format percentage
 */
export function formatPercentage(value: number, precision: number = 1): string {
  return `${value.toFixed(precision)}%`;
}

// ========== STOCK LEVEL CALCULATIONS ==========

/**
 * Calculate stock status based on current quantity and threshold
 */
export function calculateStockLevel(current: number, threshold: number): StockLevel['status'] {
  if (current <= 0) return 'out-of-stock';
  if (current <= threshold) return 'low-stock';
  return 'in-stock';
}

/**
 * Get stock level with status and analytics
 */
export function getStockLevel(current: number, threshold: number, dailyUsage?: number): StockLevel {
  const status = calculateStockLevel(current, threshold);
  
  let daysRemaining: number | undefined;
  if (dailyUsage && dailyUsage > 0) {
    daysRemaining = Math.floor(current / dailyUsage);
  }

  return {
    current,
    threshold,
    status,
    daysRemaining,
  };
}

/**
 * Calculate reorder quantity based on usage patterns
 */
export function calculateReorderQuantity(
  currentStock: number, 
  threshold: number, 
  dailyUsage: number, 
  leadTimeDays: number = 7
): number {
  const safetyStock = dailyUsage * leadTimeDays;
  const targetStock = threshold + safetyStock;
  return Math.max(0, targetStock - currentStock);
}

/**
 * Get stock status color for UI
 */
export function getStockStatusColor(status: StockLevel['status']): string {
  switch (status) {
    case 'in-stock':
      return 'text-green-600 bg-green-50 border-green-200';
    case 'low-stock':
      return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    case 'out-of-stock':
      return 'text-red-600 bg-red-50 border-red-200';
    default:
      return 'text-gray-600 bg-gray-50 border-gray-200';
  }
}

// ========== COST CALCULATIONS ==========

/**
 * Calculate cost per gram for an ingredient
 */
export function calculateCostPerGram(packagePrice: number, packageGrams: number): number {
  return packagePrice / packageGrams;
}

/**
 * Calculate ingredient cost for a recipe
 */
export function calculateIngredientCost(
  gramsUsed: number, 
  costPerGram: number
): number {
  return gramsUsed * costPerGram;
}

/**
 * Calculate total recipe cost
 */
export function calculateRecipeCost(
  ingredients: Array<{
    gramsPerServing: number;
    costPerGram: number;
  }>
): number {
  return ingredients.reduce((total, ingredient) => 
    total + calculateIngredientCost(ingredient.gramsPerServing, ingredient.costPerGram), 0
  );
}

/**
 * Calculate menu item profit margin
 */
export function calculateProfitMargin(sellingPrice: number, cost: number): number {
  if (sellingPrice === 0) return 0;
  return ((sellingPrice - cost) / sellingPrice) * 100;
}

/**
 * Calculate markup percentage
 */
export function calculateMarkup(sellingPrice: number, cost: number): number {
  if (cost === 0) return 0;
  return ((sellingPrice - cost) / cost) * 100;
}

// ========== SUPPLIER ANALYTICS ==========

/**
 * Calculate supplier performance metrics
 */
export function calculateSupplierMetrics(
  orders: Array<{
    total: number;
    deliveredOnTime: boolean;
    orderDate: string;
  }>
): Omit<SupplierMetrics, 'supplierId' | 'name'> {
  const totalOrders = orders.length;
  const totalSpent = orders.reduce((sum, order) => sum + order.total, 0);
  const averageOrderValue = totalOrders > 0 ? totalSpent / totalOrders : 0;
  const onTimeDeliveries = orders.filter(order => order.deliveredOnTime).length;
  const deliveryRate = totalOrders > 0 ? (onTimeDeliveries / totalOrders) * 100 : 0;
  const lastOrderDate = orders.length > 0 
    ? orders.sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime())[0]?.orderDate || ''
    : '';

  return {
    totalOrders,
    totalSpent,
    averageOrderValue,
    onTimeDeliveries,
    deliveryRate,
    lastOrderDate,
  };
}

// ========== INVENTORY ANALYTICS ==========

/**
 * Calculate inventory turnover rate
 */
export function calculateInventoryTurnover(
  costOfGoodsSold: number, 
  averageInventoryValue: number
): number {
  if (averageInventoryValue === 0) return 0;
  return costOfGoodsSold / averageInventoryValue;
}

/**
 * Calculate days in inventory
 */
export function calculateDaysInInventory(turnoverRate: number): number {
  if (turnoverRate === 0) return 0;
  return 365 / turnoverRate;
}

/**
 * Calculate waste percentage
 */
export function calculateWastePercentage(wastedAmount: number, totalPurchased: number): number {
  if (totalPurchased === 0) return 0;
  return (wastedAmount / totalPurchased) * 100;
}

/**
 * Calculate food cost percentage
 */
export function calculateFoodCostPercentage(foodCosts: number, revenue: number): number {
  if (revenue === 0) return 0;
  return (foodCosts / revenue) * 100;
}

// ========== COMPONENT & RECIPE UTILITIES ==========

/**
 * Calculate servings from ingredient quantity
 */
export function calculateServingsFromIngredient(
  availableGrams: number, 
  gramsPerServing: number
): number {
  if (gramsPerServing === 0) return 0;
  return Math.floor(availableGrams / gramsPerServing);
}

/**
 * Calculate how many menu items can be made with current stock
 */
export function calculateMaxMenuItems(
  components: Array<{
    availableServings: number;
    requiredServings: number;
  }>
): number {
  if (components.length === 0) return 0;
  
  return Math.min(
    ...components.map(component => 
      Math.floor(component.availableServings / component.requiredServings)
    )
  );
}

/**
 * Check if component can be made with current ingredients
 */
export function canMakeComponent(
  ingredients: Array<{
    availableGrams: number;
    requiredGrams: number;
  }>
): boolean {
  return ingredients.every(ingredient => 
    ingredient.availableGrams >= ingredient.requiredGrams
  );
}

// ========== DATE & TIME UTILITIES ==========

/**
 * Format last updated time
 */
export function formatLastUpdated(date: string | Date): string {
  const parsedDate = typeof date === 'string' ? new Date(date) : date;
  return format(parsedDate, 'MMM d, yyyy h:mm a');
}

/**
 * Calculate days since last order
 */
export function daysSinceLastOrder(lastOrderDate: string): number {
  const last = new Date(lastOrderDate);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - last.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Check if item is expiring soon
 */
export function isExpiringSoon(
  preparedDate: string, 
  shelfLifeHours: number, 
  warningHours: number = 6
): boolean {
  const prepared = new Date(preparedDate);
  const expiresAt = new Date(prepared.getTime() + (shelfLifeHours * 60 * 60 * 1000));
  const warningTime = new Date(expiresAt.getTime() - (warningHours * 60 * 60 * 1000));
  const now = new Date();
  
  return now >= warningTime && now < expiresAt;
}

/**
 * Check if item is expired
 */
export function isExpired(preparedDate: string, shelfLifeHours: number): boolean {
  const prepared = new Date(preparedDate);
  const expiresAt = new Date(prepared.getTime() + (shelfLifeHours * 60 * 60 * 1000));
  const now = new Date();
  
  return now >= expiresAt;
}

// ========== VALIDATION UTILITIES ==========

/**
 * Validate if quantity is sufficient for operation
 */
export function validateSufficientQuantity(
  required: number, 
  available: number, 
  tolerance: number = 0
): { isValid: boolean; shortage: number } {
  const shortage = Math.max(0, required - available - tolerance);
  return {
    isValid: shortage === 0,
    shortage,
  };
}

/**
 * Validate recipe ingredients availability
 */
export function validateRecipeIngredients(
  ingredients: Array<{
    name: string;
    required: number;
    available: number;
  }>
): { isValid: boolean; missingIngredients: string[] } {
  const missingIngredients = ingredients
    .filter(ingredient => ingredient.available < ingredient.required)
    .map(ingredient => ingredient.name);

  return {
    isValid: missingIngredients.length === 0,
    missingIngredients,
  };
}

// ========== SEARCH & FILTER UTILITIES ==========

/**
 * Create search filter function for inventory items
 */
export function createInventorySearchFilter(searchTerm: string) {
  const lowerSearchTerm = searchTerm.toLowerCase();
  
  return (item: { name: string; category?: string; description?: string }) => {
    return (
      item.name.toLowerCase().includes(lowerSearchTerm) ||
      item.category?.toLowerCase().includes(lowerSearchTerm) ||
      item.description?.toLowerCase().includes(lowerSearchTerm)
    );
  };
}

/**
 * Sort inventory items by various criteria
 */
export function sortInventoryItemsGeneric<T extends { name: string }>(
  items: T[],
  sortBy: 'name' | 'quantity' | 'cost' | 'lastUpdated',
  direction: 'asc' | 'desc' = 'asc'
): T[] {
  return [...items].sort((a, b) => {
    let comparison = 0;
    
    switch (sortBy) {
      case 'name':
        comparison = a.name.localeCompare(b.name);
        break;
      case 'quantity':
        // Assumes items have a quantity property
        comparison = (a as any).quantity - (b as any).quantity;
        break;
      case 'cost':
        // Assumes items have a cost property
        comparison = (a as any).cost - (b as any).cost;
        break;
      case 'lastUpdated':
        // Assumes items have a lastUpdated property
        comparison = new Date((a as any).lastUpdated).getTime() - new Date((b as any).lastUpdated).getTime();
        break;
    }
    
    return direction === 'desc' ? -comparison : comparison;
  });
}

// ========== EXPORT UTILITIES ==========

/**
 * Prepare data for CSV export
 */
export function prepareInventoryCSVData(
  items: Array<{
    name: string;
    category: string;
    quantity: number;
    unit: string;
    cost: number;
    supplier: string;
    lastUpdated: string;
  }>
): string {
  const headers = ['Name', 'Category', 'Quantity', 'Unit', 'Cost', 'Supplier', 'Last Updated'];
  const rows = items.map(item => [
    item.name,
    item.category,
    item.quantity.toString(),
    item.unit,
    formatPrice(item.cost),
    item.supplier,
    formatLastUpdated(item.lastUpdated),
  ]);
  
  const csvContent = [headers, ...rows]
    .map(row => row.map(cell => `"${cell}"`).join(','))
    .join('\n');
  
  return csvContent;
}

// ========== INVENTORY UTILITIES ==========

// Utility functions for inventory calculations
export const calculateTotalValue = (items: InventoryItem[]): number => {
  return items.reduce((total, item) => total + item.totalCost, 0);
};

export const calculateAverageUsage = (items: InventoryItem[]): number => {
  if (items.length === 0) return 0;
  const totalUsage = items.reduce((total, item) => {
    const usage = parseFloat(item.totalUsed.replace(/[^\d.]/g, ''));
    return total + usage;
  }, 0);
  return totalUsage / items.length;
};

export const getLowStockItems = (items: InventoryItem[]): InventoryItem[] => {
  return items.filter(item => item.isLowStock);
};

export const getCriticalStockItems = (items: InventoryItem[]): InventoryItem[] => {
  return items.filter(item => item.remaining === 0);
};

export const getTopUsedItems = (items: InventoryItem[], limit: number = 5): InventoryItem[] => {
  return items
    .sort((a, b) => parseFloat(b.totalUsed.replace(/[^\d.]/g, '')) - parseFloat(a.totalUsed.replace(/[^\d.]/g, '')))
    .slice(0, limit);
};

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(amount);
};

export const calculateStockDays = (currentStock: number, dailyUsage: number): number => {
  if (dailyUsage === 0) return Infinity;
  return Math.floor(currentStock / dailyUsage);
};

export const getStockStatus = (item: InventoryItem): 'critical' | 'low' | 'normal' => {
  if (item.remaining === 0) return 'critical';
  if (item.isLowStock) return 'low';
  return 'normal';
};

export const filterInventoryBySearch = (items: InventoryItem[], searchTerm: string): InventoryItem[] => {
  if (!searchTerm) return items;
  const term = searchTerm.toLowerCase();
  return items.filter(item => 
    item.ingredient.toLowerCase().includes(term) ||
    item.supplier.toLowerCase().includes(term)
  );
};

export const sortInventoryItems = (items: InventoryItem[], sortBy: string): InventoryItem[] => {
  switch (sortBy) {
    case 'name':
      return [...items].sort((a, b) => a.ingredient.localeCompare(b.ingredient));
    case 'remaining':
      return [...items].sort((a, b) => b.remaining - a.remaining);
    case 'cost':
      return [...items].sort((a, b) => b.totalCost - a.totalCost);
    case 'usage':
      return [...items].sort((a, b) => 
        parseFloat(b.totalUsed.replace(/[^\d.]/g, '')) - parseFloat(a.totalUsed.replace(/[^\d.]/g, ''))
      );
    case 'supplier':
      return [...items].sort((a, b) => a.supplier.localeCompare(b.supplier));
    default:
      return items;
  }
};

export function unitToGrams(quantity: number, unit: string): number {
  switch (unit.toLowerCase()) {
    case 'kg':
    case 'kilograms':
      return quantity * 1000;
    case 'g':
    case 'grams':
      return quantity;
    case 'lb':
    case 'lbs':
    case 'pounds':
      return quantity * 453.592;
    case 'oz':
    case 'ounces':
      return quantity * 28.3495;
    default:
      // Unknown unit – return quantity as-is (assume grams)
      return quantity;
  }
} 