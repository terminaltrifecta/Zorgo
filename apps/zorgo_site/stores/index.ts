// Main stores
export { default as useDashboardStore } from './dashboard-store';
export { default as useAuthStore } from './auth-store';
export { useReceiptStore } from './print-store';
export { default as useShiftManagerStore } from './shift-manager-store';

// Shift manager selectors
export {
  useShiftManagerData,
  useShiftManagerUI,
  useShiftManagerAnalytics,
  useCurrentLocationData,
  useSelectedDateShifts,
  useWorkPeriodShifts,
  useEmployeeShifts,
  useAvailableEmployees,
  useEmployeesByLocation,
  useRolesByFranchise,
  useShiftStatusByName,
  useAbsentStatuses,
  usePayableStatuses,
  useShiftDashboardData,
  useShiftTimelineData,
  useShiftManagerActions,
  useShiftCalendarData,
  useEmployeeManagementData,
  useWorkPeriodManagementData,
} from './shift-manager-selectors';

// Re-export types for convenience
export type {
  Employee,
  EmployeeRole,
  EmployeeShift,
  EmployeeShiftWithEmployee,
  Shift,
  ShiftStatus,
  ShiftWithDetails,
  WorkPeriod,
  Location,
  ShiftAnalytics,
  ShiftsUIState,
  LaborCostMetrics,
} from '@/interface'; 