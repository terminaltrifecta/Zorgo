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
  ShiftAnalytics,
  ShiftsUIState,
} from "@/interface";
import { supabase } from "@/lib/supabase";

/**
 * Helper to map array results into record keyed by ID
 */
function toRecord<T extends { [key: string]: any }>(
  array: T[],
  key: keyof T
): Record<string | number, T> {
  return array.reduce(
    (acc, cur) => {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore – key access is safe
      acc[cur[key]] = cur;
      return acc;
    },
    {} as Record<string | number, T>
  );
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
  analytics: ShiftAnalytics | null;
}

interface ShiftManagerActions {
  // Initialization & teardown
  init: (initialLocationId: number | null, date: string) => Promise<void>;
  cleanup: () => void;

  // CRUD operations
  createEmployee: (payload: Partial<Employee>) => Promise<void>;
  updateEmployee: (
    employeeId: number,
    payload: Partial<Employee>
  ) => Promise<void>;

  createShift: (payload: Partial<Shift>) => Promise<void>;
  updateShift: (shiftId: number, payload: Partial<Shift>) => Promise<void>;

  assignEmployee: (employeeShift: Partial<EmployeeShift>) => Promise<void>;
  updateEmployeeShiftStatus: (
    employeeShiftId: number,
    payload: Partial<EmployeeShift>
  ) => Promise<void>;

  unassignEmployee: (employeeShiftId: number) => Promise<void>;

  deleteEmployee: (employeeId: number) => Promise<void>;
  deleteShift: (shiftId: number) => Promise<void>;

  // Roles & Work Periods
  createRole: (payload: Partial<EmployeeRole>) => Promise<void>;
  updateRole: (roleId: number, payload: Partial<EmployeeRole>) => Promise<void>;
  deleteRole: (roleId: number) => Promise<void>;

  createWorkPeriod: (payload: Partial<WorkPeriod>) => Promise<void>;
  updateWorkPeriod: (
    workPeriodId: number,
    payload: Partial<WorkPeriod>
  ) => Promise<void>;
  deleteWorkPeriod: (workPeriodId: number) => Promise<void>;

  // Loading helpers
  refetch: () => Promise<void>;
  setSelectedDate: (date: string) => Promise<void>;
  setSelectedLocation: (locationId: number | null) => Promise<void>;
  clearError: () => void;
}

const useShiftManagerStore = create<
  ShiftManagerStoreState & ShiftManagerActions
>()(
  devtools(
    (set, get) => {
      // ---- internal helpers ----
      let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;
      let refetchTimeout: NodeJS.Timeout | null = null;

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

      // Fetchers
      const fetchAllEntities = async (
        locationId: number | null,
        date: string
      ) => {
        console.log("fetchAllEntities called with:", { locationId, date });
        setLoading(true);
        try {
          // Locations (filtered by id when provided)
          const { data: locationsData, error: locErr } = await supabase
            .schema("staging")
            .from("locations")
            .select("*");
          if (locErr) throw locErr;

          // Employees + status
          const { data: employeesData, error: employeesErr } = await supabase
            .schema("staging")
            .from("employees")
            .select("*");
          if (employeesErr) throw employeesErr;

          // Roles
          const { data: rolesData, error: rolesErr } = await supabase
            .schema("staging")
            .from("employee_roles")
            .select("*");
          if (rolesErr) throw rolesErr;

          // Shift Statuses
          const { data: statuses, error: statusesErr } = await supabase
            .schema("staging")
            .from("shift_statuses")
            .select("*");
          if (statusesErr) throw statusesErr;

          // Work Periods (optionally filtered by location)
          let workPeriodsQuery = supabase
            .schema("staging")
            .from("work_periods")
            .select("*");
          if (locationId !== null && locationId !== undefined) {
            workPeriodsQuery = workPeriodsQuery.eq("location_id", locationId);
          }
          const { data: workPeriods, error: wpErr } = await workPeriodsQuery;
          if (wpErr) throw wpErr;

          // Build date range - instead of just one day, fetch a broader range
          // This ensures we get shifts for work periods and the timeline view
          const baseDate = new Date(`${date}T00:00:00.000Z`);
          
          // Fetch shifts for a 2-week window around the selected date
          // This covers most work periods and provides good timeline data
          const rangeStart = new Date(baseDate);
          rangeStart.setUTCDate(rangeStart.getUTCDate() - 7); // 1 week before
          const rangeStartStr = rangeStart.toISOString();
          
          const rangeEnd = new Date(baseDate);
          rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 7); // 1 week after
          const rangeEndStr = rangeEnd.toISOString();

          console.log("Fetching shifts in date range:", {
            from: rangeStartStr,
            to: rangeEndStr,
            selectedDate: date
          });

          let shiftsQuery = supabase
            .schema("staging")
            .from("shifts")
            .select(
              `*, employee_shifts(*, employees(*), shift_statuses(*)), work_periods(*), employee_roles(*)`
            )
            .gte("start_time", rangeStartStr)
            .lt("start_time", rangeEndStr);
          if (locationId !== null && locationId !== undefined) {
            shiftsQuery = shiftsQuery.eq("location_id", locationId);
          }
          const { data: shiftsData, error: shiftsErr } = await shiftsQuery;
          if (shiftsErr) throw shiftsErr;

          console.log("Fetched shifts data:", {
            count: shiftsData?.length || 0,
            shifts: shiftsData?.map(s => ({
              shift_id: s.shift_id,
              start_time: s.start_time,
              work_period_id: s.work_period_id
            })) || []
          });

          // Map & transform
          const locationsRec = toRecord<Location>(
            locationsData ?? [],
            "location_id"
          );
          const employees = toRecord<Employee>(
            employeesData ?? [],
            "employee_id"
          );
          const employeeRoles = toRecord<EmployeeRole>(
            rolesData ?? [],
            "role_id"
          );
          const shiftStatuses = toRecord<ShiftStatus>(
            statuses ?? [],
            "shift_status_id"
          );
          const workPeriodRecords = toRecord<WorkPeriod>(
            workPeriods ?? [],
            "work_period_id"
          );

          // Transform shifts into ShiftWithDetails
          const shifts: Record<number, ShiftWithDetails> = {};
          (shiftsData ?? []).forEach((s) => {
            // Type cast due to Supabase returning any
            const shift = s as any;
            const assignments: EmployeeShiftWithEmployee[] = (
              shift.employee_shifts || []
            ).map((es: any) => ({
              employee_shift_id: es.employee_shift_id,
              employee_id: es.employee_id,
              shift_id: es.shift_id,
              shift_status_id: es.shift_status_id,
              is_active: es.is_active,
              notes: es.notes,
              created_at: es.created_at,
              updated_at: es.updated_at,
              employee: es.employees as Employee,
              shift_status: es.shift_statuses as ShiftStatus,
            }));

            shifts[shift.shift_id] = {
              shift_id: shift.shift_id,
              work_period_id: shift.work_period_id,
              location_id: shift.location_id,
              start_time: shift.start_time,
              end_time: shift.end_time,
              role_id: shift.role_id,
              is_published: shift.is_published,
              assignments,
              work_period: workPeriodRecords[shift.work_period_id],
              role: shift.employee_roles ?? null,
            } as ShiftWithDetails;
          });

          console.log("Processed shifts:", {
            totalShifts: Object.keys(shifts).length,
            shiftIds: Object.keys(shifts)
          });

          set({
            locations: locationsRec,
            employees,
            employeeRoles,
            shiftStatuses,
            workPeriods: workPeriodRecords,
            shifts,
          });

          setError(null);
        } catch (err: any) {
          console.error("[ShiftManagerStore] fetchAllEntities error", err);
          setError(err.message ?? "Unknown error");
        } finally {
          setLoading(false);
        }
      };

      // Real-time listener setup
      const setupRealtime = () => {
        if (realtimeChannel) return; // Already setup

        // Add debouncing to prevent rapid successive calls
        const debouncedRefetch = () => {
          if (refetchTimeout) {
            clearTimeout(refetchTimeout);
          }
          refetchTimeout = setTimeout(() => {
            get().refetch();
          }, 100); // 100ms debounce
        };

        realtimeChannel = supabase
          .channel("shifts_manager_channel")
          .on(
            "postgres_changes",
            { event: "*", schema: "staging", table: "shifts" },
            (payload) => {
              // Only refetch on actual changes, not on initial load
              if (
                payload.eventType !== "INSERT" ||
                Object.keys(get().shifts).length > 0
              ) {
                debouncedRefetch();
              }
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "staging", table: "employee_shifts" },
            (payload) => {
              debouncedRefetch();
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "staging", table: "employees" },
            () => debouncedRefetch()
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "staging", table: "shift_statuses" },
            () => debouncedRefetch()
          )
          .subscribe();
      };

      const teardownRealtime = () => {
        if (realtimeChannel) {
          supabase.removeChannel(realtimeChannel);
          realtimeChannel = null;
        }
        // Clear any pending debounced refetch
        if (refetchTimeout) {
          clearTimeout(refetchTimeout);
          refetchTimeout = null;
        }
      };

      // ---- store object ----
      return {
        // ---- initial state ----
        locations: {},
        workPeriods: {},
        shifts: {},
        employees: {},
        employeeRoles: {},
        shiftStatuses: {},
        ui: {
          selectedDate: new Date().toISOString().slice(0, 10), // YYYY-MM-DD
          selectedLocationId: null,
          loading: false,
          error: null,
        },
        analytics: null,

        // ---- actions ----
        init: async (initialLocationId, date) => {
          await fetchAllEntities(initialLocationId, date);
          setupRealtime();
          // Set location/date
          set((state) => ({
            ui: {
              ...state.ui,
              selectedLocationId: initialLocationId,
              selectedDate: date,
            },
          }));
        },

        cleanup: () => {
          teardownRealtime();
        },

        // CRUD: Employees
        createEmployee: async (payload) => {
          setLoading(true);
          try {
            // Ensure location_id is provided to satisfy NOT NULL constraint
            let finalPayload = { ...payload } as any;
            if (
              !("location_id" in finalPayload) ||
              finalPayload.location_id == null
            ) {
              const state = get();
              const fallbackLocationId =
                state.ui.selectedLocationId ??
                (Object.keys(state.locations).length > 0
                  ? Number(Object.keys(state.locations)[0])
                  : null);
              if (fallbackLocationId == null) {
                throw new Error(
                  "No location_id provided and no default location available"
                );
              }
              finalPayload.location_id = fallbackLocationId;
            }

            const { error } = await supabase
              .schema("staging")
              .from("employees")
              .insert(finalPayload)
              .select();
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },
        updateEmployee: async (employeeId, payload) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("employees")
              .update(payload)
              .eq("employee_id", employeeId);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },

        // CRUD: Shifts
        createShift: async (payload) => {
          console.log("Store createShift called with payload:", payload);
          setLoading(true);
          try {
            // Ensure location_id exists similarly
            let finalPayload = { ...payload } as any;
            console.log("Initial payload:", finalPayload);

            // Resolve role_id from role_name if necessary
            if (
              (!("role_id" in finalPayload) || finalPayload.role_id == null) &&
              finalPayload.role_name
            ) {
              console.log("Resolving role_id from role_name:", finalPayload.role_name);
              const { employeeRoles } = get();
              const match = Object.values(employeeRoles).find(
                (r) => r.role_name === finalPayload.role_name
              );
              if (!match) {
                throw new Error(`Role '${finalPayload.role_name}' not found`);
              }
              console.log("Found role:", match);
              finalPayload.role_id = match.role_id;
              delete finalPayload.role_name; // not a column
            }

            if (!("role_id" in finalPayload) || finalPayload.role_id == null) {
              throw new Error(
                "role_id (or valid role_name) is required to create a shift"
              );
            }

            if (
              !("location_id" in finalPayload) ||
              finalPayload.location_id == null
            ) {
              console.log("No location_id provided, attempting to use fallback");
              const state = get();
              const fallbackLocationId =
                state.ui.selectedLocationId ??
                (Object.keys(state.locations).length > 0
                  ? Number(Object.keys(state.locations)[0])
                  : null);
              if (fallbackLocationId == null) {
                throw new Error(
                  "No location_id provided and no default location available"
                );
              }
              console.log("Using fallback location_id:", fallbackLocationId);
              finalPayload.location_id = fallbackLocationId;
            }

            // Validate required fields match schema
            const requiredFields = ['work_period_id', 'location_id', 'start_time', 'end_time', 'role_id', 'is_published'];
            for (const field of requiredFields) {
              if (!(field in finalPayload) || finalPayload[field] == null) {
                throw new Error(`Required field '${field}' is missing or null`);
              }
            }

            console.log("Final payload before database insert:", finalPayload);
            console.log("Payload field types:", {
              work_period_id: typeof finalPayload.work_period_id,
              location_id: typeof finalPayload.location_id,
              role_id: typeof finalPayload.role_id,
              start_time: typeof finalPayload.start_time,
              end_time: typeof finalPayload.end_time,
              is_published: typeof finalPayload.is_published
            });

            const { data, error } = await supabase
              .schema("staging")
              .from("shifts")
              .insert(finalPayload)
              .select(); // Return the inserted data to see what was created

            if (error) {
              console.error("Database error during shift creation:", error);
              throw error;
            }
              
            console.log("Shift created successfully:", data);
            await get().refetch();
          } catch (err: any) {
            console.error("Error in createShift:", err);
            setError(err.message);
            throw err; // Re-throw so the calling function can handle it
          } finally {
            setLoading(false);
          }
        },
        updateShift: async (shiftId, payload) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("shifts")
              .update(payload)
              .eq("shift_id", shiftId);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },

        // Employee shift assignment
        assignEmployee: async (employeeShift) => {
          setLoading(true);
          try {
            // Ensure created_at and updated_at are provided to satisfy NOT NULL constraints
            const now = new Date().toISOString();
            const employeeShiftWithDefaults = {
              ...employeeShift,
              created_at: employeeShift.created_at || now,
              updated_at: employeeShift.updated_at || now
            };
            
            const { error } = await supabase
              .schema("staging")
              .from("employee_shifts")
              .upsert(employeeShiftWithDefaults);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },
        updateEmployeeShiftStatus: async (employeeShiftId, payload) => {
          setLoading(true);
          try {
            // Ensure updated_at is set when updating
            const payloadWithUpdatedAt = {
              ...payload,
              updated_at: payload.updated_at || new Date().toISOString()
            };
            
            const { error } = await supabase
              .schema("staging")
              .from("employee_shifts")
              .update(payloadWithUpdatedAt)
              .eq("employee_shift_id", employeeShiftId);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },

        // Remove employee from a shift (delete employee_shift)
        unassignEmployee: async (employeeShiftId) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("employee_shifts")
              .delete()
              .eq("employee_shift_id", employeeShiftId);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },

        // DELETE employees
        deleteEmployee: async (employeeId) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("employees")
              .delete()
              .eq("employee_id", employeeId);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },

        // DELETE shifts
        deleteShift: async (shiftId) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("shifts")
              .delete()
              .eq("shift_id", shiftId);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },

        // CRUD: Roles
        createRole: async (payload) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("employee_roles")
              .insert(payload);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },
        updateRole: async (roleId, payload) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("employee_roles")
              .update(payload)
              .eq("role_id", roleId);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },
        deleteRole: async (roleId) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("employee_roles")
              .delete()
              .eq("role_id", roleId);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },

        // CRUD: Work Periods
        createWorkPeriod: async (payload) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("work_periods")
              .insert(payload);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },
        updateWorkPeriod: async (workPeriodId, payload) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("work_periods")
              .update(payload)
              .eq("work_period_id", workPeriodId);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },
        deleteWorkPeriod: async (workPeriodId) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema("staging")
              .from("work_periods")
              .delete()
              .eq("work_period_id", workPeriodId);
            if (error) throw error;
            await get().refetch();
          } catch (err: any) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },

        // Reload current view
        refetch: async () => {
          const state = get();
          await fetchAllEntities(
            state.ui.selectedLocationId,
            state.ui.selectedDate
          );
        },

        setSelectedDate: async (date) => {
          set((state) => ({ ui: { ...state.ui, selectedDate: date } }));
          await get().refetch();
        },
        setSelectedLocation: async (locationId) => {
          set((state) => ({
            ui: { ...state.ui, selectedLocationId: locationId },
          }));
          await get().refetch();
        },
        clearError: () => setError(null),
      };
    },
    { name: "ShiftManagerStore" }
  )
);

export default useShiftManagerStore;
