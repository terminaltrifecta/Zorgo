
### Restaurant Management Software - Inventory Module Analysis

This report details the current state of the inventory management module, highlighting key problem areas and providing references to the relevant code for each issue.

---

### **Stock Tracking Analysis**

**Problem:** Current stock shows negative values because it appears to be calculated based on a stream of transactions without an initial, authoritative stock count.

*   **Data Flow and Stock Calculation:**
    The primary data fetching is initiated in `InventoryDashboard` within `apps/zorgo_site/app/(dashboard)/inventory/page.tsx`. The `useLocationInventory` hook is responsible for fetching the list of ingredients and components for a given location.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:206-214
    // ... existing code ...
      // Real hooks for data management
      const {
        ingredientsList,
        componentsList,
        itemsList,
        loading: inventoryLoading,
        error: inventoryError,
        refetch,
      } = useLocationInventory(selectedLocationId);
    // ... existing code ...
    ```

    The stock quantities are derived from transaction data. The `useInventoryManagementStore` is initialized, and then `fetchInventoryTransactions` is called, which populates the transaction list. The actual calculation logic that aggregates these transactions to determine `currentQuantity` for an ingredient or component likely resides within the Supabase RPC functions called by `useLocationInventory` and is not visible in the frontend code.

*   **Transaction Storage and Aggregation:**
    Inventory transactions are managed through the `useInventoryManagementStore` and its associated functions like `receiveStockComplete`, `logWasteComplete`, and `prepComponentComplete`. These functions likely call Supabase RPC functions to record transactions in the database. The "Recent Activity" section on the dashboard displays these transactions from the `combinedTransactions` state variable.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:244-257
    // ... existing code ...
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
    // ... existing code ...
    ```

*   **Initial Stock Values:**
    The inventory onboarding process, defined in `apps/zorgo_site/app/(dashboard)/inventory/onboarding/page.tsx`, is intended to set initial stock levels. However, it currently uses mock data and saves a completion flag to `localStorage`, rather than persisting the initial stock levels to the database. This is a critical gap.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/onboarding/page.tsx:75-84
    // ... existing code ...
      const handleComplete = async () => {
        try {
          console.log("Saving initial inventory levels:", inventoryItems)
          
          // Set inventory onboarding completion flag
          localStorage.setItem('zorgo_inventory_onboarding_completed', 'true')
          console.log("Inventory onboarding completed")

          setCurrentStep("complete")
          
    // ... existing code ...
    ```

    Without a proper "stock count" or "initial stock" transaction type persisted from the onboarding flow, all inventory levels are calculated from a zero baseline, leading to negative values when sales or waste are logged before any stock is officially "received."

---

### **Low Stock Threshold Configuration**

**Problem:** There is no dedicated interface for managing low stock thresholds, a crucial feature for inventory automation.

*   **Data Model:**
    The `LocationIngredient` and `LocationComponent` interfaces in `apps/zorgo_site/app/(dashboard)/inventory/page.tsx` both include a `lowThreshold` property, indicating that the data model supports this value.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:99-108
    // ... existing code ...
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
    }
    // ... existing code ...
    ```

*   **Existing UI Patterns:**
    The application lacks a clear pattern for bulk editing. The existing tables are for display and single-item actions via dropdowns. A new interface would be required. It could be a new modal or a dedicated settings page.

*   **Unit Handling:**
    Units are stored as strings in the data model. The utility function `formatQuantityWithUnit` from `apps/zorgo_site/utils/inventory-utils.ts` handles the display logic. Any new interface would need to be aware of the unit for the threshold to be meaningful.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:1126-1128
    // ... existing code ...
                        <TableCell className="text-gray-600">
                          {formatQuantityWithUnit(item.lowThreshold, item.name)}
                        </TableCell>
    // ... existing code ...
    ```

*   **Component Architecture:**
    An "Edit Thresholds" button could be added to the management actions section. This button could trigger a modal containing a form that lists all ingredients and allows for the modification of their `lowThreshold` values. This would likely require a new RPC function to update these values in bulk.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:825-866
    // ... existing code ...
        {/* Management Actions */}
        <motion.div variants={itemVariants} className="mb-8">
    // ... existing code ...
        </motion.div>
    // ... existing code ...
    ```

---

### **Dashboard Metrics Review**

**Problem:** The top KPI cards on the dashboard display metrics that are not the most relevant for at-a-glance inventory management.

*   **Data Source:**
    The KPI card data is calculated directly within the `InventoryDashboard` component from the `ingredientsList` and `componentsList` arrays returned by the `useLocationInventory` hook.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:302-316
    // ... existing code ...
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
    // ... existing code ...
    ```

*   **Component Structure:**
    The cards are standard `Card` components from the UI library. Modifying them involves changing the calculated values and titles passed to them. For example, to add a card for "Predicted Out-of-Stock Date," a new calculation would be needed, likely based on historical consumption rates.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:774-796
    // ... existing code ...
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
    // ... existing code ...
    ```

---

### **UI Element Removal**

**Problem:** The "Modifications" tab in the main inventory view provides little value and should be removed.

*   **Tab Rendering:**
    The tab is rendered within the `Tabs` component in `InventoryDashboard`. The data source, `filteredModifications`, is a simple mapping of the `ingredientsList`, suggesting it's not based on a unique data model and is likely placeholder logic.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:507-513
    // ... existing code ...
      const filteredModifications = ingredientsList.map((item) => ({
        id: item.id,
        name: item.name,
        price: 0,
        component_id: item.ingredientId,
        quantity_servings_changed: 0,
      }));
    // ... existing code ...
    ```

*   **Dependencies:**
    The tab and its content are self-contained. There are no apparent side effects to removing it. The `TabsTrigger` and `TabsContent` for "modifications" can be safely deleted.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:944-951
    // ... existing code ...
              <TabsTrigger
                value="modifications"
                className="flex items-center space-x-2"
              >
                <Settings className="h-4 w-4" />
                <span>Modifications ({filteredModifications.length})</span>
              </TabsTrigger>
            </TabsList>
    // ... existing code ...
    ```
    And also:
    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:1356-1416
    // ... existing code ...
            <TabsContent value="modifications">
    // ... existing code ...
            </TabsContent>
    // ... existing code ...
    ```

---

### **Type Badge Interactivity**

**Problem:** The "Raw" and "Processed" type badges for ingredients are static and should be interactive, likely triggering a modal for type-specific actions.

*   **Badge Implementation:**
    The badges are rendered in the ingredients table. Their appearance is conditional based on the `isProcessed` boolean property of the ingredient item.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:1111-1123
    // ... existing code ...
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
    // ... existing code ...
    ```

*   **Modal Patterns:**
    The page already contains numerous examples of modal implementations using `Dialog` components and `useState` for visibility, such as the `receiveStockModal`. A similar pattern can be used here. An `onClick` handler can be added to the `Badge` component to open a new modal.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:1658-1674
    // ... existing code ...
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
    // ... existing code ...
    ```

*   **State Management:**
    The `isProcessed` flag comes from the `LocationIngredient` data model, fetched from the database. A new modal could, for example, show the components that an ingredient is used in if it's "Raw", or show which raw ingredients were used to create it if it's "Processed".

---

### **Category Filtering Enhancement**

**Problem:** The ingredients list lacks the category-based filtering that is available for components.

*   **Filtering Implementation:**
    The filtering logic for ingredients only accounts for search term, low stock status, and a "raw/processed" type filter.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:484-497
    // ... existing code ...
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
    // ... existing code ...
    ```

*   **Data Structure Discrepancy:**
    The `LocationComponent` interface has a `type` property, which is used for category filtering. The `LocationIngredient` interface lacks a corresponding `category` field. To implement this feature, the database schema for ingredients must be extended to include categories, and this data must be fetched and made available in the `LocationIngredient` object.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:109-122
    // ... existing code ...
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
    // ... existing code ...
    ```

---

### **Transaction Operations Implementation**

**Problem:** The primary inventory action buttons ("Receive Stock", "Log Waste", "Add to Order") are not fully functional.

*   **Database Schema:**
    While the exact schema is not present, the `TRANSACTION_TYPES_REFERENCE.md` file in the repository would be the definitive source for understanding the transaction data model. The code implies columns for `location_id`, `ingredient_id`, `quantity_grams`, `cost`, `supplier`, `reason`, and `notes`.

*   **Inventory Calculation:**
    The operations call functions on `useInventoryManagementStore` which then execute RPC calls. For example, `handleReceiveStock` calls `receiveStockComplete`. The frontend correctly triggers a data refetch (`refetch()`) upon successful completion to update the UI. The issue of non-functionality might lie within the RPC functions themselves or the Zustand store logic.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:244-263
    // ... existing code ...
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
    // ... existing code ...
    ```

*   **Order Management:**
    The "Add to Order" functionality is a client-side placeholder. It adds an item to a local `cart` state but does not persist this order. The `CreateOrderForm` is also a stub. A full implementation would require a new set of tables in the database for purchase orders and order items, and corresponding store actions and RPC calls.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:341-350
    // ... existing code ...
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
    // ... existing code ...
    ```

---

### **History Modal Development**

**Problem:** The "History" button opens a modal that is stuck in a loading state.

*   **Data Fetching Logic:**
    The main page successfully fetches recent transactions for its "Recent Activity" section using `fetchInventoryTransactions` from the Zustand store. The `TransactionHistoryComponent`, which is displayed in the modal, likely has its own data fetching logic that is failing.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:1718-1731
    // ... existing code ...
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
    // ... existing code ...
    ```

*   **Debugging:**
    The issue is likely within the `TransactionHistoryComponent`. It may be re-fetching data inefficiently, or it might not be correctly receiving the `selectedLocationId` to fetch transactions for the correct location. Debugging should start in that component to see how it calls the transaction fetching logic.

---

### **Component-Specific Operations**

**Problem:** Components require their own set of actions ("Prep", "Log Waste") instead of the ingredient-focused "Receive Stock".

*   **Data Model Comparison:**
    The system correctly distinguishes between ingredients and components, with separate data models (`LocationIngredient`, `LocationComponent`) and separate tabs in the UI.

*   **Business Logic:**
    The UI properly reflects the different operations. The dropdown menu for components correctly shows "Prep Component" and "View Recipe", while the ingredients' menu shows "Receive Stock" and "Log Waste". The `handlePrepComponent` function is the counterpart to `handleReceiveStock`. This part of the application seems to be correctly implemented at the conceptual level.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:1296-1316
    // ... existing code ...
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
    // ... existing code ...
    ```

---

### **Recipe Visualization**

**Problem:** The "View Recipe" button needs to open a modal that displays the ingredient composition for a component.

*   **Recipe Data Storage:**
    The `ViewRecipeComponent` is responsible for this visualization. It fetches `componentIngredients` from the Zustand store, which represents the join table linking components to their constituent ingredients.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:2549-2554
    // ... existing code ...
function ViewRecipeComponent({
  component,
  onClose,
  onStartPrep,
}: {
// ... existing code ...
  const { componentIngredients, fetchComponentIngredients, ingredients, zorgoIngredients } = useInventoryManagementStore();
  
  useEffect(() => {
    fetchComponentIngredients();
  }, [fetchComponentIngredients]);
// ... existing code ...
    ```

*   **Data Structure:**
    The logic correctly filters the `componentIngredients` list to find the recipe for the selected component and then uses the `ingredients` and `zorgoIngredients` records to display the ingredient names and quantities.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:2577-2595
    // ... existing code ...
          {recipeIngredients.length === 0 ? (
            <p className="text-gray-500 text-sm">No ingredients defined for this component</p>
          ) : (
            recipeIngredients.map((ri) => {
              const ingredient = ingredients[ri.ingredient_id];
              const zorgoIngredient = ingredient ? zorgoIngredients[ingredient.zorgo_ingredient_id] : null;
              
              return (
                <div key={ri.ingredient_id} className="flex items-center justify-between bg-gray-50 p-3 rounded">
                  <div className="flex items-center space-x-3">
                    <Beaker className="h-4 w-4 text-gray-400" />
                    <div>
                      <p className="font-medium">{zorgoIngredient?.name || 'Unknown Ingredient'}</p>
                      <p className="text-sm text-gray-600">{ri.grams_per_serving}g per serving</p>
                    </div>
                  </div>
    // ... existing code ...
    ```

---

### **Unit Management System**

**Problem:** Units are hardcoded, and the system needs a flexible way to define units and their conversions, particularly to a base unit like grams.

*   **Hardcoded Units:**
    The `ReceiveStockForm` contains a hardcoded `Select` for "kg" and "g", which confirms the lack of a dynamic unit system.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:1807-1815
    // ... existing code ...
          <Select value={unit} onValueChange={setUnit}>
            <SelectTrigger>
              <SelectValue placeholder="Select Unit"/>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="kg">Kilograms (kg)</SelectItem>
              <SelectItem value="g">Grams (g)</SelectItem>
            </SelectContent>
          </Select>
    // ... existing code ...
    ```

*   **Schema and Conversion:**
    The current implementation relies on client-side logic within the form to convert quantities to grams before sending them to the backend. A robust solution would involve a dedicated `units` table in the database with conversion factors to a base unit. This would allow for more flexible unit definitions (e.g., "lbs", "oz", "each") and centralize the conversion logic.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:1786-1791
    // ... existing code ...
      const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const quantityInGrams =
          unit === "kg"
            ? Number.parseFloat(quantity) * 1000
            : Number.parseFloat(quantity);
    // ... existing code ...
    ```

---

### **Component Stock Display**

**Problem:** Component stock is displayed in "servings," but it should also account for how those servings are stored (e.g., in containers).

*   **Current Display:**
    The components table displays stock as a number of servings.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:1275-1279
    // ... existing code ...
                          <span
                            className={`text-base font-medium ${item.currentQuantity <= item.lowThreshold ? "text-red-600" : "text-gray-900"}`}
                          >
                            {item.currentQuantity.toFixed(1)} servings
                          </span>
    // ... existing code ...
    ```

*   **Container Relationship:**
    The `PrepComponentForm` and `AddComponentForm` both include references to containers, but this relationship is not fully implemented or reflected in the stock display. A `containers` table and a `component_containers` join table would be needed to track which components are in which containers and how many servings a container holds. The UI would then need to be updated to display stock in terms of both servings and containers.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:2018-2027
    // ... existing code ...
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
    // ... existing code ...
    ```

---

### **Location Selector Enhancement**

**Problem:** The location selector is hardcoded and needs to be dynamically populated based on the logged-in user's associated franchises.

*   **Current Implementation:**
    The `Select` component for location has hardcoded `SelectItem` entries, which is not scalable.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:750-766
    // ... existing code ...
              <Select value={selectedLocationId.toString()} onValueChange={handleLocationChange}>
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
    // ... existing code ...
    ```

*   **Dynamic Population:**
    This requires integration with an authentication context (e.g., Supabase Auth) to get the current user's ID. This ID would then be used to query a `franchise_managers` or similar table to get a list of associated franchises/locations. This list would then be used to dynamically render the `SelectItem` components. This is a standard pattern for multi-tenant applications.

---

### **Cost Analysis Feature**

**Problem:** The Cost of Goods Sold (COGS) trends chart is non-functional.

*   **Data Source:**
    The chart is powered by the `costBreakdown` data from the `useInventoryAnalytics` hook. The problem description implies this hook is not returning valid data.

    ```typescript:apps/zorgo_site/app/(dashboard)/inventory/page.tsx:1571-1598
    // ... existing code ...
                {costBreakdown.length === 0 ? (
                  <EmptyState
                    icon={TrendingUp}
                    title="No COGS data yet"
                    description="Cost of Goods Sold trends will appear once transactions are recorded."
                  />
                ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={costBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="ingredient" />
                    <YAxis />
                    <Tooltip
                      formatter={(value, name) => [
                        name === "cost" ? `$${(typeof value === 'number' ? value : parseFloat(value as string)).toFixed(2)}` : `${(typeof value === 'number' ? value : parseFloat(value as string)).toFixed(1)}%`,
                        name === "cost" ? "Cost" : "Percentage",
                      ]}
                    />
                    <Line
                      type="monotone"
                      dataKey="cost"
    // ... existing code ...
    ```

*   **Data Relationships and Calculation:**
    A correct COGS calculation requires a complex chain of data:
    1.  **Sales Data:** Individual sales transactions, linking a menu item to a sale price and timestamp.
    2.  **Recipe Data:** The ingredient composition of each menu item.
    3.  **Ingredient Cost Data:** The cost per unit for each ingredient at the time of sale, which is often based on a First-In, First-Out (FIFO) or average cost method from supplier invoices (`receive_stock` transactions).

    The `useInventoryAnalytics` hook would need to implement this complex query, joining data from sales, recipes, and inventory receiving logs. The current "EmptyState" message suggests that the necessary transaction data might not be present or that the hook's logic is incomplete.

### Development Log - Inventory Module Refactor (2025-07-05)

#### Overview
This section records every change made during the current refactor cycle aimed at closing all issues documented above.

#### Key Enhancements
- **Initial Stock Persistence**
  - Inventory onboarding (`inventory/onboarding/page.tsx`) now persists initial quantities via `initializeIngredientStock` / `initializeComponentStock`.
- **Bulk Threshold Editor**
  - Added "Edit Thresholds" action + modal.
  - `ThresholdsForm` updates ingredient & component low-stock thresholds in bulk.
- **UI Clean-up**
  - Removed unused "Modifications" tab & management modal.
- **Dynamic Location Selector**
  - Selector options now fetched from `useInventoryManagementStore().locations`.
  - Dashboard syncs selected location to store.
- **Interactive Type Badges**
  - Ingredient Raw/Processed badge opens explanatory modal.
- **Category Filtering**
  - `category` field fetched from `staging.zorgo_ingredients` and carried through hooks/UI.
  - Ingredients table filter, category selector and option builder updated.
- **Unit Conversion System**
  - Added `unitToGrams` helper and extended Receive-Stock & Log-Waste forms to support kg/g/lb/oz.
- **Container Awareness**
  - Hook counts containers (`component_containers`) per component.
  - Components table now shows "servings (containers)".
- **Cost of Goods Sold (COGS)**
  - `receiveStockComplete` records total cost (requires `cost_total` column).
  - `getCostBreakdown` aggregates true costs from RECEIVE transactions, with fallback estimation.
- **Supabase Queries**
  - Audited all queries – every table call targets `staging` schema, matches live relations.

#### Files Modified (chronological)
- `apps/zorgo_site/app/(dashboard)/inventory/onboarding/page.tsx`
- `apps/zorgo_site/app/(dashboard)/inventory/page.tsx`
- `apps/zorgo_site/stores/inventory-management-store.ts`
- `apps/zorgo_site/hooks/use-inventory.ts`
- `apps/zorgo_site/components/transaction-history.tsx`
- `apps/zorgo_site/utils/inventory-utils.ts`

#### Outstanding Tasks
- Validate live `cost_total` column exists; migrate if necessary.
- Expand unit conversions to liquids (ml, l) & packaging (cases, boxes).
- Final ESLint / Prettier pass over all edited files.
- End-to-end tests for onboarding, threshold save, badge modal and cost chart.
