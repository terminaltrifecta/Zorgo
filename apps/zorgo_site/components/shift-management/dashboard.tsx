"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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

export default function PremiumDashboard() {
  const {
    shifts,
    employees,
    locations,
    shiftStatuses,
    ui,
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
  } = useShiftManagerStore();

  const today = new Date();
  const currentDay = today.getDate();
  const currentMonth = today.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const [selectedDateLocal, setSelectedDateLocal] = useState(currentDay);
  const [currentMonthState, setCurrentMonthState] = useState(currentMonth);
  const [showAddShiftForm, setShowAddShiftForm] = useState(false);
  const [showAddEmployeeForm, setShowAddEmployeeForm] = useState(false);
  const [showAddRoleForm, setShowAddRoleForm] = useState(false);
  const [showAddWorkPeriodForm, setShowAddWorkPeriodForm] = useState(false);

  // Form state for creating new employee
  const [newEmployee, setNewEmployee] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    primaryRole: "",
    hourlyRate: "",
    employmentType: "",
    notes: "",
  });

  // Form state for creating new shift
  const [newShift, setNewShift] = useState({
    workPeriodId: "",
    locationId: "",
    roleName: "",
    startTime: "",
    endTime: "",
    isPublished: false,
    notes: "",
  });

  // Form state for new role
  const [newRole, setNewRole] = useState({ roleName: "" });

  // Form state for new work period
  const [newWorkPeriod, setNewWorkPeriod] = useState({
    startDate: "",
    endDate: "",
    locationId: "",
  });

  const calendarDays = [
    [null, 1, 2, 3, 4, 5, 6],
    [7, 8, 9, 10, 11, 12, 13],
    [14, 15, 16, 17, 18, 19, 20],
    [21, 22, 23, 24, 25, 26, 27],
    [28, 29, 30, 31, null, null, null],
  ];

  // Initialize store on mount
  useEffect(() => {
    const initializeStore = async () => {
      // Set initial date to today - toISOString().split('T')[0] always returns a string
      const todayISO = new Date().toISOString().split("T")[0]!;

      // Initialize with first location (or null) and today's date
      const firstLocationId =
        Object.keys(locations).length > 0
          ? Number(Object.keys(locations)[0])
          : null;

      await init(firstLocationId, todayISO);
    };

    initializeStore();

    // Cleanup function to prevent memory leaks
    return () => {
      cleanup();
    };
  }, []); // Remove all dependencies to run only once on mount

  // Handle date selection
  const handleDateSelect = (day: number) => {
    setSelectedDateLocal(day);
    // Convert to ISO date string for the store
    const selectedDate = new Date(today.getFullYear(), today.getMonth(), day);
    const dateISO = selectedDate.toISOString().split("T")[0];
    if (dateISO) {
      setSelectedDate(dateISO);
    }
  };

  const handleShowAddShiftForm = () => {
    setShowAddEmployeeForm(false);
    setShowAddShiftForm(true);
  };

  const handleShowAddEmployeeForm = () => {
    setShowAddShiftForm(false);
    setShowAddEmployeeForm(true);
  };

  const handleCreateEmployee = async () => {
    if (!newEmployee.firstName || !newEmployee.lastName) {
      return; // Basic validation
    }

    try {
      await createEmployee({
        first_name: newEmployee.firstName,
        last_name: newEmployee.lastName,
      });

      // Reset form and close
      setNewEmployee({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        primaryRole: "",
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
    if (!newShift.workPeriodId || !newShift.startTime || !newShift.endTime) {
      return; // Basic validation
    }

    try {
      const dateISO = ui.selectedDate || new Date().toISOString().split("T")[0];

      // Combine selected date with time inputs to create full ISO timestamps
      const startDateTime = new Date(`${dateISO}T${newShift.startTime}:00`);
      const endDateTime = new Date(`${dateISO}T${newShift.endTime}:00`);

      await createShift({
        work_period_id: parseInt(newShift.workPeriodId),
        location_id: newShift.locationId
          ? parseInt(newShift.locationId)
          : ui.selectedLocationId || 1,
        role_name: newShift.roleName || undefined,
        start_time: startDateTime.toISOString(),
        end_time: endDateTime.toISOString(),
        is_published: newShift.isPublished,
      } as any);

      // Reset form and close
      setNewShift({
        workPeriodId: "",
        locationId: "",
        roleName: "",
        startTime: "",
        endTime: "",
        isPublished: false,
        notes: "",
      });
      setShowAddShiftForm(false);
    } catch (error) {
      console.error("Failed to create shift:", error);
    }
  };

  // Create Role handler
  const handleCreateRole = async () => {
    if (!newRole.roleName) return;
    try {
      await createRole({ role_name: newRole.roleName });
      setNewRole({ roleName: "" });
      setShowAddRoleForm(false);
    } catch (e) {
      console.error("Failed to create role", e);
    }
  };

  // Create Work Period handler
  const handleCreateWorkPeriod = async () => {
    if (!newWorkPeriod.startDate || !newWorkPeriod.endDate) return;
    try {
      await createWorkPeriod({
        start_date: newWorkPeriod.startDate,
        end_date: newWorkPeriod.endDate,
        location_id: newWorkPeriod.locationId
          ? parseInt(newWorkPeriod.locationId)
          : ui.selectedLocationId || 1,
      } as any);
      setNewWorkPeriod({ startDate: "", endDate: "", locationId: "" });
      setShowAddWorkPeriodForm(false);
    } catch (e) {
      console.error("Failed to create work period", e);
    }
  };

  const showAnyForm =
    showAddShiftForm ||
    showAddEmployeeForm ||
    showAddRoleForm ||
    showAddWorkPeriodForm;

  // Get analytics data with fallbacks
  const activeShiftsCount =
    analytics?.activeShiftCount || Object.keys(shifts).length;
  const onlineStaffCount = Object.values(
    employees as Record<number, Employee>
  ).length; // All staff for now
  const totalStaffCount = Object.keys(employees).length;
  const laborCost = analytics?.laborCost?.totalCost || 0;

  // Get employees array for display
  const employeesArray = Object.values(
    employees as Record<number, Employee>
  ).map((employee: Employee) => ({
    id: employee.employee_id,
    name: `${employee.first_name} ${employee.last_name}`,
    role: "Staff", // Default role since it's not in the basic Employee interface
    availability: "Available", // Default availability
    image: "/placeholder.svg",
    status: "online" as const, // Default status
    hourlyRate: 15, // Default rate
  }));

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
          className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6"
        >
          <Card className="bg-violet-600 text-white border-0 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-violet-100 text-sm">Active Shifts</p>
                  <p className="text-3xl font-semibold">{activeShiftsCount}</p>
                  <p className="text-violet-200 text-xs flex items-center gap-1 mt-1">
                    <IconWrapper icon={TrendingUp} className="w-3 h-3" />
                    {ui.loading ? "Loading..." : "Live data"}
                  </p>
                </div>
                <IconWrapper
                  icon={Calendar}
                  className="w-8 h-8 text-violet-200"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">Staff Online</p>
                  <p className="text-3xl font-semibold text-gray-900">
                    {onlineStaffCount}/{totalStaffCount}
                  </p>
                  <div className="text-gray-500 text-xs flex items-center gap-1 mt-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    All positions covered
                  </div>
                </div>
                <IconWrapper icon={Users} className="w-8 h-8 text-gray-400" />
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

        {/* Create Buttons */}
        {!showAnyForm && (
          <motion.div
            variants={itemVariants}
            className="flex justify-end gap-3 mb-6"
          >
            <Button
              onClick={() => setShowAddRoleForm(true)}
              variant="secondary"
              className="gap-2"
            >
              <IconWrapper icon={Briefcase} className="w-4 h-4" /> Add Role
            </Button>
            <Button
              onClick={() => setShowAddWorkPeriodForm(true)}
              variant="secondary"
              className="gap-2"
            >
              <IconWrapper icon={Clock8} className="w-4 h-4" /> Add Work Period
            </Button>
            <Button
              onClick={handleShowAddShiftForm}
              className="bg-violet-600 hover:bg-violet-700 text-white shadow-sm"
              disabled={ui.loading}
            >
              <IconWrapper icon={Plus} className="w-4 h-4 mr-2" />
              Create New Shift
            </Button>
          </motion.div>
        )}

        {/* Enhanced Shift Timeline */}
        <motion.div variants={itemVariants}>
          <ShiftTimeline />
        </motion.div>

        {/* Enhanced Shift Preview */}
        <motion.div variants={itemVariants}>
          <Card className="bg-white border border-gray-200 shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl text-gray-900">
                Shift Calendar
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-6">
                <Button variant="ghost" size="sm" className="hover:bg-gray-100">
                  <IconWrapper icon={ChevronLeft} className="w-4 h-4" />
                </Button>
                <h3 className="font-semibold text-gray-900 text-lg">
                  {currentMonthState}
                </h3>
                <Button variant="ghost" size="sm" className="hover:bg-gray-100">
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
                            day === selectedDateLocal
                              ? "bg-violet-600 text-white shadow-md"
                              : day === currentDay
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
                      July {selectedDateLocal}, 2024
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 font-medium">Shifts</span>
                    <span className="font-semibold text-gray-900">
                      {activeShiftsCount} scheduled
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 font-medium">Staff</span>
                    <span className="font-semibold text-gray-900">
                      {onlineStaffCount} online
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
        </motion.div>

        {/* Enhanced Employee Assignment */}
        <motion.div variants={itemVariants}>
          <Card className="bg-white border border-gray-200 shadow-sm">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl text-gray-900">
                  Team Availability
                </CardTitle>
                {!showAnyForm && (
                  <Button
                    onClick={handleShowAddEmployeeForm}
                    size="sm"
                    className="bg-green-600 hover:bg-green-700 text-white shadow-sm"
                    disabled={ui.loading}
                  >
                    <IconWrapper icon={UserPlus} className="w-4 h-4 mr-2" />
                    Add Employee
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {ui.loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-gray-500">Loading employees...</div>
                </div>
              ) : employeesArray.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-gray-500">
                    No employees found. Add your first team member!
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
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
                          <Avatar className="w-12 h-12">
                            <AvatarImage
                              src={employee.image}
                              alt={employee.name}
                            />
                            <AvatarFallback className="bg-violet-600 text-white">
                              {employee.name
                                .split(" ")
                                .map((n) => n[0])
                                .join("")}
                            </AvatarFallback>
                          </Avatar>
                          <div
                            className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${
                              employee.status === "online"
                                ? "bg-green-500"
                                : "bg-gray-400"
                            }`}
                          ></div>
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">
                            {employee.name}
                          </p>
                          <p className="text-sm text-gray-600">
                            {employee.role} • ${employee.hourlyRate}/hr
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Badge
                          variant={
                            employee.availability === "Available"
                              ? "default"
                              : "secondary"
                          }
                          className={
                            employee.availability === "Available"
                              ? "bg-green-100 text-green-700 hover:bg-green-200"
                              : "bg-red-100 text-red-700"
                          }
                        >
                          {employee.availability}
                        </Badge>
                        <Button
                          size="sm"
                          className="bg-violet-600 hover:bg-violet-700 text-white"
                          onClick={() => {
                            // Simple assignment: assign to first shift of selected date if exists
                            const firstShift = Object.values(shifts)[0] as any;
                            if (firstShift) {
                              assignEmployee({
                                employee_id: employee.id,
                                shift_id: firstShift.shift_id,
                                shift_status_id: 1, // default scheduled
                                is_active: true,
                              });
                            }
                          }}
                        >
                          Assign
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteEmployee(employee.id)}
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

      {/* Fixed Position Forms */}
      <AnimatePresence>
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
                    <div className="w-12 h-12 bg-violet-600 rounded-lg mx-auto flex items-center justify-center">
                      <IconWrapper icon={Plus} className="w-6 h-6 text-white" />
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowAddShiftForm(false)}
                      className="hover:bg-gray-100"
                    >
                      <IconWrapper icon={X} className="w-4 h-4" />
                    </Button>
                  </div>
                  <CardTitle className="text-xl text-gray-900">
                    Create New Shift
                  </CardTitle>
                  <p className="text-sm text-gray-500">
                    Schedule your team efficiently
                  </p>
                </CardHeader>
                <CardContent className="space-y-6 px-0">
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
                      <SelectTrigger className="border-gray-200 bg-white">
                        <SelectValue placeholder="Select work period" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(workPeriods).map((period) => (
                          <SelectItem
                            key={period.work_period_id}
                            value={period.work_period_id.toString()}
                          >
                            {period.start_date} - {period.end_date}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Location
                    </label>
                    <Select
                      value={newShift.locationId}
                      onValueChange={(value) =>
                        setNewShift((prev) => ({ ...prev, locationId: value }))
                      }
                    >
                      <SelectTrigger className="border-gray-200 bg-white">
                        <SelectValue placeholder="Select location" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(locations).map((location) => (
                          <SelectItem
                            key={location.location_id}
                            value={location.location_id.toString()}
                          >
                            {location.location_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Role
                    </label>
                    <Select
                      value={newShift.roleName}
                      onValueChange={(value) =>
                        setNewShift((prev) => ({ ...prev, roleName: value }))
                      }
                    >
                      <SelectTrigger className="border-gray-200 bg-white">
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(employeeRoles).map((role) => (
                          <SelectItem key={role.role_id} value={role.role_name}>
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
                        className="border-gray-200 bg-white"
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
                        className="border-gray-200 bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      id="isPublished"
                      type="checkbox"
                      checked={newShift.isPublished}
                      onChange={(e) =>
                        setNewShift((prev) => ({
                          ...prev,
                          isPublished: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 text-violet-600 focus:ring-violet-500 border-gray-300 rounded"
                    />
                    <label
                      htmlFor="isPublished"
                      className="text-sm font-medium text-gray-700"
                    >
                      Publish immediately
                    </label>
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
                      className="border-gray-200 bg-white min-h-[100px] resize-none"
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
                    <Button
                      className="flex-1 bg-violet-600 hover:bg-violet-700 text-white shadow-sm"
                      onClick={handleCreateShift}
                      disabled={ui.loading}
                    >
                      {ui.loading ? "Creating..." : "Create Shift"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </motion.div>
        )}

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
                    Create New Employee
                  </CardTitle>
                  <p className="text-sm text-gray-500">Add a new team member</p>
                </CardHeader>
                <CardContent className="space-y-6 px-0">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-semibold text-gray-700 mb-3 block">
                        First Name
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
                        className="border-gray-200 bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-gray-700 mb-3 block">
                        Last Name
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
                        className="border-gray-200 bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Email
                    </label>
                    <Input
                      type="email"
                      placeholder="john.doe@example.com"
                      className="border-gray-200 bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Phone
                    </label>
                    <Input
                      type="tel"
                      placeholder="(555) 123-4567"
                      className="border-gray-200 bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Primary Role
                    </label>
                    <Select>
                      <SelectTrigger className="border-gray-200 bg-white">
                        <SelectValue placeholder="Select primary role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="server">Server</SelectItem>
                        <SelectItem value="chef">Chef</SelectItem>
                        <SelectItem value="bartender">Bartender</SelectItem>
                        <SelectItem value="busser">Busser</SelectItem>
                        <SelectItem value="hostess">Hostess</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-semibold text-gray-700 mb-3 block">
                        Hourly Rate
                      </label>
                      <Input
                        type="number"
                        placeholder="15.00"
                        step="0.25"
                        min="0"
                        className="border-gray-200 bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-gray-700 mb-3 block">
                        Employment Type
                      </label>
                      <Select>
                        <SelectTrigger className="border-gray-200 bg-white">
                          <SelectValue placeholder="Type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="full-time">Full Time</SelectItem>
                          <SelectItem value="part-time">Part Time</SelectItem>
                          <SelectItem value="contract">Contract</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Notes
                    </label>
                    <Textarea
                      placeholder="Additional information about the employee..."
                      className="border-gray-200 bg-white min-h-[80px] resize-none"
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
                      {ui.loading ? "Creating..." : "Create Employee"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </motion.div>
        )}

        {/* Add Role Drawer */}
        {showAddRoleForm && (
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
                    <div className="w-12 h-12 bg-violet-600 rounded-lg mx-auto flex items-center justify-center">
                      <IconWrapper
                        icon={Briefcase}
                        className="w-6 h-6 text-white"
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowAddRoleForm(false)}
                      className="hover:bg-gray-100"
                    >
                      <IconWrapper icon={X} className="w-4 h-4" />
                    </Button>
                  </div>
                  <CardTitle className="text-xl text-gray-900">
                    Create New Role
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6 px-0">
                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Role Name
                    </label>
                    <Input
                      placeholder="e.g. Server"
                      value={newRole.roleName}
                      onChange={(e) => setNewRole({ roleName: e.target.value })}
                      className="border-gray-200 bg-white"
                    />
                  </div>

                  <div className="flex gap-3 pt-4">
                    <Button
                      variant="outline"
                      className="flex-1 border-gray-200 hover:bg-gray-50"
                      onClick={() => setShowAddRoleForm(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      className="flex-1 bg-violet-600 hover:bg-violet-700 text-white shadow-sm"
                      onClick={handleCreateRole}
                      disabled={ui.loading}
                    >
                      {ui.loading ? "Creating..." : "Create Role"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </motion.div>
        )}

        {/* Add Work Period Drawer */}
        {showAddWorkPeriodForm && (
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
                    <div className="w-12 h-12 bg-violet-600 rounded-lg mx-auto flex items-center justify-center">
                      <IconWrapper
                        icon={Clock8}
                        className="w-6 h-6 text-white"
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowAddWorkPeriodForm(false)}
                      className="hover:bg-gray-100"
                    >
                      <IconWrapper icon={X} className="w-4 h-4" />
                    </Button>
                  </div>
                  <CardTitle className="text-xl text-gray-900">
                    Create Work Period
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6 px-0">
                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Start Date
                    </label>
                    <Input
                      type="date"
                      value={newWorkPeriod.startDate}
                      onChange={(e) =>
                        setNewWorkPeriod((prev) => ({
                          ...prev,
                          startDate: e.target.value,
                        }))
                      }
                      className="border-gray-200 bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      End Date
                    </label>
                    <Input
                      type="date"
                      value={newWorkPeriod.endDate}
                      onChange={(e) =>
                        setNewWorkPeriod((prev) => ({
                          ...prev,
                          endDate: e.target.value,
                        }))
                      }
                      className="border-gray-200 bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-3 block">
                      Location
                    </label>
                    <Select
                      value={newWorkPeriod.locationId}
                      onValueChange={(value) =>
                        setNewWorkPeriod((prev) => ({
                          ...prev,
                          locationId: value,
                        }))
                      }
                    >
                      <SelectTrigger className="border-gray-200 bg-white">
                        <SelectValue placeholder="Select location" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(locations).map((location) => (
                          <SelectItem
                            key={location.location_id}
                            value={location.location_id.toString()}
                          >
                            {location.location_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex gap-3 pt-4">
                    <Button
                      variant="outline"
                      className="flex-1 border-gray-200 hover:bg-gray-50"
                      onClick={() => setShowAddWorkPeriodForm(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      className="flex-1 bg-violet-600 hover:bg-violet-700 text-white shadow-sm"
                      onClick={handleCreateWorkPeriod}
                      disabled={ui.loading}
                    >
                      {ui.loading ? "Creating..." : "Create Period"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
