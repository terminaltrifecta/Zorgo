// From your database schema
export interface Location {
  location_id: number;
  location_name: string;
  franchise_id: number;
  user_id: number;
  force_close: boolean;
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
  // Note: role_id does NOT exist in staging schema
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
  // Note: notes field does NOT exist in staging schema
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
}

export interface EmployeeRole {
  role_id: number; // smallint in DB
  franchise_id: number; // Required, not optional
  role_name: string;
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

// UI-specific state representations
export interface ShiftsUIState {
  selectedDate: string; // Currently focused date (YYYY-MM-DD)
  selectedLocationId: number | null;
  loading: boolean;
  error: string | null;
}

// Dashboard analytics & metrics derived from raw data
export interface LaborCostMetrics {
  totalHours: number;
  totalCost: number;
}

export interface ShiftAnalytics {
  activeShiftCount: number;
  absentCount: number;
  laborCost: LaborCostMetrics;
}
