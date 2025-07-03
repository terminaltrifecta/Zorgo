import { format, parseISO, addDays, startOfWeek, endOfWeek, isSameDay, isWithinInterval } from 'date-fns';
import type { 
  ShiftWithDetails, 
  Employee, 
  EmployeeRole, 
  ShiftStatus,
  WorkPeriod,
  Location,
  ShiftFilters,
  TimelineShift
} from '@/interface';

// Constants
export const HOURS_START = 1;
export const HOURS_END = 24;
export const TOTAL_HOURS = HOURS_END - HOURS_START;

// Employee colors for consistency (Snapchat-style)
export const EMPLOYEE_COLORS = [
  "bg-red-500",
  "bg-blue-500", 
  "bg-green-500",
  "bg-yellow-500",
  "bg-purple-500",
  "bg-pink-500",
  "bg-indigo-500",
  "bg-teal-500",
  "bg-orange-500",
  "bg-cyan-500",
];

// Days of week starting Monday for UX coherence
export const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday", 
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

/**
 * Helper to get employee color by ID
 */
export function getEmployeeColor(employeeId: number | undefined): string {
  if (employeeId === undefined) {
    return EMPLOYEE_COLORS[0] || "bg-red-500"; // Return first color as fallback
  }
  return EMPLOYEE_COLORS[employeeId % EMPLOYEE_COLORS.length] || "bg-red-500";
}

/**
 * Helper to format time for display
 */
export function formatTimeForDisplay(date: Date): string {
  return format(date, "HH:mm");
}

/**
 * Helper to format time for input fields
 */
export function formatTimeForInput(date: Date): string {
  const hours = date.getUTCHours().toString().padStart(2, '0');
  const minutes = date.getUTCMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Helper to convert time string to decimal hours
 */
export function timeToDecimalHours(timeString: string): number {
  const parts = timeString.split(':');
  const hours = parseInt(parts[0] || '0', 10);
  const minutes = parseInt(parts[1] || '0', 10);
  return hours + (minutes / 60);
}

/**
 * Helper to convert decimal hours to time string
 */
export function decimalHoursToTime(decimalHours: number): string {
  const hours = Math.floor(decimalHours);
  const minutes = Math.round((decimalHours - hours) * 60);
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

/**
 * Helper to calculate shift duration in hours
 */
export function calculateShiftDuration(startTime: string, endTime: string): number {
  const start = new Date(startTime);
  const end = new Date(endTime);
  return (end.getTime() - start.getTime()) / (1000 * 60 * 60);
}

/**
 * Helper to check if shift is within operating hours
 */
export function isShiftWithinOperatingHours(startTime: string, endTime: string): boolean {
  const start = new Date(startTime);
  const end = new Date(endTime);
  
  const startHour = start.getUTCHours();
  const endHour = end.getUTCHours();
  const startDecimal = startHour + (start.getUTCMinutes() / 60);
  const endDecimal = endHour + (end.getUTCMinutes() / 60);
  
  return startDecimal >= HOURS_START && endDecimal <= HOURS_END;
}

/**
 * Helper to get day of week from date
 */
export function getDayOfWeek(date: Date): typeof DAYS_OF_WEEK[number] {
  const jsDay = date.getUTCDay();
  const ourDayIndex = jsDay === 0 ? 6 : jsDay - 1;
  return DAYS_OF_WEEK[ourDayIndex] || 'Monday';
}

/**
 * Helper to transform shift data for timeline display
 */
export function transformShiftForTimeline(
  shift: ShiftWithDetails,
  locations: Record<number, Location>,
  employees: Record<number, Employee>,
  employeeRoles: Record<number, EmployeeRole>
): TimelineShift {
  const start = new Date(shift.start_time);
  const end = new Date(shift.end_time);
  
  const startDecimal = start.getUTCHours() + (start.getUTCMinutes() / 60);
  const endDecimal = end.getUTCHours() + (end.getUTCMinutes() / 60);
  const duration = endDecimal - startDecimal;
  
  const employeesList = shift.assignments.map(assignment => ({
    id: assignment.employee_id,
    name: `${assignment.employee?.first_name || ''} ${assignment.employee?.last_name || ''}`.trim() || 'Unknown Employee',
    color: getEmployeeColor(assignment.employee_id)
  }));
  
  return {
    id: shift.shift_id,
    title: shift.role?.role_name ?? "Shift",
    startTime: startDecimal,
    endTime: endDecimal,
    duration,
    employees: employeesList,
    role: shift.role?.role_name || "Unknown",
    location: locations[shift.location_id]?.location_name || "Unknown",
    isAssigned: shift.assignments.length > 0,
    startTimeFormatted: formatTimeForDisplay(start),
    endTimeFormatted: formatTimeForDisplay(end),
  };
}

/**
 * Helper to group shifts by day
 */
export function groupShiftsByDay(shifts: ShiftWithDetails[]): Record<string, TimelineShift[]> {
  const result: Record<string, TimelineShift[]> = {};
  
  shifts.forEach(shift => {
    if (!isShiftWithinOperatingHours(shift.start_time, shift.end_time)) {
      return; // Skip shifts outside operating hours
    }
    
    const start = new Date(shift.start_time);
    const dayKey = getDayOfWeek(start);
    
    if (!result[dayKey]) {
      result[dayKey] = [];
    }
    
    // This would need the full context to work properly
    // For now, we'll return the basic structure
    result[dayKey].push({
      id: shift.shift_id,
      title: shift.role?.role_name ?? "Shift",
      startTime: start.getUTCHours() + (start.getUTCMinutes() / 60),
      endTime: new Date(shift.end_time).getUTCHours() + (new Date(shift.end_time).getUTCMinutes() / 60),
      duration: calculateShiftDuration(shift.start_time, shift.end_time),
      employees: shift.assignments.map(assignment => ({
        id: assignment.employee_id,
        name: `${assignment.employee?.first_name || ''} ${assignment.employee?.last_name || ''}`.trim() || 'Unknown Employee',
        color: getEmployeeColor(assignment.employee_id)
      })),
      role: shift.role?.role_name || "Unknown",
      location: "Unknown", // Would need locations context
      isAssigned: shift.assignments.length > 0,
      startTimeFormatted: formatTimeForDisplay(start),
      endTimeFormatted: formatTimeForDisplay(new Date(shift.end_time)),
    });
  });
  
  return result;
}

/**
 * Helper to filter shifts based on criteria
 */
export function filterShifts(shifts: ShiftWithDetails[], filters: ShiftFilters): ShiftWithDetails[] {
  return shifts.filter(shift => {
    if (filters.locationId && shift.location_id !== filters.locationId) {
      return false;
    }
    
    if (filters.workPeriodId && shift.work_period_id !== filters.workPeriodId) {
      return false;
    }
    
    if (filters.roleId && shift.role_id !== filters.roleId) {
      return false;
    }
    
    if (filters.employeeId && !shift.assignments.some(assignment => assignment.employee_id === filters.employeeId)) {
      return false;
    }
    
    if (filters.statusId && !shift.assignments.some(assignment => assignment.shift_status_id === filters.statusId)) {
      return false;
    }
    
    if (filters.dateRange) {
      const shiftDate = new Date(shift.start_time);
      const startDate = new Date(filters.dateRange.start);
      const endDate = new Date(filters.dateRange.end);
      
      if (!isWithinInterval(shiftDate, { start: startDate, end: endDate })) {
        return false;
      }
    }
    
    if (filters.isPublished !== undefined && shift.is_published !== filters.isPublished) {
      return false;
    }
    
    if (filters.isAssigned !== undefined) {
      const isAssigned = shift.assignments.length > 0;
      if (filters.isAssigned !== isAssigned) {
        return false;
      }
    }
    
    return true;
  });
}

/**
 * Helper to get shifts for a specific date
 */
export function getShiftsForDate(shifts: ShiftWithDetails[], date: string): ShiftWithDetails[] {
  return shifts.filter(shift => {
    const shiftDate = format(new Date(shift.start_time), "yyyy-MM-dd");
    return shiftDate === date;
  });
}

/**
 * Helper to get shifts for a specific work period
 */
export function getShiftsForWorkPeriod(shifts: ShiftWithDetails[], workPeriodId: number): ShiftWithDetails[] {
  return shifts.filter(shift => shift.work_period_id === workPeriodId);
}

/**
 * Helper to get unassigned shifts
 */
export function getUnassignedShifts(shifts: ShiftWithDetails[]): ShiftWithDetails[] {
  return shifts.filter(shift => shift.assignments.length === 0);
}

/**
 * Helper to calculate shift statistics
 */
export function calculateShiftStatistics(shifts: ShiftWithDetails[], employees: Employee[]) {
  const totalShifts = shifts.length;
  const totalEmployees = employees.length;
  const assignedShifts = shifts.filter(shift => shift.assignments.length > 0).length;
  const publishedShifts = shifts.filter(shift => shift.is_published).length;
  
  return {
    totalShifts,
    totalEmployees,
    assignedShifts,
    publishedShifts,
    averageShiftsPerEmployee: totalEmployees > 0 ? totalShifts / totalEmployees : 0,
    assignmentRate: totalShifts > 0 ? (assignedShifts / totalShifts) * 100 : 0,
    publicationRate: totalShifts > 0 ? (publishedShifts / totalShifts) * 100 : 0,
  };
}

/**
 * Helper to validate shift data
 */
export function validateShiftData(shift: Partial<ShiftWithDetails>): string[] {
  const errors: string[] = [];
  
  if (!shift.start_time) {
    errors.push("Start time is required");
  }
  
  if (!shift.end_time) {
    errors.push("End time is required");
  }
  
  if (shift.start_time && shift.end_time) {
    const start = new Date(shift.start_time);
    const end = new Date(shift.end_time);
    
    if (start >= end) {
      errors.push("End time must be after start time");
    }
  }
  
  if (!shift.work_period_id) {
    errors.push("Work period is required");
  }
  
  if (!shift.role_id) {
    errors.push("Role is required");
  }
  
  if (!shift.location_id) {
    errors.push("Location is required");
  }
  
  return errors;
}

/**
 * Helper to check for shift conflicts
 */
export function checkShiftConflicts(
  newShift: Partial<ShiftWithDetails>,
  existingShifts: ShiftWithDetails[],
  employeeId?: number
): string[] {
  const conflicts: string[] = [];
  
  if (!newShift.start_time || !newShift.end_time || !newShift.location_id) {
    return conflicts;
  }
  
  const newStart = new Date(newShift.start_time);
  const newEnd = new Date(newShift.end_time);
  
  existingShifts.forEach(existingShift => {
    if (existingShift.location_id !== newShift.location_id) {
      return; // Different location, no conflict
    }
    
    const existingStart = new Date(existingShift.start_time);
    const existingEnd = new Date(existingShift.end_time);
    
    // Check for time overlap
    if (newStart < existingEnd && newEnd > existingStart) {
      conflicts.push(`Time conflict with shift ${existingShift.shift_id}`);
    }
    
    // Check for employee conflicts if employee is specified
    if (employeeId) {
      const employeeAssignments = existingShift.assignments.filter(
        assignment => assignment.employee_id === employeeId
      );
      
      if (employeeAssignments.length > 0) {
        conflicts.push(`Employee ${employeeId} is already assigned to shift ${existingShift.shift_id}`);
      }
    }
  });
  
  return conflicts;
} 