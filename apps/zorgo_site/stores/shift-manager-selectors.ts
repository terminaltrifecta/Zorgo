import { useMemo, useCallback } from 'react';
import useShiftManagerStore from './shift-manager-store';
import type { 
  ShiftWithDetails, 
  Employee, 
  EmployeeRole, 
  ShiftStatus,
  WorkPeriod,
  Location,
  ShiftAnalytics,
  ShiftsUIState,
  ShiftFilters
} from '@/interface';

// Constants for performance optimization
const EMPTY_ARRAY: any[] = [];
const EMPTY_OBJECT: Record<string, any> = {};

// Basic data selectors with memoization
export const useShiftManagerData = () => {
  const store = useShiftManagerStore();
  return useMemo(() => ({
    shifts: store.shifts,
    employees: store.employees,
    employeeRoles: store.employeeRoles,
    shiftStatuses: store.shiftStatuses,
    workPeriods: store.workPeriods,
    locations: store.locations,
  }), [
    store.shifts,
    store.employees,
    store.employeeRoles,
    store.shiftStatuses,
    store.workPeriods,
    store.locations,
  ]);
};

export const useShiftManagerUI = () => {
  const store = useShiftManagerStore();
  return store.ui;
};

// Analytics selector with optimized calculations
export const useShiftManagerAnalytics = () => {
  const { shifts, employees, employeeRoles, locations } = useShiftManagerStore();
  
  return useMemo(() => {
    const shiftArray = Object.values(shifts);
    const employeeArray = Object.values(employees);
    
    // Calculate analytics in a single pass
    const analytics = shiftArray.reduce((acc, shift) => {
      // Count active shifts
      if (shift.is_published) {
        acc.activeShiftCount++;
      }
      
      // Count unassigned shifts
      if (shift.assignments.length === 0) {
        acc.unassignedCount++;
      }
      
      // Count absent employees
      const absentAssignments = shift.assignments.filter(
        assignment => assignment.shift_status?.is_absent
      );
      acc.absentCount += absentAssignments.length;
      
      // Calculate labor cost
      shift.assignments.forEach(assignment => {
        if (assignment.employee?.pay_rate && assignment.shift_status?.is_payable) {
          const startTime = new Date(shift.start_time);
          const endTime = new Date(shift.end_time);
          const hours = (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60);
          acc.laborCost.totalHours += hours;
          acc.laborCost.totalCost += hours * assignment.employee.pay_rate;
        }
      });
      
      // Role distribution
      const roleName = shift.role?.role_name || 'Unknown';
      if (acc.roleDistribution[roleName] !== undefined) {
        acc.roleDistribution[roleName]++;
      } else {
        acc.roleDistribution[roleName] = 1;
      }
      
      // Location distribution
      const location = locations[shift.location_id];
      const locationName = location?.location_name || 'Unknown';
      if (acc.locationDistribution[locationName] !== undefined) {
        acc.locationDistribution[locationName]++;
      } else {
        acc.locationDistribution[locationName] = 1;
      }
      
      return acc;
    }, {
      activeShiftCount: 0,
      absentCount: 0,
      unassignedCount: 0,
      laborCost: {
        totalHours: 0,
        totalCost: 0,
        averageHourlyRate: 0,
      },
      roleDistribution: {} as Record<string, number>,
      locationDistribution: {} as Record<string, number>,
    } as ShiftAnalytics);
    
    // Calculate average hourly rate
    if (analytics.laborCost.totalHours > 0) {
      analytics.laborCost.averageHourlyRate = analytics.laborCost.totalCost / analytics.laborCost.totalHours;
    }
    
    return analytics;
  }, [shifts, employees, locations]);
};

// Location-based selectors
export const useCurrentLocationData = () => {
  const { locations, ui } = useShiftManagerStore();
  
  return useMemo(() => {
    const currentLocation = ui.selectedLocationId ? locations[ui.selectedLocationId] : null;
    return {
      currentLocation,
      allLocations: Object.values(locations),
      selectedLocationId: ui.selectedLocationId,
    };
  }, [locations, ui.selectedLocationId]);
};

// Date-based selectors
export const useSelectedDateShifts = () => {
  const { shifts, ui } = useShiftManagerStore();
  
  return useMemo(() => {
    if (!ui.selectedDate) return EMPTY_ARRAY;
    
    return Object.values(shifts).filter(shift => {
      const shiftDate = new Date(shift.start_time).toISOString().split('T')[0];
      return shiftDate === ui.selectedDate;
    });
  }, [shifts, ui.selectedDate]);
};

export const useWorkPeriodShifts = () => {
  const { getShiftsForWorkPeriod, ui } = useShiftManagerStore();
  
  return useMemo(() => {
    if (!ui.selectedWorkPeriodId) return EMPTY_ARRAY;
    return getShiftsForWorkPeriod(ui.selectedWorkPeriodId);
  }, [getShiftsForWorkPeriod, ui.selectedWorkPeriodId]);
};

// Employee-based selectors
export const useEmployeeShifts = (employeeId: number) => {
  const { shifts } = useShiftManagerStore();
  
  return useMemo(() => {
    if (!employeeId) return EMPTY_ARRAY;
    
    return Object.values(shifts).filter(shift => 
      shift.assignments.some(assignment => assignment.employee_id === employeeId)
    );
  }, [shifts, employeeId]);
};

export const useAvailableEmployees = () => {
  const { employees, shifts } = useShiftManagerStore();
  
  return useMemo(() => {
    const employeeArray = Object.values(employees);
    
    // Get all assigned employee IDs
    const assignedEmployeeIds = new Set<number>();
    Object.values(shifts).forEach(shift => {
      shift.assignments.forEach(assignment => {
        assignedEmployeeIds.add(assignment.employee_id);
      });
    });
    
    // Return employees that are not assigned to any shifts
    return employeeArray.filter(employee => !assignedEmployeeIds.has(employee.employee_id));
  }, [employees, shifts]);
};

export const useEmployeesByLocation = (locationId: number) => {
  const { employees } = useShiftManagerStore();
  
  return useMemo(() => {
    if (!locationId) return EMPTY_ARRAY;
    
    return Object.values(employees).filter(employee => employee.location_id === locationId);
  }, [employees, locationId]);
};

// Role-based selectors
export const useRolesByFranchise = (franchiseId: number) => {
  const { employeeRoles } = useShiftManagerStore();
  
  return useMemo(() => {
    if (!franchiseId) return EMPTY_ARRAY;
    
    return Object.values(employeeRoles).filter(role => role.franchise_id === franchiseId);
  }, [employeeRoles, franchiseId]);
};

// Status-based selectors
export const useShiftStatusByName = (statusName: string) => {
  const { shiftStatuses } = useShiftManagerStore();
  
  return useMemo(() => {
    if (!statusName) return null;
    
    return Object.values(shiftStatuses).find(status => status.status_name === statusName) || null;
  }, [shiftStatuses, statusName]);
};

export const useAbsentStatuses = () => {
  const { shiftStatuses } = useShiftManagerStore();
  
  return useMemo(() => {
    return Object.values(shiftStatuses).filter(status => status.is_absent);
  }, [shiftStatuses]);
};

export const usePayableStatuses = () => {
  const { shiftStatuses } = useShiftManagerStore();
  
  return useMemo(() => {
    return Object.values(shiftStatuses).filter(status => status.is_payable);
  }, [shiftStatuses]);
};

// Dashboard-specific selectors
export const useShiftDashboardData = () => {
  const { shifts, ui } = useShiftManagerStore();
  
  return useMemo(() => {
    const shiftArray = Object.values(shifts);
    const unassignedShifts = shiftArray.filter(shift => shift.assignments.length === 0);
    const publishedShifts = shiftArray.filter(shift => shift.is_published);
    
    return {
      totalShifts: shiftArray.length,
      unassignedShifts: unassignedShifts.length,
      publishedShifts: publishedShifts.length,
      selectedDate: ui.selectedDate,
    };
  }, [shifts, ui.selectedDate]);
};

// Timeline-specific selectors
export const useShiftTimelineData = () => {
  const { shifts, ui } = useShiftManagerStore();
  
  return useMemo(() => {
    const shiftArray = Object.values(shifts);
    
    // Group shifts by date for timeline view
    const shiftsByDate = shiftArray.reduce((acc, shift) => {
      const date = new Date(shift.start_time).toISOString().split('T')[0];
      if (date) {
        if (!acc[date]) {
          acc[date] = [];
        }
        acc[date]!.push(shift);
      }
      return acc;
    }, {} as Record<string, ShiftWithDetails[]>);
    
    return {
      shiftsByDate,
      selectedDate: ui.selectedDate,
      selectedDateShifts: shiftsByDate[ui.selectedDate] || EMPTY_ARRAY,
    };
  }, [shifts, ui.selectedDate]);
};

// Calendar-specific selectors
export const useShiftCalendarData = () => {
  const { shifts, ui } = useShiftManagerStore();
  
  return useMemo(() => {
    const shiftArray = Object.values(shifts);
    
    // Group shifts by month for calendar view
    const shiftsByMonth = shiftArray.reduce((acc, shift) => {
      const date = new Date(shift.start_time);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      if (!acc[monthKey]) {
        acc[monthKey] = [];
      }
      acc[monthKey].push(shift);
      return acc;
    }, {} as Record<string, ShiftWithDetails[]>);
    
    return {
      shiftsByMonth,
      selectedDate: ui.selectedDate,
    };
  }, [shifts, ui.selectedDate]);
};

// Action selectors with memoization
export const useShiftManagerActions = () => {
  const store = useShiftManagerStore();
  
  return useMemo(() => ({
    createEmployee: store.createEmployee,
    updateEmployee: store.updateEmployee,
    deleteEmployee: store.deleteEmployee,
    createShift: store.createShift,
    updateShift: store.updateShift,
    deleteShift: store.deleteShift,
    assignEmployee: store.assignEmployee,
    unassignEmployee: store.unassignEmployee,
    createWorkPeriod: store.createWorkPeriod,
    updateWorkPeriod: store.updateWorkPeriod,
    deleteWorkPeriod: store.deleteWorkPeriod,
    setSelectedDate: store.setSelectedDate,
    setSelectedLocation: store.setSelectedLocation,
    setSelectedWorkPeriod: store.setSelectedWorkPeriod,
    setViewMode: store.setViewMode,
    setFilters: store.setFilters,
    clearError: store.clearError,
    refetch: store.refetch,
  }), [store]);
};

// Work period management selectors
export const useWorkPeriodManagementData = () => {
  const { workPeriods, locations } = useShiftManagerStore();
  
  return useMemo(() => {
    return {
      workPeriods: Object.values(workPeriods),
      locations: Object.values(locations),
    };
  }, [workPeriods, locations]);
};

// Employee management selectors
export const useEmployeeManagementData = () => {
  const { employees, employeeRoles, locations } = useShiftManagerStore();
  
  return useMemo(() => {
    return {
      employees: Object.values(employees),
      roles: Object.values(employeeRoles),
      locations: Object.values(locations),
    };
  }, [employees, employeeRoles, locations]);
};

// Filtered shifts selector with optimized filtering
export const useFilteredShifts = (filters: ShiftFilters) => {
  const { filterShifts } = useShiftManagerStore();
  
  return useMemo(() => {
    return filterShifts(filters);
  }, [filterShifts, filters]);
};

// Custom hook for shift search with debouncing
export const useShiftSearch = (searchTerm: string, filters: Partial<ShiftFilters> = {}) => {
  const { shifts } = useShiftManagerStore();
  
  return useMemo(() => {
    if (!searchTerm.trim()) {
      return Object.values(shifts);
    }
    
    const term = searchTerm.toLowerCase();
    return Object.values(shifts).filter(shift => {
      // Search in role name
      if (shift.role?.role_name.toLowerCase().includes(term)) {
        return true;
      }
      
      // Search in employee names
      if (shift.assignments.some(assignment => 
        assignment.employee?.first_name.toLowerCase().includes(term) ||
        assignment.employee?.last_name.toLowerCase().includes(term)
      )) {
        return true;
      }
      
      // Search in work period name
      if (shift.work_period?.start_date?.includes(term)) {
        return true;
      }
      
      return false;
    });
  }, [shifts, searchTerm, filters]);
};

// Hook for shift statistics
export const useShiftStatistics = () => {
  const { shifts, employees } = useShiftManagerStore();
  
  return useMemo(() => {
    const shiftArray = Object.values(shifts);
    const employeeArray = Object.values(employees);
    
    const totalShifts = shiftArray.length;
    const totalEmployees = employeeArray.length;
    const assignedShifts = shiftArray.filter(shift => shift.assignments.length > 0).length;
    const publishedShifts = shiftArray.filter(shift => shift.is_published).length;
    
    // Calculate average shifts per employee
    const averageShiftsPerEmployee = totalEmployees > 0 ? totalShifts / totalEmployees : 0;
    
    // Calculate assignment rate
    const assignmentRate = totalShifts > 0 ? (assignedShifts / totalShifts) * 100 : 0;
    
    // Calculate publication rate
    const publicationRate = totalShifts > 0 ? (publishedShifts / totalShifts) * 100 : 0;
    
    return {
      totalShifts,
      totalEmployees,
      assignedShifts,
      publishedShifts,
      averageShiftsPerEmployee,
      assignmentRate,
      publicationRate,
    };
  }, [shifts, employees]);
}; 