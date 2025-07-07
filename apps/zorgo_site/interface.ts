// From your database schema
export interface Location {
  location_id: number;
  location_name: string;
  franchise_id: number;
  user_id?: string; // uuid in DB
  force_close: boolean;
  stripe_account_id?: string;
}

export interface Employee {
  employee_id: number;
  first_name: string;
  last_name: string;
  phone_number?: number; // bigint in DB but number in JS
  location_id: number; // Required, not optional
  pin?: number; // smallint
  user_id?: string; // uuid
  display_name?: string;
  pay_rate?: number; // smallint in DB, but number in JS
}

export interface ShiftStatus {
  shift_status_id: number; // smallint in DB
  status_name: string;
  is_absent?: boolean;
  is_payable?: boolean;
}

export interface Shift {
  shift_id: number;
  work_period_id: number;
  location_id: number;
  start_time: string; // timestamp with time zone
  end_time: string; // timestamp with time zone
  role_id: number; // smallint in DB
  is_published: boolean;
}

export interface EmployeeShift {
  employee_shift_id: number;
  employee_id: number;
  shift_id?: number; // Can be null in DB
  shift_status_id?: number; // smallint, can be null
  is_active: boolean;
  notes?: string;
  created_at: string; // Required in DB
  updated_at: string; // Required in DB
}

// Composite type for use in the UI
export interface ShiftWithAssignment extends Shift {
  employee: Employee | null;
  status: ShiftStatus | null;
}

// New interfaces for Shifts Manager feature
export interface WorkPeriod {
  work_period_id: number;
  start_date: string; // timestamp with time zone (not just date!)
  end_date?: string; // timestamp with time zone, can be null
  location_id?: number; // smallint, can be null
  is_published?: boolean; // Add missing field that the code expects
}

export interface EmployeeRole {
  role_id: number; // smallint in DB
  franchise_id: number; // Required, not optional
  role_name: string;
}

// New interfaces for enhanced scheduling
export interface EmployeeRoleAssignment {
  assignment_id: number;
  employee_id: number;
  role_id: number;
  is_primary: boolean;
  assigned_at: string;
  assigned_by?: number;
  notes?: string;
}

export interface ShiftTemplate {
  template_id: number;
  template_name: string;
  location_id: number;
  role_id: number;
  start_time: string; // time format (HH:MM:SS)
  end_time: string; // time format (HH:MM:SS)
  day_of_week?: number; // 0=Sunday, 1=Monday, etc.
  is_active: boolean;
  created_by?: number;
  created_at: string;
  notes?: string;
}

// Enriched relationship types
export interface EmployeeShiftWithEmployee extends EmployeeShift {
  employee: Employee;
  shift_status: ShiftStatus | null;
}

export interface ShiftWithDetails extends Shift {
  work_period: WorkPeriod;
  role: EmployeeRole | null;
  assignments: EmployeeShiftWithEmployee[];
}

// Employee with roles (for availability view)
export interface EmployeeWithRoles extends Employee {
  roles: Array<{
    role_id: number;
    role_name: string;
    is_primary: boolean;
    assigned_at: string;
  }>;
}

// Shift assignment view (for detailed shift info)
export interface ShiftAssignmentView {
  shift_id: number;
  work_period_id: number;
  location_id: number;
  start_time: string;
  end_time: string;
  role_id: number;
  is_published: boolean;
  shift_notes?: string;
  role_name?: string;
  employee_shift_id?: number;
  employee_id?: number;
  first_name?: string;
  last_name?: string;
  display_name?: string;
  status_name?: string;
  is_absent?: boolean;
  is_payable?: boolean;
  assignment_notes?: string;
  assigned_at?: string;
}

// UI-specific state representations
export interface ShiftsUIState {
  selectedDate: string; // Currently focused date (YYYY-MM-DD)
  selectedLocationId: number | null;
  selectedWorkPeriodId: number | null;
  loading: boolean;
  error: string | null;
  viewMode: 'timeline' | 'calendar' | 'list';
  showUnassignedOnly: boolean;
  showPublishedOnly: boolean;
  roleId?: number;
  statusId?: number;
  isAssigned?: boolean;
  isPublished?: boolean;
}

// Dashboard analytics & metrics derived from raw data
export interface LaborCostMetrics {
  totalHours: number;
  totalCost: number;
  averageHourlyRate: number;
}

export interface ShiftAnalytics {
  activeShiftCount: number;
  absentCount: number;
  unassignedCount: number;
  laborCost: LaborCostMetrics;
  roleDistribution: Record<string, number>;
  locationDistribution: Record<string, number>;
}

// Form types for creating/editing
export interface CreateShiftForm {
  workPeriodId: number;
  roleId: number;
  date: string;
  startTime: string;
  endTime: string;
  assignedEmployeeId?: number;
  notes?: string;
}

export interface CreateEmployeeForm {
  firstName: string;
  lastName: string;
  phone?: string;
  locationId?: number;
  payRate?: number;
  primaryRoleId?: number;
  employmentType?: string;
  notes?: string;
}

export interface CreateWorkPeriodForm {
  startDate: string;
  endDate: string;
  locationId?: number;
}

export interface AssignEmployeeForm {
  employeeId: number;
  shiftId: number;
  statusId?: number;
  isActive?: boolean;
  notes?: string;
}

export interface ShiftFilters {
  locationId?: number;
  workPeriodId?: number;
  roleId?: number;
  employeeId?: number;
  statusId?: number;
  dateRange?: {
    start: string;
    end: string;
  };
  isPublished?: boolean;
  isAssigned?: boolean;
}

export interface TimelineShift {
  id: number;
  title: string;
  startTime: number; // decimal hours (e.g., 10.5 for 10:30)
  endTime: number; // decimal hours
  duration: number;
  employees: Array<{id: number, name: string, color: string}>;
  role: string;
  location: string;
  isAssigned: boolean;
  startTimeFormatted: string; // for display (e.g., "10:30")
  endTimeFormatted: string; // for display (e.g., "11:20")
  stackLevel?: number; // For smart positioning
  isCompact?: boolean; // For compact display logic
}
