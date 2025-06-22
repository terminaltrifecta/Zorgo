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
}

export interface ShiftStatus {
  shift_status_id: number;
  status_name:
    | "Scheduled"
    | "Confirmed"
    | "Called in Sick"
    | "No Show"
    | "Covering";
  is_absent_status: boolean;
  is_payable: boolean;
}

export interface Shift {
  shift_id: number;
  work_period_id: number;
  location_id: number;
  start_time: string; // ISO 8601 string
  end_time: string; // ISO 8601 string
  is_published: boolean;
}

export interface EmployeeShift {
  employee_shift_id: number;
  employee_id: number;
  shift_id: number;
  shift_status_id: number;
  is_active: boolean;
}

// Composite type for use in the UI
export interface ShiftWithAssignment extends Shift {
  employee: Employee | null;
  status: ShiftStatus | null;
}

// New interfaces for Shifts Manager feature
export interface WorkPeriod {
  work_period_id: number;
  location_id: number;
  start_date: string; // ISO 8601 string (YYYY-MM-DD)
  end_date: string; // ISO 8601 string (YYYY-MM-DD)
}

export interface EmployeeRole {
  role_id: number;
  franchise_id: number;
  role_name: string;
}

// Enriched relationship types
export interface EmployeeShiftWithEmployee extends EmployeeShift {
  employee: Employee;
  status: ShiftStatus;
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
