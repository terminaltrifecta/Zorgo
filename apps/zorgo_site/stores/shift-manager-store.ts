import { create } from "zustand";
import { devtools } from "zustand/middleware";
import {
  type Employee,
  type EmployeeRole,
  type EmployeeShift,
  type EmployeeShiftWithEmployee,
  type Shift,
  type ShiftStatus,
  type ShiftWithDetails,
  type WorkPeriod,
  type Location,
  type ShiftsUIState,
  type CreateShiftForm,
  type CreateEmployeeForm,
  type CreateWorkPeriodForm,
  type AssignEmployeeForm,
  type ShiftFilters,
  type TimelineShift,
} from "@/interface";
import { supabase } from "@/lib/supabase";
import { format, parseISO, addDays, startOfWeek, endOfWeek } from 'date-fns';

// Constants
const DATE_RANGE_DAYS = 15; // Days to fetch before/after selected date
const REALTIME_DEBOUNCE_MS = 1000; // Debounce time for realtime updates

/**
 * Helper to map array results into record keyed by ID
 * Handles bigint conversion from Supabase
 */
function toRecord<T extends { [key: string]: any }>(
  array: T[],
  key: keyof T
): Record<string | number, T> {
  return array.reduce(
    (acc, cur) => {
      const keyValue = cur[key];
      const normalizedKey = typeof keyValue === 'string' ? parseInt(keyValue, 10) : keyValue;
      acc[normalizedKey] = cur;
      return acc;
    },
    {} as Record<string | number, T>
  );
}

/**
 * Helper to build date range for shift queries
 */
function buildDateRange(date: string): { start: string; end: string } {
  const baseDate = new Date(`${date}T00:00:00.000Z`);
  const rangeStart = new Date(baseDate);
  rangeStart.setUTCDate(rangeStart.getUTCDate() - DATE_RANGE_DAYS);
  const rangeEnd = new Date(baseDate);
  rangeEnd.setUTCDate(rangeEnd.getUTCDate() + DATE_RANGE_DAYS);
  
  return {
    start: rangeStart.toISOString(),
    end: rangeEnd.toISOString()
  };
}

/**
 * Helper to transform shift data into ShiftWithDetails
 */
function transformShiftData(shift: any, shiftStatuses: Record<number, ShiftStatus>): ShiftWithDetails {
  const validAssignments = (shift.employee_shifts || []).filter((assignment: any) => {
    if (!assignment.employees) {
      console.warn("Found employee assignment without employee data:", assignment);
      return false;
    }
    return true;
  }).map((assignment: any) => ({
    ...assignment,
    employee: assignment.employees, // Map the joined employee data to the expected structure
    shift_status: assignment.shift_statuses // Map the joined status data to the expected structure
  }));

  return {
    ...shift,
    work_period: shift.work_periods,
    role: shift.employee_roles,
    assignments: validAssignments
  };
}

interface ShiftManagerStoreState {
  // Entity collections keyed by their primary ID for O(1) look-ups
  locations: Record<number, Location>;
  workPeriods: Record<number, WorkPeriod>;
  shifts: Record<number, ShiftWithDetails>;
  employees: Record<number, Employee>;
  employeeRoles: Record<number, EmployeeRole>;
  shiftStatuses: Record<number, ShiftStatus>;
  
  // UI & derived data
  ui: ShiftsUIState;
  
  // Cache management
  lastFetchTime: number;
  isInitialized: boolean;
}

interface ShiftManagerActions {
  // Initialization & teardown
  init: (initialLocationId: number | null, date: string, allowedLocations?: number[]) => Promise<void>;
  cleanup: () => void;

  // Employee CRUD operations
  createEmployee: (payload: CreateEmployeeForm) => Promise<Employee>;
  updateEmployee: (employeeId: number, payload: Partial<Employee>) => Promise<void>;
  deleteEmployee: (employeeId: number) => Promise<void>;
  
  // Shift CRUD operations
  createShift: (payload: CreateShiftForm) => Promise<Shift>;
  updateShift: (shiftId: number, payload: Partial<Shift>) => Promise<void>;
  deleteShift: (shiftId: number) => Promise<void>;
  duplicateShift: (shiftId: number, newDate: string) => Promise<Shift>;

  // Shift assignment operations
  assignEmployee: (payload: AssignEmployeeForm) => Promise<void>;
  unassignEmployee: (employeeShiftId: number) => Promise<void>;
  updateEmployeeShiftStatus: (employeeShiftId: number, statusId: number) => Promise<void>;

  // Work Period CRUD operations
  createWorkPeriod: (payload: CreateWorkPeriodForm) => Promise<WorkPeriod>;
  updateWorkPeriod: (workPeriodId: number, payload: Partial<WorkPeriod>) => Promise<void>;
  deleteWorkPeriod: (workPeriodId: number) => Promise<void>;

  // Role CRUD operations
  createRole: (payload: Partial<EmployeeRole>) => Promise<void>;
  updateRole: (roleId: number, payload: Partial<EmployeeRole>) => Promise<void>;
  deleteRole: (roleId: number) => Promise<void>;

  // Filtering and search
  filterShifts: (filters: ShiftFilters) => ShiftWithDetails[];
  getShiftsForDate: (date: string) => ShiftWithDetails[];
  getShiftsForWorkPeriod: (workPeriodId: number) => ShiftWithDetails[];
  getUnassignedShifts: () => ShiftWithDetails[];
  getEmployeesByRole: (roleId: number) => Employee[];

  // UI state management
  setSelectedDate: (date: string) => Promise<void>;
  setSelectedLocation: (locationId: number | null) => Promise<void>;
  setSelectedWorkPeriod: (workPeriodId: number | null) => Promise<void>;
  setViewMode: (mode: 'timeline' | 'calendar' | 'list') => void;
  setFilters: (filters: Partial<ShiftFilters>) => void;
  clearError: () => void;

  // Data management
  refetch: () => Promise<void>;
  refetchAll: () => Promise<void>;
}

const useShiftManagerStore = create<
  ShiftManagerStoreState & ShiftManagerActions
>()(
  devtools(
    (set, get) => {
      // ---- internal state ----
      let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;
      let refetchTimeout: NodeJS.Timeout | null = null;

      // ---- internal helpers ----
      const setLoading = (loading: boolean) => {
        set((state) => ({
          ui: { ...state.ui, loading },
        }));
      };

      const setError = (error: string | null) => {
        set((state) => ({
          ui: { ...state.ui, error },
        }));
      };

      const debouncedRefetch = () => {
        if (refetchTimeout) clearTimeout(refetchTimeout);
        refetchTimeout = setTimeout(() => {
          get().refetch();
        }, REALTIME_DEBOUNCE_MS);
      };

      // ---- data fetchers ----
      const fetchLocations = async (allowedLocations?: number[]) => {
        let query = supabase
          .schema("staging")
          .from("locations")
          .select("*");
        if (allowedLocations && allowedLocations.length > 0) {
          query = query.in("location_id", allowedLocations);
        }
        const { data, error } = await query;
        if (error) throw error;
        // Normalize location_name for UI compatibility
        const normalized = (data || []).map(loc => ({
          ...loc,
          location_name: loc.location_name || loc.name || "Unnamed Location"
        }));
        return toRecord(normalized, "location_id");
      };

      const fetchEmployees = async () => {
        const { data, error } = await supabase
          .schema("staging")
          .from("employees")
          .select("*");
        if (error) throw error;
        return toRecord(data || [], "employee_id");
      };

      const fetchRoles = async () => {
        const { data, error } = await supabase
          .schema("staging")
          .from("employee_roles")
          .select("*");
        if (error) throw error;
        return toRecord(data || [], "role_id");
      };

      const fetchShiftStatuses = async () => {
        const { data, error } = await supabase
          .schema("staging")
          .from("shift_statuses")
          .select("*");
        if (error) throw error;
        return toRecord(data || [], "shift_status_id");
      };

      const fetchWorkPeriods = async (locationId: number | null) => {
        let query = supabase
          .schema("staging")
          .from("work_periods")
          .select("*");
        
        if (locationId !== null && locationId !== undefined) {
          query = query.eq("location_id", locationId);
        }
        
        const { data, error } = await query;
        if (error) throw error;
        return toRecord(data || [], "work_period_id");
      };

      const fetchShifts = async (locationId: number | null, date: string) => {
        const { start: rangeStartStr, end: rangeEndStr } = buildDateRange(date);
        
        let query = supabase
          .schema("staging")
          .from("shifts")
          .select(
            `*, 
             work_periods(*), 
             employee_roles(*), 
             employee_shifts(
               *, 
               employees(*), 
               shift_statuses(*)
             )`
          )
          .gte("start_time", rangeStartStr)
          .lt("start_time", rangeEndStr);
        
        if (locationId !== null && locationId !== undefined) {
          query = query.eq("location_id", locationId);
        }
        
        const { data, error } = await query;
        if (error) throw error;
        
        const shiftStatuses = get().shiftStatuses;
        return toRecord(
          (data || []).map(shift => transformShiftData(shift, shiftStatuses)),
          "shift_id"
        );
      };

      // Ensure a work period covering the given date exists; if not, create one
      const ensureWorkPeriodForDate = async (locationId: number, dateISO: string): Promise<WorkPeriod> => {
        const { workPeriods } = get();

        const targetDate = new Date(dateISO + "T00:00:00.000Z");
        const existing = Object.values(workPeriods).find((wp) => {
          const start = new Date(wp.start_date);
          const end = wp.end_date ? new Date(wp.end_date) : start;
          // inclusive range
          return start <= targetDate && targetDate <= end && wp.location_id === locationId;
        });

        if (existing) return existing;

        // Build a new work-period spanning Sun-Sat of the week containing the date
        const weekStart = new Date(targetDate);
        weekStart.setUTCHours(0, 0, 0, 0);
        weekStart.setUTCDate(weekStart.getUTCDate() - weekStart.getUTCDay());

        const weekEnd = new Date(weekStart);
        weekEnd.setUTCDate(weekStart.getUTCDate() + 6);

        // Check DB for existing record with same start_date (unique constraint)
        const { data: existingWP } = await supabase
          .schema("staging")
          .from("work_periods")
          .select("*")
          .eq("start_date", weekStart.toISOString())
          .single();

        let finalWP = existingWP as any;

        if (!existingWP) {
          const { data, error } = await supabase
            .schema("staging")
            .from("work_periods")
            .insert({
              start_date: weekStart.toISOString(),
              end_date: weekEnd.toISOString(),
              location_id: locationId,
              is_published: true,
            })
            .select()
            .single();

          if (error || !data) {
            throw error || new Error("Failed to create work period");
          }
          finalWP = data;
        }

        // Merge into state
        set((state) => ({
          workPeriods: { ...state.workPeriods, [finalWP.work_period_id]: finalWP },
          ui: { ...state.ui, selectedWorkPeriodId: finalWP.work_period_id },
        }));

        return finalWP as unknown as WorkPeriod;
      };

      const fetchAllEntities = async (locationId: number | null, date: string, allowedLocations?: number[]) => {
        console.log("fetchAllEntities called with:", { locationId, date, allowedLocations });
        setLoading(true);
        
        try {
          // Fetch all entities in parallel for better performance
          const [locations, employees, roles, statuses, workPeriods, shifts] = await Promise.all([
            fetchLocations(allowedLocations),
            fetchEmployees(),
            fetchRoles(),
            fetchShiftStatuses(),
            fetchWorkPeriods(locationId),
            fetchShifts(locationId, date)
          ]);

          set({
            locations,
            employees,
            employeeRoles: roles,
            shiftStatuses: statuses,
            workPeriods,
            shifts,
            lastFetchTime: Date.now(),
            isInitialized: true,
            ui: {
              ...get().ui,
              loading: false,
              error: null,
              // Auto-select first location if none selected and locations are available
              selectedLocationId: get().ui.selectedLocationId || 
                (Object.keys(locations).length > 0 ? Number(Object.keys(locations)[0]) : null)
            }
          });

          // After basic entities are set, ensure a work-period exists for the selected date
          const currentLocationId = (get().ui.selectedLocationId ?? null) as number | null;
          if (currentLocationId !== null) {
            try {
              await ensureWorkPeriodForDate(currentLocationId, date);
            } catch (wpErr) {
              console.error("Failed ensuring work period:", wpErr);
            }
          }

        } catch (error) {
          console.error("Error fetching entities:", error);
          setError(error instanceof Error ? error.message : "Failed to fetch data");
          setLoading(false);
        }
      };

      // ---- realtime management ----
      const setupRealtime = () => {
        if (realtimeChannel) return;

        realtimeChannel = supabase.channel("shift-manager-realtime")
          .on("postgres_changes", {
            event: "*",
            schema: "staging",
            table: "shifts"
          }, debouncedRefetch)
          .on("postgres_changes", {
            event: "*",
            schema: "staging",
            table: "employee_shifts"
          }, debouncedRefetch)
          .on("postgres_changes", {
            event: "*",
            schema: "staging",
            table: "work_periods"
          }, debouncedRefetch)
          .subscribe();
      };

      const teardownRealtime = () => {
        if (realtimeChannel) {
          realtimeChannel.unsubscribe();
          realtimeChannel = null;
        }
        if (refetchTimeout) {
          clearTimeout(refetchTimeout);
          refetchTimeout = null;
        }
      };

      // ---- CRUD operations ----
      const createEmployeeOperation = async (payload: CreateEmployeeForm): Promise<Employee> => {
        const { data, error } = await supabase
          .schema("staging")
          .from("employees")
          .insert({
            first_name: payload.firstName,
            last_name: payload.lastName,
            phone_number: payload.phone ? parseInt(payload.phone, 10) : null,
            location_id: payload.locationId,
            pay_rate: payload.payRate ? parseFloat(payload.payRate.toString()) : null,
          })
          .select()
          .single();

        if (error) throw error;
        return data;
      };

      const createShiftOperation = async (payload: any): Promise<Shift> => {
        /*
         * Normalise two possible payload shapes:
         *   A) Refactored CreateShiftForm – { workPeriodId, roleId, date, startTime, endTime }
         *   B) Legacy form – { work_period_id, role_id, start_time (ISO), end_time (ISO) }
         */

        // Extract identifiers (support both camelCase & snake_case)
        const workPeriodId = payload.workPeriodId ?? payload.work_period_id;
        const roleId = payload.roleId ?? payload.role_id;
        const locationId = payload.location_id ?? (get().ui.selectedLocationId ?? 1);

        if (!workPeriodId || !roleId) {
          throw new Error("Shift payload missing workPeriodId or roleId");
        }

        // Build full ISO timestamps
        let startDateTime: string;
        let endDateTime: string;

        if (payload.date && payload.startTime && payload.endTime) {
          // New shape – assemble the date + time fragments
          startDateTime = `${payload.date}T${payload.startTime}:00.000Z`;
          endDateTime = `${payload.date}T${payload.endTime}:00.000Z`;
        } else if (payload.start_time && payload.end_time) {
          // Legacy shape already contains ISO strings
          startDateTime = payload.start_time;
          endDateTime = payload.end_time;
        } else {
          throw new Error("Invalid shift payload: missing date/time fields");
        }

        const { data, error } = await supabase
          .schema("staging")
          .from("shifts")
          .insert({
            work_period_id: workPeriodId,
            location_id: locationId,
            role_id: roleId,
            start_time: startDateTime,
            end_time: endDateTime,
            is_published: false,
          })
          .select()
          .single();

        if (error) throw error;
        return data;
      };

      const assignEmployeeOperation = async (payload: AssignEmployeeForm): Promise<void> => {
        const { error } = await supabase
          .schema("staging")
          .from("employee_shifts")
          .insert({
            employee_id: payload.employeeId,
            shift_id: payload.shiftId,
            shift_status_id: payload.statusId || 1,
            is_active: true,
            notes: payload.notes,
          });

        if (error) throw error;
      };

      return {
        // Initial state
        locations: {},
        workPeriods: {},
        shifts: {},
        employees: {},
        employeeRoles: {},
        shiftStatuses: {},
        lastFetchTime: 0,
        isInitialized: false,
        ui: {
          selectedDate: format(new Date(), "yyyy-MM-dd"),
          selectedLocationId: null,
          selectedWorkPeriodId: null,
          loading: false,
          error: null,
          viewMode: 'timeline',
          showUnassignedOnly: false,
          showPublishedOnly: false,
        },

        // Initialization & teardown
        init: async (initialLocationId: number | null, date: string, allowedLocations?: number[]) => {
          await fetchAllEntities(initialLocationId, date, allowedLocations);
          setupRealtime();
        },

        cleanup: () => {
          teardownRealtime();
        },

        // Employee CRUD operations
        createEmployee: async (payload: CreateEmployeeForm) => {
          set((state) => ({ ui: { ...state.ui, loading: true, error: null } }));
          
          try {
            const response = await fetch('/api/employees', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                first_name: payload.firstName,
                last_name: payload.lastName,
                phone_number: payload.phone ? parseInt(payload.phone) : undefined,
                location_id: payload.locationId || get().ui.selectedLocationId || 1,
                pay_rate: payload.payRate ? parseInt(payload.payRate.toString()) : undefined,
                // Additional fields that might be needed
                employment_type: payload.employmentType,
                notes: payload.notes,
              }),
            });
            
            if (!response.ok) {
              throw new Error(`Failed to create employee: ${response.statusText}`);
            }
            
            const newEmployee = await response.json();
            
            set((state) => ({
              employees: { ...state.employees, [newEmployee.employee_id]: newEmployee },
              ui: { ...state.ui, loading: false },
            }));
            
            return newEmployee;
          } catch (error) {
            console.error('Error creating employee:', error);
            set((state) => ({
              ui: { 
                ...state.ui, 
                loading: false, 
                error: error instanceof Error ? error.message : 'Failed to create employee' 
              },
            }));
            throw error;
          }
        },

        updateEmployee: async (employeeId: number, payload: Partial<Employee>) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("employees")
              .update(payload)
              .eq("employee_id", employeeId);

            if (error) throw error;

            // Update local state
            set((state) => ({
              employees: {
                ...state.employees,
                [employeeId]: { ...state.employees[employeeId], ...payload } as Employee,
              },
            }));

            setLoading(false);
          } catch (error) {
            console.error("Error updating employee:", error);
            setError(error instanceof Error ? error.message : "Failed to update employee");
            setLoading(false);
            throw error;
          }
        },

        deleteEmployee: async (employeeId: number) => {
          setLoading(true);
          try {
            // First, delete any employee shift assignments
            const { error: shiftAssignmentsError } = await supabase
              .schema("staging")
              .from("employee_shifts")
              .delete()
              .eq("employee_id", employeeId);

            if (shiftAssignmentsError) throw shiftAssignmentsError;

            // Now delete the employee
            const { error } = await supabase
              .schema("staging")
              .from("employees")
              .delete()
              .eq("employee_id", employeeId);

            if (error) throw error;

            // Update local state
            set((state) => {
              const { [employeeId]: deleted, ...remainingEmployees } = state.employees;
              return { employees: remainingEmployees };
            });

            setLoading(false);
          } catch (error) {
            console.error("Error deleting employee:", error);
            setError(error instanceof Error ? error.message : "Failed to delete employee");
            setLoading(false);
            throw error;
          }
        },

        // Shift CRUD operations
        createShift: async (payload: CreateShiftForm) => {
          setLoading(true);
          try {
            const data = await createShiftOperation(payload);

            // If employee is assigned, create employee_shift record
            if (payload.assignedEmployeeId) {
              await assignEmployeeOperation({
                shiftId: data.shift_id,
                employeeId: payload.assignedEmployeeId,
              });
            }

            await get().refetch();
            setLoading(false);
            return data;
          } catch (error) {
            console.error("Error creating shift:", error);
            setError(error instanceof Error ? error.message : "Failed to create shift");
            setLoading(false);
            throw error;
          }
        },

        updateShift: async (shiftId: number, payload: Partial<Shift>) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("shifts")
              .update(payload)
              .eq("shift_id", shiftId);

            if (error) throw error;

            // Update local state
            set((state) => ({
              shifts: {
                ...state.shifts,
                [shiftId]: { ...state.shifts[shiftId], ...payload } as ShiftWithDetails,
              },
            }));

            setLoading(false);
          } catch (error) {
            console.error("Error updating shift:", error);
            setError(error instanceof Error ? error.message : "Failed to update shift");
            setLoading(false);
            throw error;
          }
        },

        deleteShift: async (shiftId: number) => {
          setLoading(true);
          try {
            // First, delete any employee shift assignments
            const { error: shiftAssignmentsError } = await supabase
              .schema("staging")
              .from("employee_shifts")
              .delete()
              .eq("shift_id", shiftId);

            if (shiftAssignmentsError) throw shiftAssignmentsError;

            // Now delete the shift
            const { error } = await supabase
              .schema("staging")
              .from("shifts")
              .delete()
              .eq("shift_id", shiftId);

            if (error) throw error;

            // Update local state immediately
            set((state) => {
              const { [shiftId]: deleted, ...remainingShifts } = state.shifts;
              return { shifts: remainingShifts };
            });

            setLoading(false);
          } catch (error) {
            console.error("Error deleting shift:", error);
            setError(error instanceof Error ? error.message : "Failed to delete shift");
            setLoading(false);
            throw error;
          }
        },

        duplicateShift: async (shiftId: number, newDate: string) => {
          setLoading(true);
          try {
            const originalShift = get().shifts[shiftId];
            if (!originalShift) throw new Error("Shift not found");

            const startTime = parseISO(originalShift.start_time);
            const endTime = parseISO(originalShift.end_time);
            
            const newStartTime = `${newDate}T${format(startTime, "HH:mm:ss")}.000Z`;
            const newEndTime = `${newDate}T${format(endTime, "HH:mm:ss")}.000Z`;

            const { data, error } = await supabase
              .schema("staging")
              .from("shifts")
              .insert({
                work_period_id: originalShift.work_period_id,
                location_id: originalShift.location_id,
                role_id: originalShift.role_id,
                start_time: newStartTime,
                end_time: newEndTime,
                is_published: false,
              })
              .select()
              .single();

            if (error) throw error;

            await get().refetch();
            setLoading(false);
            return data;
          } catch (error) {
            console.error("Error duplicating shift:", error);
            setError(error instanceof Error ? error.message : "Failed to duplicate shift");
            setLoading(false);
            throw error;
          }
        },

        // Shift assignment operations
        assignEmployee: async (payload: AssignEmployeeForm) => {
          set((state) => ({ ui: { ...state.ui, loading: true, error: null } }));

          try {
            const nowISO = new Date().toISOString();
            const { data: assignment, error } = await supabase
              .schema("staging")
              .from("employee_shifts")
              .insert({
                employee_id: payload.employeeId,
                shift_id: payload.shiftId,
                shift_status_id: payload.statusId || 1,
                is_active: payload.isActive !== undefined ? payload.isActive : true,
                notes: payload.notes,
                created_at: nowISO,
                updated_at: nowISO,
              })
              .select()
              .single();
            if (error || !assignment) {
              throw error || new Error("Failed to insert assignment");
            }
             
            // Update the shift with the new assignment
            set((state) => {
              const updatedShifts = { ...state.shifts };
              const shift = updatedShifts[payload.shiftId];
              if (shift) {
                const employee = state.employees[payload.employeeId];
                const status = state.shiftStatuses[payload.statusId || 1];
                
                updatedShifts[payload.shiftId] = {
                  ...shift,
                  assignments: [
                    ...shift.assignments,
                    {
                      ...assignment,
                      employee,
                      shift_status: status || null,
                    },
                  ],
                };
              }
              
              return {
                shifts: updatedShifts,
                ui: { ...state.ui, loading: false },
              };
            });
            
            return assignment;
          } catch (error) {
            console.error('Error assigning employee:', error);
            set((state) => ({
              ui: { 
                ...state.ui, 
                loading: false, 
                error: error instanceof Error ? error.message : 'Failed to assign employee' 
              },
            }));
            throw error;
          }
        },

        unassignEmployee: async (employeeShiftId: number) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("employee_shifts")
              .delete()
              .eq("employee_shift_id", employeeShiftId);

            if (error) throw error;

            // Update local state by removing the assignment
            set((state) => {
              const updatedShifts = { ...state.shifts };
              Object.keys(updatedShifts).forEach(shiftId => {
                const shift = updatedShifts[parseInt(shiftId)];
                if (shift && shift.assignments) {
                  shift.assignments = shift.assignments.filter(
                    assignment => assignment.employee_shift_id !== employeeShiftId
                  );
                }
              });
              return { shifts: updatedShifts };
            });

            setLoading(false);
          } catch (error) {
            console.error("Error unassigning employee:", error);
            setError(error instanceof Error ? error.message : "Failed to unassign employee");
            setLoading(false);
            throw error;
          }
        },

        updateEmployeeShiftStatus: async (employeeShiftId: number, statusId: number) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("employee_shifts")
              .update({ shift_status_id: statusId })
              .eq("employee_shift_id", employeeShiftId);

            if (error) throw error;

            // Update local state
            set((state) => {
              const updatedShifts = { ...state.shifts };
              Object.keys(updatedShifts).forEach(shiftId => {
                const shift = updatedShifts[parseInt(shiftId)];
                if (shift && shift.assignments) {
                  shift.assignments = shift.assignments.map(assignment => {
                    if (assignment.employee_shift_id === employeeShiftId) {
                      return {
                        ...assignment,
                        shift_status_id: statusId,
                        shift_statuses: state.shiftStatuses[statusId]
                      };
                    }
                    return assignment;
                  });
                }
              });
              return { shifts: updatedShifts };
            });

            setLoading(false);
          } catch (error) {
            console.error("Error updating employee shift status:", error);
            setError(error instanceof Error ? error.message : "Failed to update status");
            setLoading(false);
            throw error;
          }
        },

        // Work Period CRUD operations
        createWorkPeriod: async (payload: CreateWorkPeriodForm) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema("staging")
              .from("work_periods")
              .insert({
                start_date: payload.startDate,
                end_date: payload.endDate,
                location_id: payload.locationId,
                is_published: true,
              })
              .select()
              .single();

            if (error) throw error;

            await get().refetch();
            setLoading(false);
            return data;
          } catch (error) {
            console.error("Error creating work period:", error);
            setError(error instanceof Error ? error.message : "Failed to create work period");
            setLoading(false);
            throw error;
          }
        },

        updateWorkPeriod: async (workPeriodId: number, payload: Partial<WorkPeriod>) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("work_periods")
              .update(payload)
              .eq("work_period_id", workPeriodId);

            if (error) throw error;

            // Update local state
            set((state) => ({
              workPeriods: {
                ...state.workPeriods,
                [workPeriodId]: { ...state.workPeriods[workPeriodId], ...payload } as WorkPeriod,
              },
            }));

            setLoading(false);
          } catch (error) {
            console.error("Error updating work period:", error);
            setError(error instanceof Error ? error.message : "Failed to update work period");
            setLoading(false);
            throw error;
          }
        },

        deleteWorkPeriod: async (workPeriodId: number) => {
          setLoading(true);
          try {
            // First, delete any shifts using this work period
            const { error: shiftsError } = await supabase
              .schema("staging")
              .from("shifts")
              .delete()
              .eq("work_period_id", workPeriodId);

            if (shiftsError) throw shiftsError;

            // Now delete the work period
            const { error } = await supabase
              .schema("staging")
              .from("work_periods")
              .delete()
              .eq("work_period_id", workPeriodId);

            if (error) throw error;

            // Update local state
            set((state) => {
              const { [workPeriodId]: deleted, ...remainingWorkPeriods } = state.workPeriods;
              
              // Also remove any shifts that were associated with this work period
              const remainingShifts = { ...state.shifts };
              Object.keys(remainingShifts).forEach(shiftId => {
                const shift = remainingShifts[parseInt(shiftId)];
                if (shift && shift.work_period_id === workPeriodId) {
                  delete remainingShifts[parseInt(shiftId)];
                }
              });
              
              return { 
                workPeriods: remainingWorkPeriods,
                shifts: remainingShifts
              };
            });

            setLoading(false);
          } catch (error) {
            console.error("Error deleting work period:", error);
            setError(error instanceof Error ? error.message : "Failed to delete work period");
            setLoading(false);
            throw error;
          }
        },

        // Role CRUD operations
        createRole: async (payload: Partial<EmployeeRole>) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("employee_roles")
              .insert(payload);

            if (error) throw error;

            await get().refetch();
            setLoading(false);
          } catch (error) {
            console.error("Error creating role:", error);
            setError(error instanceof Error ? error.message : "Failed to create role");
            setLoading(false);
            throw error;
          }
        },

        updateRole: async (roleId: number, payload: Partial<EmployeeRole>) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("employee_roles")
              .update(payload)
              .eq("role_id", roleId);

            if (error) throw error;

            // Update local state
            set((state) => ({
              employeeRoles: {
                ...state.employeeRoles,
                [roleId]: { ...state.employeeRoles[roleId], ...payload } as EmployeeRole,
              },
            }));

            setLoading(false);
          } catch (error) {
            console.error("Error updating role:", error);
            setError(error instanceof Error ? error.message : "Failed to update role");
            setLoading(false);
            throw error;
          }
        },

        deleteRole: async (roleId: number) => {
          setLoading(true);
          try {
            // Check if any shifts are using this role
            const shiftsUsingRole = Object.values(get().shifts).filter(
              shift => shift.role_id === roleId
            );

            if (shiftsUsingRole && shiftsUsingRole.length > 0) {
              // Delete shifts using this role
              const { error: shiftsError } = await supabase
                .schema("staging")
                .from("shifts")
                .delete()
                .eq("role_id", roleId);

              if (shiftsError) throw shiftsError;
            }

            // Now delete the role
            const { error } = await supabase
              .schema("staging")
              .from("employee_roles")
              .delete()
              .eq("role_id", roleId);

            if (error) throw error;

            // Update local state immediately
            set((state) => {
              const { [roleId]: deleted, ...remainingRoles } = state.employeeRoles;
              
              // Also remove any shifts that were associated with this role
              const remainingShifts = { ...state.shifts };
              Object.keys(remainingShifts).forEach(shiftId => {
                const shift = remainingShifts[parseInt(shiftId)];
                if (shift && shift.role_id === roleId) {
                  delete remainingShifts[parseInt(shiftId)];
                }
              });
              
              return { 
                employeeRoles: remainingRoles,
                shifts: remainingShifts
              };
            });

            setLoading(false);
          } catch (error) {
            console.error("Error deleting role:", error);
            setError(error instanceof Error ? error.message : "Failed to delete role");
            setLoading(false);
            throw error;
          }
        },

        // Filtering and search
        filterShifts: (filters: ShiftFilters) => {
          const { shifts } = get();
          let filteredShifts = Object.values(shifts);

          if (filters.locationId) {
            filteredShifts = filteredShifts.filter(shift => shift.location_id === filters.locationId);
          }

          if (filters.workPeriodId) {
            filteredShifts = filteredShifts.filter(shift => shift.work_period_id === filters.workPeriodId);
          }

          if (filters.roleId) {
            filteredShifts = filteredShifts.filter(shift => shift.role_id === filters.roleId);
          }

          if (filters.employeeId) {
            filteredShifts = filteredShifts.filter(shift => 
              shift.assignments.some(assignment => assignment.employee_id === filters.employeeId)
            );
          }

          if (filters.statusId) {
            filteredShifts = filteredShifts.filter(shift => 
              shift.assignments.some(assignment => assignment.shift_status_id === filters.statusId)
            );
          }

          if (filters.dateRange) {
            filteredShifts = filteredShifts.filter(shift => {
              const shiftDate = new Date(shift.start_time);
              const startDate = new Date(filters.dateRange!.start);
              const endDate = new Date(filters.dateRange!.end);
              return shiftDate >= startDate && shiftDate <= endDate;
            });
          }

          if (filters.isPublished !== undefined) {
            filteredShifts = filteredShifts.filter(shift => shift.is_published === filters.isPublished);
          }

          if (filters.isAssigned !== undefined) {
            filteredShifts = filteredShifts.filter(shift => 
              filters.isAssigned ? shift.assignments.length > 0 : shift.assignments.length === 0
            );
          }

          return filteredShifts;
        },

        getShiftsForDate: (date: string) => {
          const { shifts } = get();
          return Object.values(shifts).filter(shift => {
            const shiftDate = format(parseISO(shift.start_time), "yyyy-MM-dd");
            return shiftDate === date;
          });
        },

        getShiftsForWorkPeriod: (workPeriodId: number) => {
          const { shifts } = get();
          return Object.values(shifts).filter(shift => shift.work_period_id === workPeriodId);
        },

        getUnassignedShifts: () => {
          const { shifts } = get();
          return Object.values(shifts).filter(shift => shift.assignments.length === 0);
        },

        getEmployeesByRole: (roleId: number) => {
          const { employees } = get();
          // Since we don't have role assignments table, we'll return all employees
          // This can be enhanced when role assignments are properly implemented
          return Object.values(employees);
        },

        // UI state management
        setSelectedDate: async (date: string) => {
          set((state) => ({
            ui: { ...state.ui, selectedDate: date },
          }));
          await get().refetch();
        },

        setSelectedLocation: async (locationId: number | null) => {
          set((state) => ({
            ui: { ...state.ui, selectedLocationId: locationId },
          }));
          // Only refetch if we don't have locations loaded yet
          const { locations } = get();
          if (Object.keys(locations).length === 0) {
            await get().refetch();
          }
        },

        setSelectedWorkPeriod: async (workPeriodId: number | null) => {
          set((state) => ({
            ui: { ...state.ui, selectedWorkPeriodId: workPeriodId },
          }));
        },

        setViewMode: (mode: 'timeline' | 'calendar' | 'list') => {
          set((state) => ({
            ui: { ...state.ui, viewMode: mode },
          }));
        },

        setFilters: (filters: Partial<ShiftFilters>) => {
          set((state) => ({
            ui: { ...state.ui, ...filters },
          }));
        },

        clearError: () => {
          set((state) => ({
            ui: { ...state.ui, error: null },
          }));
        },

        // Data management
        refetch: async () => {
          const { ui } = get();
          await fetchAllEntities(ui.selectedLocationId, ui.selectedDate);
        },

        refetchAll: async () => {
          setLoading(true);
          try {
            const { ui } = get();
            
            // Fetch all entities without date restrictions
            const [locations, employees, roles, statuses, workPeriods] = await Promise.all([
              fetchLocations(),
              fetchEmployees(),
              fetchRoles(),
              fetchShiftStatuses(),
              fetchWorkPeriods(ui.selectedLocationId)
            ]);

            // Fetch all shifts for the current location (no date restrictions)
            let shiftsQuery = supabase
              .schema("staging")
              .from("shifts")
              .select(
                `*, 
                 work_periods(*), 
                 employee_roles(*), 
                 employee_shifts(
                   *, 
                   employees(*), 
                   shift_statuses(*)
                 )`
              );
            
            if (ui.selectedLocationId !== null && ui.selectedLocationId !== undefined) {
              shiftsQuery = shiftsQuery.eq("location_id", ui.selectedLocationId);
            }
            
            const { data: shiftsData, error: shiftsErr } = await shiftsQuery;
            if (shiftsErr) throw shiftsErr;

            // Transform shifts
            const shifts = toRecord(
              (shiftsData || []).map(shift => transformShiftData(shift, statuses)),
              "shift_id"
            );

            // Update state with all fetched data
            set({
              locations,
              employees,
              employeeRoles: roles,
              shiftStatuses: statuses,
              workPeriods,
              shifts,
              lastFetchTime: Date.now(),
            });

            setLoading(false);
          } catch (error) {
            console.error("Error in comprehensive refetch:", error);
            setError(error instanceof Error ? error.message : "Failed to refetch data");
            setLoading(false);
            throw error;
          }
        },
      };
    },
    {
      name: "shift-manager-store",
    }
  )
);

export default useShiftManagerStore;
