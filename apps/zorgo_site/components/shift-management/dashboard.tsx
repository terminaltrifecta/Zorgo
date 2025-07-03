"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  ChevronLeft,
  ChevronRight,
  Bell,
  Calendar,
  Users,
  Plus,
  BarChart3,
  TrendingUp,
  DollarSign,
  X,
  UserPlus,
  Briefcase,
  Clock8,
  Trash2,
  Edit2,
  MapPin,
  User,
  AlertTriangle,
  Pencil,
} from "lucide-react";
import { ShiftTimeline } from "./shift-timeline";
import useShiftManagerStore from "@/stores/shift-manager-store";
import type { Employee } from "@/interface";

// Type assertion wrapper to fix React 19 compatibility
const IconWrapper = ({
  icon: Icon,
  ...props
}: {
  icon: any;
  [key: string]: any;
}) => {
  return <Icon {...props} />;
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

// Employee colors for consistency (Snapchat-style)
const employeeColors = [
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

export default function PremiumDashboard() {
  const {
    shifts,
    employees,
    locations,
    shiftStatuses,
    ui,
    // @ts-expect-error – analytics is derived in store but not on public type
    analytics,
    setSelectedDate,
    setSelectedLocation,
    createEmployee,
    createShift,
    assignEmployee,
    updateEmployeeShiftStatus,
    refetch,
    init,
    cleanup,
    workPeriods,
    employeeRoles,
    createRole,
    createWorkPeriod,
    deleteEmployee,
    updateShift,
    unassignEmployee,
    deleteShift,
  } = useShiftManagerStore();

  const today = new Date();
  const currentDay = today.getDate();
  const currentMonth = today.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const [selectedDateLocal, setSelectedDateLocal] = useState(currentDay);
  const [currentMonthState, setCurrentMonthState] = useState(currentMonth);
  const [calendarDate, setCalendarDate] = useState(today); // Track the calendar's current month/year
  const [selectedWorkPeriodId, setSelectedWorkPeriodId] = useState<number | null>(null);
  const [showAddShiftForm, setShowAddShiftForm] = useState(false);
  const [showAddEmployeeForm, setShowAddEmployeeForm] = useState(false);
  const [showManageRolesView, setShowManageRolesView] = useState(false);
  const [showManageWorkPeriodsView, setShowManageWorkPeriodsView] = useState(false);
  
  // Delete confirmation dialog state
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    employeeId: number | null;
    employeeName: string;
  }>({
    isOpen: false,
    employeeId: null,
    employeeName: "",
  });

  // Form state for creating new employee
  const [newEmployee, setNewEmployee] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    primaryRoleId: "",
    hourlyRate: "",
    employmentType: "",
    notes: "",
  });

  // Form state for creating / editing a shift (string fields for simplicity)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [newShift, setNewShift] = useState<any>({
    workPeriodId: "",
    date: "",
    roleId: "",
    startTime: "",
    endTime: "",
    assignedEmployeeId: "unassigned",
    notes: "",
  });

  // Form state for new role
  const [newRole, setNewRole] = useState({ roleName: "" });

  // Form state for new work period  
  const [newWorkPeriod, setNewWorkPeriod] = useState({
    startDate: "",
    endDate: "",
  });

  const [isEditMode, setIsEditMode] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState<number | null>(null);

  // Generate calendar days for the current calendar month
  const generateCalendarDays = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    
    // Get first day of month and its day of week
    const firstDay = new Date(year, month, 1);
    const firstDayOfWeek = firstDay.getDay(); // 0 = Sunday
    
    // Get last day of month
    const lastDay = new Date(year, month + 1, 0).getDate();
    
    // Generate calendar grid
    const days: (number | null)[][] = [];
    let currentWeek: (number | null)[] = [];
    
    // Add empty cells for days before the first day of month
    for (let i = 0; i < firstDayOfWeek; i++) {
      currentWeek.push(null);
    }
    
    // Add all days of the month
    for (let day = 1; day <= lastDay; day++) {
      currentWeek.push(day);
      
      // If we've filled a week (7 days), start a new week
      if (currentWeek.length === 7) {
        days.push(currentWeek);
        currentWeek = [];
      }
    }
    
    // Fill the last week with null values if needed
    while (currentWeek.length < 7 && currentWeek.length > 0) {
      currentWeek.push(null);
    }
    if (currentWeek.length > 0) {
      days.push(currentWeek);
    }
    
    return days;
  };

  const calendarDays = generateCalendarDays(calendarDate);

  // Initialize store on mount
  useEffect(() => {
    const initializeStore = async () => {
      const todayISO = new Date().toISOString().split("T")[0]!;
      
      // Always initialize with the user's selected location from context
      const selectedLocationId = ui.selectedLocationId || 
        (Object.keys(locations).length > 0 ? Number(Object.keys(locations)[0]) : null);

      await init(selectedLocationId, todayISO);
    };

    initializeStore();

    return () => {
      cleanup();
    };
  }, []); 

  // Handle date selection
  const handleDateSelect = (day: number) => {
    setSelectedDateLocal(day);
    const selectedDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), day);
    const dateISO = selectedDate.toISOString().split("T")[0];
    if (dateISO) {
      setSelectedDate(dateISO);

      // Auto-switch work period if date falls in another period
      const wpForDate = Object.values(workPeriods).find((wp)=> {
        const start = new Date(wp.start_date);
        const end = wp.end_date ? new Date(wp.end_date) : start;
        const d = new Date(dateISO + "T00:00:00Z");
        return d >= start && d <= end;
      });
      if (wpForDate && wpForDate.work_period_id !== selectedWorkPeriodId) {
        setSelectedWorkPeriodId(Number(wpForDate.work_period_id));
      }
    }
  };

  // Handle calendar month navigation
  const handlePreviousMonth = () => {
    const newDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1);
    setCalendarDate(newDate);
    const monthString = newDate.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    setCurrentMonthState(monthString);
  };

  const handleNextMonth = () => {
    const newDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1);
    setCalendarDate(newDate);
    const monthString = newDate.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    setCurrentMonthState(monthString);
  };

  // Handle work period selection
  const handleWorkPeriodChange = async (workPeriodId: number | null) => {
    console.log("Work period changed to:", workPeriodId);
    setSelectedWorkPeriodId(workPeriodId);
    
    // If a work period is selected, update the store's date to fetch shifts for that period
    if (workPeriodId) {
      const selectedWorkPeriod = workPeriods[workPeriodId];
      if (selectedWorkPeriod) {
        // Use the start date of the work period as the reference date
        // The store will now fetch a 2-week window around this date
        const startDate = new Date(selectedWorkPeriod.start_date);
        const referenceDateISO = startDate.toISOString().split("T")[0];
        
        console.log("Updating store date to work period start date:", referenceDateISO);
        console.log("Work period details:", {
          id: workPeriodId,
          start_date: selectedWorkPeriod.start_date,
          end_date: selectedWorkPeriod.end_date,
          referenceDateISO
        });
        
        // This will trigger a refetch with the new date range
        await setSelectedDate(referenceDateISO!);
      }
    } else {
      // If no work period selected, revert to today's date
      const today = new Date().toISOString().split("T")[0];
      console.log("Reverting to today's date:", today);
      await setSelectedDate(today!);
    }
  };

  // -------------------------
  // Location-aware filtering
  // -------------------------
  const getFilteredShifts = () => {
    return Object.fromEntries(
      Object.entries(shifts).filter(([_, shift]) => {
        const s = shift as any;
        const matchesLocation = ui.selectedLocationId ? s.location_id === ui.selectedLocationId : true;
        const matchesPeriod = selectedWorkPeriodId ? s.work_period_id === selectedWorkPeriodId : true;
        return matchesLocation && matchesPeriod;
      })
    );
  };

  const handleShowAddShiftForm = () => {
    setShowAddEmployeeForm(false);
    setShowManageRolesView(false);
    setShowManageWorkPeriodsView(false);
    
    // Set default date to today when opening the form
    const today = new Date().toISOString().split("T")[0];
    setNewShift((prev) => ({
      ...prev,
      workPeriodId: ui.selectedWorkPeriodId ? ui.selectedWorkPeriodId.toString() : prev.workPeriodId,
      date: prev.date || today!, // Ensure it's always a string
    }));
    
    setShowAddShiftForm(true);
  };

  const handleShowAddEmployeeForm = () => {
    setShowAddShiftForm(false);
    setShowManageRolesView(false);
    setShowManageWorkPeriodsView(false);
    setShowAddEmployeeForm(true);
  };

  const handleShowManageRoles = () => {
    setShowAddShiftForm(false);
    setShowAddEmployeeForm(false);
    setShowManageWorkPeriodsView(false);
    setShowManageRolesView(true);
  };

  const handleShowManageWorkPeriods = () => {
    setShowAddShiftForm(false);
    setShowAddEmployeeForm(false);
    setShowManageRolesView(false);
    setShowManageWorkPeriodsView(true);
  };

  const handleCreateEmployee = async () => {
    if (!newEmployee.firstName || !newEmployee.lastName) {
      return;
    }

    // Validate that we have a valid location_id since it's required
    if (!ui.selectedLocationId) {
      console.error("No location selected. Cannot create employee.");
      return;
    }

    try {
      await createEmployee({
        firstName: newEmployee.firstName,
        lastName: newEmployee.lastName,
        phone: newEmployee.phone,
        payRate: newEmployee.hourlyRate ? parseInt(newEmployee.hourlyRate) : undefined,
        locationId: ui.selectedLocationId,
        primaryRoleId: newEmployee.primaryRoleId,
        notes: newEmployee.notes,
      });

      setNewEmployee({
        firstName: "",
        lastName: "",
        phone: "",
        primaryRoleId: "",
        hourlyRate: "",
        employmentType: "",
        notes: "",
      });
      setShowAddEmployeeForm(false);
    } catch (error) {
      console.error("Failed to create employee:", error);
    }
  };

  const handleCreateShift = async () => {
    console.log("Starting shift creation...");
    console.log("Form data:", {
      workPeriodId: newShift.workPeriodId,
      date: newShift.date,
      startTime: newShift.startTime,
      endTime: newShift.endTime,
      roleId: newShift.roleId,
      selectedLocationId: ui.selectedLocationId
    });

    // Validate required fields
    if (!newShift.workPeriodId || !newShift.date || !newShift.startTime || !newShift.endTime || !newShift.roleId) {
      const error = "All fields are required (work period, date, start time, end time, role)";
      console.error(error);
      return;
    }

    // Validate that we have a valid location_id
    if (!ui.selectedLocationId) {
      console.error("No location selected. Cannot create shift.");
      return;
    }

    // Validate that the work period exists
    const workPeriodExists = workPeriods[parseInt(newShift.workPeriodId)];
    if (!workPeriodExists) {
      console.error(`Work period with ID ${newShift.workPeriodId} does not exist`);
      return;
    }

    // Validate that the role exists
    const roleExists = employeeRoles[parseInt(newShift.roleId)];
    if (!roleExists) {
      console.error(`Role with ID ${newShift.roleId} does not exist`);
      return;
    }

    // Validate that the location exists
    const locationExists = locations[ui.selectedLocationId];
    if (!locationExists) {
      console.error(`Location with ID ${ui.selectedLocationId} does not exist`);
      return;
    }

    try {
      const dateISO = newShift.date; // Use the date from the form
      
      // Create DateTime strings in UTC to avoid timezone conversion issues
      // Ensure we're working with the exact times entered by the user
      const startDateTime = `${dateISO}T${newShift.startTime}:00.000Z`;
      const endDateTime = `${dateISO}T${newShift.endTime}:00.000Z`;

      console.log("Creating timestamps:", {
        startDateTime,
        endDateTime
      });

      // Make sure data types align with schema
      const shiftData = {
        work_period_id: parseInt(newShift.workPeriodId), // bigint - JS numbers handle this fine
        location_id: ui.selectedLocationId, // bigint - already a number
        role_id: parseInt(newShift.roleId), // smallint - needs to be parsed
        start_time: startDateTime, // timestamp with time zone
        end_time: endDateTime, // timestamp with time zone
        is_published: true, // boolean - always published when created
      };

      console.log("Final shift data payload:", shiftData);
      console.log("Payload data types:", {
        work_period_id: typeof shiftData.work_period_id,
        location_id: typeof shiftData.location_id,
        role_id: typeof shiftData.role_id,
        start_time: typeof shiftData.start_time,
        end_time: typeof shiftData.end_time,
        is_published: typeof shiftData.is_published
      });

      const created = await createShift(shiftData as any);

      if (newShift.assignedEmployeeId && newShift.assignedEmployeeId !== "unassigned") {
        await assignEmployee({
          employeeId: parseInt(newShift.assignedEmployeeId),
          shiftId: created.shift_id,
          statusId: 1,
          isActive: true,
        });
      }

      // Close drawer & reset
      resetShiftForm();
      setShowAddShiftForm(false);
      console.log("Shift creation process completed!");
      
    } catch (error: any) {
      console.error("Failed to create shift:", error);
      console.error("Error details:", {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint
      });
      
      // Show user-friendly error message based on error type
      if (error.message?.includes('foreign key constraint')) {
        if (error.message.includes('work_period_id')) {
          console.error("Work period reference error - the selected work period may not exist");
        } else if (error.message.includes('location_id')) {
          console.error("Location reference error - the selected location may not exist");
        } else if (error.message.includes('role_id')) {
          console.error("Role reference error - the selected role may not exist");
        } else {
          console.error("Database reference error - one of the selected items may not exist");
        }
      } else if (error.message?.includes('not-null constraint')) {
        console.error("Missing required field - all shift fields must be provided");
      } else {
        console.error("Unknown error occurred during shift creation");
      }
    }
  };

  const handleCreateRole = async () => {
    if (!newRole.roleName) return;
    try {
      // Get franchise_id from the current location
      const currentLocation = ui.selectedLocationId ? locations[ui.selectedLocationId] : null;
      const franchiseId = currentLocation?.franchise_id || 1; // fallback to 1 if not found
      
      await createRole({ 
        role_name: newRole.roleName,
        franchise_id: franchiseId
      });
      setNewRole({ roleName: "" });
    } catch (e) {
      console.error("Failed to create role", e);
    }
  };

  const handleCreateWorkPeriod = async () => {
    if (!newWorkPeriod.startDate || !newWorkPeriod.endDate) {
      const error = "Both start date and end date are required";
      console.error(error);
      return;
    }
    
    // Validate that we have a valid location_id
    if (!ui.selectedLocationId) {
      const error = "No location selected. Cannot create work period.";
      console.error(error);
      return;
    }
    
    // Validate that end date is after start date
    if (new Date(newWorkPeriod.endDate) < new Date(newWorkPeriod.startDate)) {
      const error = "End date must be after start date";
      console.error(error);
      return;
    }
    
    try {
      const payload = {
        startDate: newWorkPeriod.startDate, 
        endDate: newWorkPeriod.endDate,
        locationId: ui.selectedLocationId
      };
      console.log("Creating work period with payload:", payload);
      
      // Convert date strings to proper timestamp with time zone format
      // Add time component to make it a full timestamp
      const startDateTime = `${newWorkPeriod.startDate}T00:00:00.000Z`;
      const endDateTime = `${newWorkPeriod.endDate}T23:59:59.999Z`;
      
      const dbPayload = {
        start_date: startDateTime,
        end_date: endDateTime,
        location_id: ui.selectedLocationId,
      };
      
      console.log("Database payload:", dbPayload);
      
      await createWorkPeriod(dbPayload as any);
      
      const success = "Work period created successfully!";
      console.log(success);
      
      // Reset form and close view on success
      setNewWorkPeriod({ startDate: "", endDate: "" });
      setShowManageWorkPeriodsView(false);
    } catch (e: any) {
      const error = `Failed to create work period: ${e.message || e.toString()}`;
      console.error("Work period creation error:", e);
    }
  };

  // Generate intelligent work period name
  const getWorkPeriodName = (startDate: string, endDate?: string) => {
    const start = new Date(startDate);
    const end = endDate ? new Date(endDate) : start;
    const startStr = start.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
    const endStr = end.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
    return `${startStr} - ${endStr}`;
  };

  const hideActionButtons = showAddEmployeeForm || showManageRolesView || showManageWorkPeriodsView;

  // Get analytics data with fallbacks
  const activeShiftsCount = analytics?.activeShiftCount || Object.keys(shifts).length;
  const laborCost = analytics?.laborCost?.totalCost || 0;

  // Get employees array for display with assigned colors
  const employeesArray = Object.values(employees as Record<number, Employee>)
    .filter((emp) => !ui.selectedLocationId || emp.location_id === ui.selectedLocationId)
    .map((employee: Employee, index) => ({
      id: employee.employee_id,
      name: `${employee.first_name} ${employee.last_name}`,
      role: "Staff", // Since role_id doesn't exist in staging schema, use default
      availability: "Available",
      image: "/placeholder.svg",
      status: "online" as const,
      payRate: employee.pay_rate ?? null,
      colorClass: employeeColors[index % employeeColors.length],
    }));

  // Get current work period name
  const getCurrentWorkPeriodName = () => {
    const currentWorkPeriod = Object.values(workPeriods).find(wp => {
      const start = new Date(wp.start_date);
      const end = wp.end_date ? new Date(wp.end_date) : start;
      const now = new Date();
      return now >= start && now <= end;
    });
    
    if (currentWorkPeriod) {
      return getWorkPeriodName(currentWorkPeriod.start_date, currentWorkPeriod.end_date);
    }
    
    return "Current Period";
  };

  // Handle confirmed employee deletion
  const handleConfirmDelete = async () => {
    if (!deleteConfirmation.employeeId) {
      const error = "No employee ID provided for deletion";
      console.error(error);
      return;
    }
    
    const employeeName = deleteConfirmation.employeeName;
    const employeeId = deleteConfirmation.employeeId;
    
    console.log(`Attempting to delete employee: ${employeeName} (ID: ${employeeId})`);
    console.log("Current employees in store:", Object.keys(employees).length);
    console.log("Selected location ID:", ui.selectedLocationId);
    
    try {
      console.log("Calling deleteEmployee function...");
      await deleteEmployee(employeeId);
      
      const success = `Successfully deleted employee: ${employeeName}`;
      console.log(success);
      
      // Close dialog on success
      setDeleteConfirmation({
        isOpen: false,
        employeeId: null,
        employeeName: "",
      });
      
      console.log("Employee deletion completed successfully");
      
    } catch (error: any) {
      const errorMsg = `Failed to delete employee: ${error.message || error.toString()}`;
      console.error("Employee deletion error:", error);
      console.error("Error stack:", error.stack);
    }
  };

  const handleCancelDelete = () => {
    setDeleteConfirmation({
      isOpen: false,
      employeeId: null,
      employeeName: "",
    });
  };

  /* ------------------------------------------------------------------
   * Responsive calendar visibility (tablet < lg)
   * ----------------------------------------------------------------- */
  const [showCalendar, setShowCalendar] = useState(false);

  // Automatically show calendar on desktop (≥1024px)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const handler = () => setShowCalendar(window.innerWidth >= 1024);
      handler();
      window.addEventListener('resize', handler);
      return () => window.removeEventListener('resize', handler);
    }
  }, []);

  const handleEditShift = (shift: any) => {
    // Prefill form
    const start = new Date(shift.start_time);
    const end = new Date(shift.end_time);
    const toTime = (d: Date) => `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2,'0').padEnd(2,'0')}`;

    setNewShift({
      workPeriodId: shift.work_period_id?.toString() || "",
      date: shift.start_time.substring(0,10),
      roleId: shift.role_id?.toString() || "",
      startTime: toTime(start),
      endTime: toTime(end),
      assignedEmployeeId: shift.assignments?.[0]?.employee_id?.toString() || "unassigned",
      notes: shift.notes ?? "",
    });
    setEditingShiftId(shift.shift_id);
    setIsEditMode(true);
    setShowAddShiftForm(true);
  };

  const resetShiftForm = () => {
    setNewShift({
      workPeriodId: "",
      date: "",
      roleId: "",
      startTime: "",
      endTime: "",
      assignedEmployeeId: "unassigned",
      notes: "",
    });
    setIsEditMode(false);
    setEditingShiftId(null);
  };

  /* ------------------------------------------------------------------
   * Save Changes handler (edit mode)
   * ------------------------------------------------------------------ */
  const handleSaveEditShift = async () => {
    if (!editingShiftId) return;
    const payload: any = {
      work_period_id: newShift.workPeriodId ? parseInt(newShift.workPeriodId) : undefined,
      role_id: newShift.roleId ? parseInt(newShift.roleId) : undefined,
      start_time: `${newShift.date}T${newShift.startTime}:00.000Z`,
      end_time: `${newShift.date}T${newShift.endTime}:00.000Z`,
      notes: newShift.notes,
    };

    const existing = shifts[editingShiftId] as any;
    const currentEmpShift = existing.assignments?.[0];
    const currentEmpId = currentEmpShift?.employee_id;
    const desiredEmpId = newShift.assignedEmployeeId === "unassigned" ? null : parseInt(newShift.assignedEmployeeId);

    try {
      await updateShift(editingShiftId, payload);

      // Handle (re)assignment logic
      if (currentEmpId !== desiredEmpId) {
        if (currentEmpId && currentEmpShift) {
          await unassignEmployee(currentEmpShift.employee_shift_id);
        }
        if (desiredEmpId) {
          await assignEmployee({
            employeeId: desiredEmpId,
            shiftId: editingShiftId,
            statusId: 1,
            isActive: true,
          });
        }
      }

      // Close & reset
      resetShiftForm();
      setShowAddShiftForm(false);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        {/* Stats Cards */}
        <motion.div
          variants={itemVariants}
          className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6"
        >
          <Card className="bg-zirple-300 text-white border-0 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-purple-100 text-sm">Active Shifts</p>
                  <p className="text-3xl font-semibold">{activeShiftsCount}</p>
                  <p className="text-purple-200 text-xs flex items-center gap-1 mt-1">
                    <IconWrapper icon={TrendingUp} className="w-3 h-3" />
                    {ui.loading ? "Loading..." : "Live data"}
                  </p>
                </div>
                <IconWrapper
                  icon={Calendar}
                  className="w-8 h-8 text-purple-200"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">Labor Cost</p>
                  <p className="text-3xl font-semibold text-gray-900">
                    ${laborCost.toFixed(0)}
                  </p>
                  <div className="text-gray-500 text-xs flex items-center gap-1 mt-1">
                    <IconWrapper icon={DollarSign} className="w-3 h-3" />
                    Within budget
                  </div>
                </div>
                <IconWrapper
                  icon={BarChart3}
                  className="w-8 h-8 text-gray-400"
                />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Action Buttons */}
        {!hideActionButtons && (
          <motion.div
            variants={itemVariants}
            className="flex justify-between items-center mb-6"
          >
            <div className="flex gap-3">
              <Button
                onClick={handleShowManageRoles}
                variant="outline"
                className="gap-2 border-zirple-300 text-zirple-300 hover:bg-zirple-300 hover:text-white"
              >
                <IconWrapper icon={Briefcase} className="w-4 h-4" /> Manage Roles
              </Button>
              <Button
                onClick={handleShowManageWorkPeriods}
                variant="outline"
                className="gap-2 border-zirple-300 text-zirple-300 hover:bg-zirple-300 hover:text-white"
              >
                <IconWrapper icon={Clock8} className="w-4 h-4" /> Manage Periods
              </Button>
            </div>
            <div className="flex gap-3">
              <Button
                onClick={handleShowAddEmployeeForm}
                className="bg-green-600 hover:bg-green-700 text-white shadow-sm gap-2"
                disabled={ui.loading}
              >
                <IconWrapper icon={UserPlus} className="w-4 h-4" />
                Add Employee
              </Button>
              <Button
                onClick={handleShowAddShiftForm}
                className="bg-zirple-300 hover:bg-zirple-200 text-white shadow-sm gap-2"
                disabled={ui.loading}
              >
                <IconWrapper icon={Plus} className="w-4 h-4" />
                Create Shift
              </Button>
            </div>
          </motion.div>
        )}

        {/* Side-by-side Calendar ⇄ Schedule (tablet toggle) */}
        <motion.div
          variants={itemVariants}
          className="flex flex-col lg:flex-row gap-6 items-stretch"
        >
          {/* Calendar Panel – 30% on large screens, toggle on tablet */}
          {showCalendar && (
            <div className="lg:w-1/4 order-2 lg:order-1 flex flex-col h-full">
              <Card className="bg-white border border-gray-200 shadow-sm min-h-[360px] flex flex-col h-full">
                <CardHeader className="pb-4">
                  <CardTitle className="text-xl text-gray-900 flex items-center gap-2">
                    Shift Calendar
                    {(() => {
                      const label = selectedWorkPeriodId && workPeriods[selectedWorkPeriodId]
                        ? getWorkPeriodName(workPeriods[selectedWorkPeriodId].start_date, workPeriods[selectedWorkPeriodId].end_date)
                        : getCurrentWorkPeriodName();
                      return label ? (
                        <Badge variant="secondary" className="text-xs whitespace-nowrap">
                          {label}
                        </Badge>
                      ) : null;
                    })()}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 flex-1 flex flex-col">
                  <div className="flex items-center justify-between mb-6">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="hover:bg-gray-100"
                      onClick={handlePreviousMonth}
                    >
                      <IconWrapper icon={ChevronLeft} className="w-4 h-4" />
                    </Button>
                    <h3 className="font-semibold text-gray-900 text-lg">
                      {currentMonthState}
                    </h3>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="hover:bg-gray-100"
                      onClick={handleNextMonth}
                    >
                      <IconWrapper icon={ChevronRight} className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="max-w-md mx-auto">
                    <div className="grid grid-cols-7 gap-1 mb-4">
                      {[
                        "Sunday",
                        "Monday",
                        "Tuesday",
                        "Wednesday",
                        "Thursday",
                        "Friday",
                        "Saturday",
                      ].map((day, index) => (
                        <div
                          key={`day-header-${index}`}
                          className="text-center text-sm font-semibold text-gray-700 py-2"
                        >
                          {day.substring(0, 3)}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1 mb-6">
                      {calendarDays.flat().map((day, index) => (
                        <div
                          key={index}
                          className="aspect-square flex items-center justify-center"
                        >
                          {day && (
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.95 }}
                              className={`w-10 h-10 rounded-full text-sm font-medium transition-all relative ${
                                day === selectedDateLocal && 
                                calendarDate.getMonth() === today.getMonth() && 
                                calendarDate.getFullYear() === today.getFullYear()
                                  ? "bg-violet-600 text-white shadow-md"
                                  : day === currentDay && 
                                    calendarDate.getMonth() === today.getMonth() && 
                                    calendarDate.getFullYear() === today.getFullYear()
                                    ? "bg-gray-100 text-gray-900 ring-2 ring-gray-300"
                                    : "text-gray-700 hover:bg-gray-100"
                              }`}
                              onClick={() => handleDateSelect(day)}
                            >
                              {day}
                            </motion.button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-4 max-w-md mx-auto">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600 font-medium">Date</span>
                        <span className="font-semibold text-gray-900">
                          {calendarDate.toLocaleDateString("en-US", { 
                            month: "long", 
                            day: "numeric", 
                            year: "numeric" 
                          })}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 font-medium">Shifts</span>
                        <span className="font-semibold text-gray-900">
                          {activeShiftsCount} scheduled
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 font-medium">Cost</span>
                        <span className="font-semibold text-gray-900">
                          ${laborCost.toFixed(0)}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Toggle button visible on tablet */}
          {!showCalendar && (
            <div className="lg:hidden flex justify-center mb-4 order-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCalendar(true)}
                className="gap-2 border-zirple-300 text-zirple-300"
              >
                <IconWrapper icon={Calendar} className="w-4 h-4" />
                Show Calendar
              </Button>
            </div>
          )}

          {/* Timeline Panel – 70% on large screens */}
          <div className="lg:flex-1 order-1 lg:order-2 flex flex-col h-full">
            <ShiftTimeline 
              filteredShifts={getFilteredShifts()}
              selectedWorkPeriodId={selectedWorkPeriodId}
              workPeriods={workPeriods}
              onWorkPeriodChange={handleWorkPeriodChange}
              getWorkPeriodName={getWorkPeriodName}
              onBackgroundDoubleClick={handleShowAddShiftForm}
              onShiftClick={(shift) => handleEditShift(shift)}
              focusDateISO={ui.selectedDate}
              onCreateShift={({dateISO,startHour,endHour})=>{
                 setNewShift({
                   // Pre-select current work-period (auto-created by store)
                   workPeriodId: selectedWorkPeriodId ? selectedWorkPeriodId.toString() : "",
                   date: dateISO,
                   startTime: `${String(Math.floor(startHour)).padStart(2,'0')}:${startHour%1===0?"00":"30"}`,
                   endTime: `${String(Math.floor(endHour)).padStart(2,'0')}:${endHour%1===0?"00":"30"}`,
                   // Choose first available role so form is ready-to-save
                   roleId: (()=>{ const key = Object.keys(employeeRoles)[0]; return key ? key.toString() : ""; })(),
                   assignedEmployeeId: "unassigned",
                   notes: ""
                 });
                 setShowAddShiftForm(true);
              }}
            />
          </div>
        </motion.div>

        {/* Enhanced Employee Management */}
        <motion.div variants={itemVariants}>
          <Card className="bg-white border border-gray-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-xl text-gray-900 flex items-center gap-2">
                <IconWrapper icon={Users} className="w-5 h-5" />
                Team Management
              </CardTitle>
              <p className="text-gray-500">Manage your team members and their assignments</p>
            </CardHeader>
            <CardContent>
              {ui.loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-gray-500">Loading employees...</div>
                </div>
              ) : employeesArray.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <IconWrapper icon={Users} className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <div className="text-gray-500 mb-2">No employees found</div>
                    <div className="text-sm text-gray-400">Add your first team member to get started!</div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {employeesArray.map((employee, index) => (
                    <motion.div
                      key={employee.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="flex items-center justify-between p-4 rounded-lg bg-gray-50 hover:bg-gray-100 transition-all duration-200"
                    >
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <div className={`w-10 h-10 ${employee.colorClass} rounded-full flex items-center justify-center text-white font-semibold`}>
                            {employee.name.split(" ").map(n => n[0]).join("")}
                          </div>
                          <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">{employee.name}</p>
                          <p className="text-sm text-gray-600">
                            {employee.role}{employee.payRate ? ` • $${employee.payRate}/hr` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setDeleteConfirmation({
                              isOpen: true,
                              employeeId: employee.id,
                              employeeName: employee.name,
                            });
                          }}
                          className="text-red-500 hover:bg-red-100"
                        >
                          <IconWrapper icon={Trash2} className="w-4 h-4" />
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}

              {ui.error && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-700 text-sm">{ui.error}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>

      {/* Management Views and Forms */}
      <AnimatePresence>
        {/* Add Shift Form */}
        {showAddShiftForm && (
          <motion.div
            initial={{ opacity: 0, x: 300 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 300 }}
            className="fixed top-0 right-0 w-96 h-full z-40 bg-white border-l border-gray-200 shadow-2xl overflow-y-auto"
          >
            <div className="p-6">
              <Card className="bg-transparent border-0 shadow-none">
                <CardHeader className="text-center pb-4 px-0">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 bg-zirple-300 rounded-lg mx-auto flex items-center justify-center">
                      <IconWrapper icon={Plus} className="w-6 h-6 text-white" />
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => { setShowAddShiftForm(false); resetShiftForm(); }}
                      className="hover:bg-gray-100"
                    >
                      <IconWrapper icon={X} className="w-4 h-4" />
                    </Button>
                  </div>
                  <CardTitle className="text-xl text-gray-900">
                    {isEditMode ? "Edit Shift" : "Create New Shift"}
                  </CardTitle>
                  <p className="text-sm text-gray-500">
                    {isEditMode ? "Update shift details" : "Schedule your team efficiently"}
                  </p>
                </CardHeader>
                <CardContent className="space-y-6 px-0">
                  {/* Location validation warning */}
                  {!ui.selectedLocationId && (
                    <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <div className="flex items-center gap-2">
                        <IconWrapper icon={MapPin} className="w-4 h-4 text-yellow-600" />
                        <p className="text-yellow-800 text-sm font-medium">No Location Selected</p>
                      </div>
                      <p className="text-yellow-700 text-xs mt-1">
                        Please select a location before creating shifts. Contact your administrator if no locations are available.
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Work Period
                    </label>
                    <Select
                      value={newShift.workPeriodId}
                      onValueChange={(value) =>
                        setNewShift((prev) => ({
                          ...prev,
                          workPeriodId: value,
                        }))
                      }
                    >
                      <SelectTrigger className="border-gray-200 bg-white focus:ring-zirple-300 focus:border-zirple-300">
                        <SelectValue placeholder="Select work period" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(workPeriods).map((period) => (
                          <SelectItem
                            key={period.work_period_id}
                            value={period.work_period_id.toString()}
                          >
                            {getWorkPeriodName(period.start_date, period.end_date)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Shift Date
                    </label>
                    <Input
                      type="date"
                      value={newShift.date}
                      onChange={(e) =>
                        setNewShift((prev) => ({
                          ...prev,
                          date: e.target.value,
                        }))
                      }
                      className="border-gray-200 bg-white focus:ring-zirple-300 focus:border-zirple-300"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Role
                    </label>
                    <Select
                      value={newShift.roleId}
                      onValueChange={(value) =>
                        setNewShift((prev) => ({ ...prev, roleId: value }))
                      }
                    >
                      <SelectTrigger className="border-gray-200 bg-white focus:ring-zirple-300 focus:border-zirple-300">
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(employeeRoles).map((role) => (
                          <SelectItem key={role.role_id} value={role.role_id.toString()}>
                            {role.role_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-semibold text-gray-700 mb-3 block">
                        Start Time
                      </label>
                      <Input
                        type="time"
                        value={newShift.startTime}
                        onChange={(e) =>
                          setNewShift((prev) => ({
                            ...prev,
                            startTime: e.target.value,
                          }))
                        }
                        className="border-gray-200 bg-white focus:ring-zirple-300 focus:border-zirple-300"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-semibold text-gray-700 mb-3 block">
                        End Time
                      </label>
                      <Input
                        type="time"
                        value={newShift.endTime}
                        onChange={(e) =>
                          setNewShift((prev) => ({
                            ...prev,
                            endTime: e.target.value,
                          }))
                        }
                        className="border-gray-200 bg-white focus:ring-zirple-300 focus:border-zirple-300"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Assign Employee (Optional)
                    </label>
                    <Select
                      value={newShift.assignedEmployeeId}
                      onValueChange={(value) =>
                        setNewShift((prev) => ({ ...prev, assignedEmployeeId: value }))
                      }
                    >
                      <SelectTrigger className="border-gray-200 bg-white focus:ring-zirple-300 focus:border-zirple-300">
                        <SelectValue placeholder="Leave unassigned" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">Leave unassigned</SelectItem>
                        {employeesArray.map((employee) => (
                          <SelectItem key={employee.id} value={employee.id.toString()}>
                            {employee.name} - {employee.role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Notes
                    </label>
                    <Textarea
                      placeholder="Add any special instructions..."
                      value={newShift.notes}
                      onChange={(e) =>
                        setNewShift((prev) => ({
                          ...prev,
                          notes: e.target.value,
                        }))
                      }
                      className="border-gray-200 bg-white min-h-[100px] resize-none focus:ring-zirple-300 focus:border-zirple-300"
                    />
                  </div>

                  <div className="flex gap-3 pt-4">
                    <Button
                      variant="outline"
                      className="flex-1 border-gray-200 hover:bg-gray-50"
                      onClick={() => setShowAddShiftForm(false)}
                    >
                      Cancel
                    </Button>
                    {isEditMode ? (
                      <div className="flex gap-2 flex-1">
                        <Button
                          variant="destructive"
                          className="flex-1"
                          onClick={async () => {
                            if (!editingShiftId) return;
                            if (confirm("Delete this shift?")) {
                              await deleteShift(editingShiftId);
                              resetShiftForm();
                              setShowAddShiftForm(false);
                            }
                          }}
                        >
                          Delete Shift
                        </Button>
                        <Button
                          className="flex-1 bg-zirple-300 hover:bg-zirple-200 text-white shadow-sm"
                          onClick={handleSaveEditShift}
                          disabled={ui.loading}
                        >
                          {ui.loading ? "Saving..." : "Save Changes"}
                        </Button>
                      </div>
                    ) : (
                      <Button
                        className="flex-1 bg-zirple-300 hover:bg-zirple-200 text-white shadow-sm"
                        onClick={handleCreateShift}
                        disabled={ui.loading || !ui.selectedLocationId}
                      >
                        {ui.loading ? "Creating..." : "Create Shift"}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </motion.div>
        )}

        {/* Add Employee Form */}
        {showAddEmployeeForm && (
          <motion.div
            initial={{ opacity: 0, x: 300 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 300 }}
            className="fixed top-0 right-0 w-96 h-full z-40 bg-white border-l border-gray-200 shadow-2xl overflow-y-auto"
          >
            <div className="p-6">
              <Card className="bg-transparent border-0 shadow-none">
                <CardHeader className="text-center pb-4 px-0">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 bg-green-600 rounded-lg mx-auto flex items-center justify-center">
                      <IconWrapper
                        icon={UserPlus}
                        className="w-6 h-6 text-white"
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowAddEmployeeForm(false)}
                      className="hover:bg-gray-100"
                    >
                      <IconWrapper icon={X} className="w-4 h-4" />
                    </Button>
                  </div>
                  <CardTitle className="text-xl text-gray-900">
                    Add New Employee
                  </CardTitle>
                  <p className="text-sm text-gray-500">Add a new team member</p>
                </CardHeader>
                <CardContent className="space-y-6 px-0">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-semibold text-gray-700 mb-3 block">
                        First Name *
                      </label>
                      <Input
                        placeholder="John"
                        value={newEmployee.firstName}
                        onChange={(e) =>
                          setNewEmployee((prev) => ({
                            ...prev,
                            firstName: e.target.value,
                          }))
                        }
                        className="border-gray-200 bg-white focus:ring-green-500 focus:border-green-500"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-gray-700 mb-3 block">
                        Last Name *
                      </label>
                      <Input
                        placeholder="Doe"
                        value={newEmployee.lastName}
                        onChange={(e) =>
                          setNewEmployee((prev) => ({
                            ...prev,
                            lastName: e.target.value,
                          }))
                        }
                        className="border-gray-200 bg-white focus:ring-green-500 focus:border-green-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Phone
                    </label>
                    <Input
                      type="tel"
                      placeholder="(555) 123-4567"
                      value={newEmployee.phone}
                      onChange={(e) =>
                        setNewEmployee((prev) => ({
                          ...prev,
                          phone: e.target.value,
                        }))
                      }
                      className="border-gray-200 bg-white focus:ring-green-500 focus:border-green-500"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Primary Role
                    </label>
                    <Select
                      value={newEmployee.primaryRoleId}
                      onValueChange={(value) =>
                        setNewEmployee((prev) => ({
                          ...prev,
                          primaryRoleId: value,
                        }))
                      }
                    >
                      <SelectTrigger className="border-gray-200 bg-white focus:ring-green-500 focus:border-green-500">
                        <SelectValue placeholder="Select primary role" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(employeeRoles).map((role) => (
                          <SelectItem key={role.role_id} value={role.role_id.toString()}>
                            {role.role_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Hourly Rate ($)
                    </label>
                    <Input
                      type="number"
                      placeholder="15.00"
                      step="0.25"
                      min="0"
                      value={newEmployee.hourlyRate}
                      onChange={(e) =>
                        setNewEmployee((prev) => ({
                          ...prev,
                          hourlyRate: e.target.value,
                        }))
                      }
                      className="border-gray-200 bg-white focus:ring-green-500 focus:border-green-500"
                    />
                  </div>

                  <div className="flex gap-3 pt-4">
                    <Button
                      variant="outline"
                      className="flex-1 border-gray-200 hover:bg-gray-50"
                      onClick={() => setShowAddEmployeeForm(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      className="flex-1 bg-green-600 hover:bg-green-700 text-white shadow-sm"
                      onClick={handleCreateEmployee}
                      disabled={ui.loading}
                    >
                      {ui.loading ? "Creating..." : "Add Employee"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </motion.div>
        )}

        {/* Manage Roles View */}
        {showManageRolesView && (
          <motion.div
            initial={{ opacity: 0, x: 300 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 300 }}
            className="fixed top-0 right-0 w-96 h-full z-40 bg-white border-l border-gray-200 shadow-2xl overflow-y-auto"
          >
            <div className="p-6">
              <Card className="bg-transparent border-0 shadow-none">
                <CardHeader className="pb-4 px-0">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-zirple-300 rounded-lg flex items-center justify-center">
                        <IconWrapper
                          icon={Briefcase}
                          className="w-6 h-6 text-white"
                        />
                      </div>
                      <div>
                        <CardTitle className="text-xl text-gray-900">
                          Manage Roles
                        </CardTitle>
                        <p className="text-sm text-gray-500">Create and manage employee roles</p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowManageRolesView(false)}
                      className="hover:bg-gray-100"
                    >
                      <IconWrapper icon={X} className="w-4 h-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6 px-0">
                  {/* Add new role */}
                  <div className="p-4 bg-gray-50 rounded-lg">
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Create New Role
                    </label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="e.g. Server, Chef, Manager"
                        value={newRole.roleName}
                        onChange={(e) => setNewRole({ roleName: e.target.value })}
                        className="border-gray-200 bg-white focus:ring-zirple-300 focus:border-zirple-300"
                      />
                      <Button
                        onClick={handleCreateRole}
                        disabled={!newRole.roleName || ui.loading}
                        className="bg-zirple-300 hover:bg-zirple-200 text-white"
                      >
                        Add
                      </Button>
                    </div>
                  </div>

                  {/* Existing roles */}
                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Existing Roles
                    </label>
                    <div className="space-y-2">
                      {Object.values(employeeRoles).map((role) => (
                        <div
                          key={role.role_id}
                          className="flex items-center justify-between p-3 bg-white border border-gray-200 rounded-lg"
                        >
                          <span className="font-medium text-gray-900">{role.role_name}</span>
                          <Badge variant="secondary" className="text-xs">
                            {/* Since role_id doesn't exist in Employee schema, show 0 employees */}
                            0 employees
                          </Badge>
                        </div>
                      ))}
                      {Object.keys(employeeRoles).length === 0 && (
                        <div className="text-center py-4 text-gray-500">
                          No roles created yet
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </motion.div>
        )}

        {/* Manage Work Periods View */}
        {showManageWorkPeriodsView && (
          <motion.div
            initial={{ opacity: 0, x: 300 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 300 }}
            className="fixed top-0 right-0 w-96 h-full z-40 bg-white border-l border-gray-200 shadow-2xl overflow-y-auto"
          >
            <div className="p-6">
              <Card className="bg-transparent border-0 shadow-none">
                <CardHeader className="pb-4 px-0">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-zirple-300 rounded-lg flex items-center justify-center">
                        <IconWrapper
                          icon={Clock8}
                          className="w-6 h-6 text-white"
                        />
                      </div>
                      <div>
                        <CardTitle className="text-xl text-gray-900">
                          Manage Work Periods
                        </CardTitle>
                        <p className="text-sm text-gray-500">Create and manage scheduling periods</p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowManageWorkPeriodsView(false)}
                      className="hover:bg-gray-100"
                    >
                      <IconWrapper icon={X} className="w-4 h-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6 px-0">
                  {/* Add new work period */}
                  <div className="p-4 bg-gray-50 rounded-lg space-y-4">
                    <label className="text-sm font-semibold text-gray-700 block">
                      Create New Work Period
                    </label>
                    
                    <div>
                      <Input
                        placeholder="Period name (optional - will auto-generate)"
                        disabled
                        className="border-gray-200 bg-gray-100 focus:ring-zirple-300 focus:border-zirple-300"
                      />
                      <p className="text-xs text-gray-500 mt-1">Names are auto-generated from dates</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        type="date"
                        value={newWorkPeriod.startDate}
                        onChange={(e) =>
                          setNewWorkPeriod((prev) => ({
                            ...prev,
                            startDate: e.target.value,
                          }))
                        }
                        className="border-gray-200 bg-white focus:ring-zirple-300 focus:border-zirple-300"
                      />
                      <Input
                        type="date"
                        value={newWorkPeriod.endDate}
                        onChange={(e) =>
                          setNewWorkPeriod((prev) => ({
                            ...prev,
                            endDate: e.target.value,
                          }))
                        }
                        className="border-gray-200 bg-white focus:ring-zirple-300 focus:border-zirple-300"
                      />
                    </div>

                    <Button
                      onClick={handleCreateWorkPeriod}
                      disabled={!newWorkPeriod.startDate || !newWorkPeriod.endDate || ui.loading}
                      className="w-full bg-zirple-300 hover:bg-zirple-200 text-white"
                    >
                      Create Period
                    </Button>
                  </div>

                  {/* Existing work periods */}
                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Existing Work Periods
                    </label>
                    <div className="space-y-2">
                      {Object.values(workPeriods).map((period) => (
                        <div
                          key={period.work_period_id}
                          className="p-3 bg-white border border-gray-200 rounded-lg"
                        >
                          <div className="font-medium text-gray-900">
                            {getWorkPeriodName(period.start_date, period.end_date)}
                          </div>
                          <div className="text-sm text-gray-600 mt-1">
                            {new Date(period.start_date).toLocaleDateString()} - {period.end_date ? new Date(period.end_date).toLocaleDateString() : 'Ongoing'}
                          </div>
                          <Badge variant="secondary" className="text-xs mt-2">
                            {Object.values(shifts).filter((shift: any) => shift.work_period_id === period.work_period_id).length} shifts
                          </Badge>
                        </div>
                      ))}
                      {Object.keys(workPeriods).length === 0 && (
                        <div className="text-center py-4 text-gray-500">
                          No work periods created yet
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Delete Employee Confirmation Dialog */}
      <Dialog open={deleteConfirmation.isOpen} onOpenChange={handleCancelDelete}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <IconWrapper icon={AlertTriangle} className="w-5 h-5 text-red-600" />
              </div>
              <DialogTitle className="text-lg font-semibold text-gray-900">
                Delete Employee
              </DialogTitle>
            </div>
            <DialogDescription className="text-gray-600">
              Are you sure you want to delete <strong>{deleteConfirmation.employeeName}</strong>? 
              This action cannot be undone and will remove all shift assignments.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button 
              variant="outline" 
              onClick={handleCancelDelete}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleConfirmDelete}
              disabled={ui.loading}
              className="flex-1"
            >
              {ui.loading ? "Deleting..." : "Delete Employee"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
