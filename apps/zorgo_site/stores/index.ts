// Main store
export { useDashboardStore } from './dashboard-store';

// Re-export types that components might need
export type { Location } from '@/utils/async-utils';
export type { ChartDataPoint } from '@/utils/utils';

// Chart configuration - moved from selectors
export const chartConfig = {
  quantity: {
    label: "Quantity",
    color: "hsl(var(--chart-1))",
  },
  revenue: {
    label: "Revenue",
    color: "hsl(var(--chart-2))",
  },
}; 