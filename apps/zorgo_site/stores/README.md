# Dashboard State Management with Zustand

This directory contains the Zustand-based state management system for the dashboard, replacing the previous scattered hooks and prop drilling pattern.

## Architecture Overview

### 🎯 **Core Principles**
- **Single Source of Truth**: All dashboard state lives in centralized stores
- **Modular Design**: Features get their own stores that can be composed
- **Zero Prop Drilling**: Components consume exactly what they need via selectors
- **Automatic Data Sync**: State changes trigger automatic data refetching
- **Type Safety**: Full TypeScript support with minimal boilerplate

## File Structure

```
stores/
├── dashboard-store.ts          # Main dashboard state management
├── dashboard-selectors.ts      # Computed values and clean selectors
├── features/                   # Feature-specific stores
│   ├── items-store.ts         # Top items functionality (example)
│   ├── comparison-store.ts    # Location comparison (future)
│   └── analytics-store.ts     # Advanced analytics (future)
├── index.ts                   # Clean exports
└── README.md                  # This file
```

## Main Dashboard Store (`dashboard-store.ts`)

### State Structure
```typescript
interface DashboardState {
  // UI State
  timeRange: string;
  selectedLocationId: number | null;
  comparisonLocationIds: number[];
  activeTab: string;
  
  // Data State
  locations: Location[];
  performanceData: ChartDataPoint[];
  locationData: Record<number, ChartDataPoint[]>;
  
  // Loading State
  isLoadingLocations: boolean;
  isLoadingPerformance: boolean;
  isLoadingComparison: boolean;
  
  // Error State
  error: string | null;
}
```

### Key Features
- **Automatic Data Fetching**: Changing time range or location automatically triggers data refresh
- **Error Handling**: Centralized error state with user-friendly messages
- **Loading States**: Granular loading indicators for different data types
- **Optimistic Updates**: UI updates immediately, data syncs in background

## Selectors (`dashboard-selectors.ts`)

### Purpose
Selectors provide computed values and clean data consumption patterns:

```typescript
// KPI calculations
const { totalSales, totalItems, averageOrderValue } = useKPIData();

// Chart data with loading states
const { data, isLoading, timeRange, hasData } = useChartData();

// Actions grouped by concern
const { setTimeRange, setSelectedLocation } = useUIActions();
```

### Benefits
- **Performance**: Only re-render when specific data changes
- **Reusability**: Same selector used across multiple components
- **Computed Values**: Complex calculations done once, cached automatically
- **Clean APIs**: Components get exactly what they need, nothing more

## Component Transformation

### Before (Props Hell)
```typescript
<LocationComparisonChart
  allLocations={locations}
  selectedLocationIds={comparisonLocationIds}
  onLocationSelectionChange={handleComparisonLocationChange}
  locationData={locationData}
  timeRange={timeRange}
  isLoading={isLoadingComparison}
/>
```

### After (Clean & Simple)
```typescript
<LocationComparisonChart />
```

The component internally uses:
```typescript
const { allLocations, selectedLocationIds, locationData, timeRange, isLoading } = useComparisonChartData();
const { addComparisonLocation, removeComparisonLocation } = useUIActions();
```

## Adding New Features

### 1. Create Feature Store
```typescript
// stores/features/my-feature-store.ts
export const useMyFeatureStore = create<MyFeatureStore>()(
  devtools(
    immer((set, get) => ({
      // State and actions
    }))
  )
);
```

### 2. Add Selectors
```typescript
export const useMyFeatureData = () => useMyFeatureStore(state => ({
  // Clean data consumption
}));
```

### 3. Use in Components
```typescript
function MyFeatureComponent() {
  const { data, isLoading } = useMyFeatureData();
  const { updateData } = useMyFeatureActions();
  
  // Component logic
}
```

### 4. Export from Index
```typescript
// stores/index.ts
export { useMyFeatureData, useMyFeatureActions } from './features/my-feature-store';
```

## Example: Top Items Feature

See `stores/features/items-store.ts` for a complete example of how to add a new feature:

```typescript
// Usage in component
function TopItemsChart() {
  const { topItems, isLoading, hasData } = useTopItemsData();
  const { fetchTopItems } = useItemsActions();
  
  useEffect(() => {
    fetchTopItems();
  }, []);
  
  // Render logic
}
```

## Best Practices

### ✅ Do
- Use selectors for computed values
- Group related actions together
- Handle loading and error states
- Use TypeScript interfaces for type safety
- Keep stores focused on single concerns
- Use immer for immutable updates

### ❌ Don't
- Access store state directly in components
- Put business logic in components
- Create massive monolithic stores
- Forget error handling
- Skip loading states
- Mutate state directly

## Migration Guide

### From Hooks to Store

1. **Identify State**: What useState/useEffect patterns exist?
2. **Create Store**: Move state to appropriate store
3. **Add Selectors**: Create clean consumption patterns
4. **Update Components**: Replace hooks with selectors
5. **Remove Props**: Eliminate prop drilling

### Example Migration
```typescript
// Before
const [timeRange, setTimeRange] = useState('year');
const { data, isLoading } = usePerformanceData(timeRange);

// After
const { timeRange } = useHeaderData();
const { data, isLoading } = useChartData();
const { setTimeRange } = useUIActions();
```

## Performance Considerations

- **Selective Subscriptions**: Components only re-render when their specific data changes
- **Computed Values**: Expensive calculations are memoized automatically
- **Batch Updates**: Multiple state changes are batched together
- **DevTools**: Full debugging support with time-travel debugging

## Debugging

### Zustand DevTools
1. Install Redux DevTools browser extension
2. State changes appear in DevTools
3. Time-travel debugging available
4. Action history and state snapshots

### Console Debugging
```typescript
// Access store state in console
window.__ZUSTAND_STORES__ = { dashboard: useDashboardStore.getState() };
```

## Future Enhancements

### Planned Features
- **Persistence**: Save user preferences to localStorage
- **Optimistic Updates**: Immediate UI feedback for actions
- **Real-time Updates**: WebSocket integration for live data
- **Caching**: Smart data caching with TTL
- **Offline Support**: Queue actions when offline

### Store Composition
```typescript
// Combine multiple stores for complex features
const useComposedData = () => {
  const dashboardData = useDashboardStore();
  const itemsData = useItemsStore();
  const analyticsData = useAnalyticsStore();
  
  return { dashboardData, itemsData, analyticsData };
};
```

This architecture provides a solid foundation for scaling the dashboard while keeping the codebase clean and maintainable. 