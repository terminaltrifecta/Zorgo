"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Clock, Users, MapPin, Plus, User } from "lucide-react";
import useShiftManagerStore from "@/stores/shift-manager-store";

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

interface TimelineShift {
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

interface ShiftTimelineProps {
  filteredShifts?: Record<number, any>;
  selectedWorkPeriodId?: number | null;
  workPeriods?: Record<number, any>;
  onWorkPeriodChange?: (workPeriodId: number | null) => void;
  getWorkPeriodName?: (startDate: string, endDate?: string) => string;
}

export function ShiftTimeline({ 
  filteredShifts, 
  selectedWorkPeriodId, 
  workPeriods: externalWorkPeriods,
  onWorkPeriodChange,
  getWorkPeriodName: externalGetWorkPeriodName
}: ShiftTimelineProps = {}) {
  const { shifts, locations, employees, workPeriods, employeeRoles, assignEmployee } = useShiftManagerStore();
  
  // Use external work periods if provided, otherwise use store
  const workPeriodsToUse = externalWorkPeriods || workPeriods;
  
  // Use filtered shifts if provided, otherwise use all shifts
  const shiftsToDisplay = filteredShifts || shifts;

  // Hours of operation (adjustable based on business needs)
  const HOURS_START = 1; 
  const HOURS_END = 24;   
  const TOTAL_HOURS = HOURS_END - HOURS_START;

  // Days of week starting Monday for UX coherence
  const daysOfWeek = [
    "Monday",
    "Tuesday",
    "Wednesday", 
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ] as const;

  const [selectedDay, setSelectedDay] =
    useState<(typeof daysOfWeek)[number]>("Monday");
  const [hoveredShift, setHoveredShift] = useState<number | null>(null);

  // Get current work period name
  const getCurrentWorkPeriodName = () => {
    // If a specific work period is selected, show its name
    if (selectedWorkPeriodId) {
      const selectedWorkPeriod = workPeriodsToUse[selectedWorkPeriodId];
      if (selectedWorkPeriod) {
        const start = new Date(selectedWorkPeriod.start_date);
        const end = selectedWorkPeriod.end_date ? new Date(selectedWorkPeriod.end_date) : start;
        const startStr = start.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
        const endStr = end.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
        return `${startStr} - ${endStr}`;
      }
    }
    
    // Otherwise find the current work period based on date
    const currentWorkPeriod = Object.values(workPeriodsToUse).find(wp => {
      const start = new Date(wp.start_date);
      const end = wp.end_date ? new Date(wp.end_date) : start;
      const now = new Date();
      return now >= start && now <= end;
    });
    
    if (currentWorkPeriod) {
      const start = new Date(currentWorkPeriod.start_date);
      const end = currentWorkPeriod.end_date ? new Date(currentWorkPeriod.end_date) : start;
      const startStr = start.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
      const endStr = end.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
      return `${startStr} - ${endStr}`;
    }
    
    return selectedWorkPeriodId ? "Selected Period" : "Current Period";
  };

  // Transform raw store data into timeline-friendly format with improved positioning
  const groupedShifts = useMemo(() => {
    const result: Record<string, TimelineShift[]> = {
      Monday: [],
      Tuesday: [],
      Wednesday: [],
      Thursday: [],
      Friday: [],
      Saturday: [],
      Sunday: [],
    };

    const employeesArray = Object.values(employees as Record<number, any>);

    Object.values(shiftsToDisplay).forEach((shift) => {
      const start = new Date(shift.start_time);
      const end = new Date(shift.end_time);

      // Calculate decimal hours including minutes for accurate positioning
      const startHour = start.getUTCHours();
      const endHour = end.getUTCHours();
      const startDecimal = startHour + (start.getUTCMinutes() / 60);
      const endDecimal = endHour + (end.getUTCMinutes() / 60);
      
      // Only show shifts within hours of operation (using decimal comparison)
      if (startDecimal < HOURS_START || endDecimal > HOURS_END) {
        return; // Skip shifts outside operating hours
      }

      // JavaScript getDay(): 0 = Sunday, 1 = Monday, ...
      const jsDay = start.getUTCDay();
      // Map sunday-first to monday-first array
      const ourDayIndex = jsDay === 0 ? 6 : jsDay - 1;
      const dayKey = daysOfWeek[ourDayIndex];

      // Skip if dayKey is undefined
      if (!dayKey) return;

      const title = shift.role?.role_name ?? "Shift";

      // Employees assigned with colors
      const assignedEmployees =
        shift.assignments?.map((asgmt: any, index: number) => {
          const emp = asgmt.employee;
          const colorIndex = employeesArray.findIndex((e: any) => e.employee_id === emp.employee_id) % employeeColors.length;
          const color = employeeColors[colorIndex];
          return {
            id: emp.employee_id,
            name: `${emp.first_name} ${emp.last_name}`,
            color: color || "bg-gray-500", // ensure color is always defined
          };
        }) ?? [];

      const isAssigned = assignedEmployees.length > 0;

      // Calculate accurate duration in decimal hours
      const durationDecimal = endDecimal - startDecimal;

      if (result[dayKey]) {
        result[dayKey].push({
          id: shift.shift_id,
          title,
          startTime: startDecimal,
          endTime: endDecimal,
          duration: Math.round(durationDecimal * 100) / 100, // Round to 2 decimal places
          employees: assignedEmployees,
          role: title,
          location: locations[shift.location_id]?.location_name ?? "-",
          isAssigned,
          startTimeFormatted: start.toLocaleTimeString('en-US', { 
            hour: 'numeric', 
            minute: '2-digit',
            timeZone: 'UTC' // Force UTC to avoid timezone conversion
          }),
          endTimeFormatted: end.toLocaleTimeString('en-US', { 
            hour: 'numeric', 
            minute: '2-digit',
            timeZone: 'UTC' // Force UTC to avoid timezone conversion
          }),
        });
      }
    });

    // Sort each day's shifts chronologically and calculate smart positioning
    Object.keys(result).forEach((dayKey) => {
      const dayShifts = result[dayKey];
      if (!dayShifts) return; // Safety check
      
      dayShifts.sort((a, b) => a.startTime - b.startTime);
      
      // Calculate smart positioning to avoid overlaps and ensure readability
      dayShifts.forEach((shift, index) => {
        // Add positioning metadata for smart layout
        (shift as any).stackLevel = 0;
        (shift as any).isCompact = shift.duration < 2; // Shifts under 2 hours are compact
      });

      // Handle overlapping shifts by stacking them
      for (let i = 0; i < dayShifts.length; i++) {
        for (let j = i + 1; j < dayShifts.length; j++) {
          const shiftA = dayShifts[i];
          const shiftB = dayShifts[j];
          
          // Safety checks and overlap detection
          if (shiftA && shiftB && shiftA.endTime > shiftB.startTime && shiftA.startTime < shiftB.endTime) {
            // Stack the later shift above the earlier one
            (shiftB as any).stackLevel = Math.max((shiftB as any).stackLevel, (shiftA as any).stackLevel + 1);
          }
        }
      }
    });

    return result;
  }, [shiftsToDisplay, locations, employees, employeeRoles]);

  const hours = useMemo(() => 
    Array.from({ length: TOTAL_HOURS + 1 }, (_, i) => HOURS_START + i), 
  []);

  const getShiftPosition = (startTime: number, duration: number, stackLevel: number = 0) => {
    const adjustedStart = startTime - HOURS_START;
    const startPercent = (adjustedStart / TOTAL_HOURS) * 100;
    const widthPercent = (duration / TOTAL_HOURS) * 100;
    
    return { 
      left: `${startPercent}%`, 
      width: `${widthPercent}%`,
      zIndex: stackLevel + 1
    };
  };

  const getShiftHeight = (stackLevel: number, totalLevels: number) => {
    // Base height for single shifts, smaller height when stacked
    const baseHeight = totalLevels > 1 ? 14 : 18;
    return `${baseHeight}%`;
  };

  const getShiftTop = (stackLevel: number, totalLevels: number) => {
    if (totalLevels === 1) return "8%";
    
    // Distribute stacked shifts evenly in the available space
    const availableSpace = 80; // 80% of container height
    const shiftHeight = 14;
    const spacing = totalLevels > 1 ? (availableSpace - (totalLevels * shiftHeight)) / (totalLevels + 1) : 0;
    
    return `${8 + spacing + (stackLevel * (shiftHeight + spacing))}%`;
  };

  const selectedDayShifts = groupedShifts[selectedDay] || [];
  const maxStackLevel = Math.max(0, ...selectedDayShifts.map(s => s.stackLevel || 0));
  const totalStackLevels = maxStackLevel + 1;

  const handleAssignEmployee = async (shiftId: number, employeeId: number) => {
    try {
      const now = new Date().toISOString();
      await assignEmployee({
        employee_id: employeeId,
        shift_id: shiftId,
        shift_status_id: 1, // scheduled
        is_active: true,
        created_at: now,
        updated_at: now,
      });
    } catch (error) {
      console.error("Failed to assign employee:", error);
    }
  };

  // Helper function to determine if shift is too narrow for full text
  const isShiftNarrow = (duration: number) => {
    const widthPercent = (duration / TOTAL_HOURS) * 100;
    return widthPercent < 6; // Less than ~1.5 hours equivalent
  };

  return (
    <Card className="bg-white border border-gray-200 shadow-sm">
      <div className="p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
              <IconWrapper icon={Clock} className="w-6 h-6 text-zirple-300" />
              Work Period Schedule
            </h3>
            <p className="text-gray-500 mt-2">
              {getCurrentWorkPeriodName()} • Operating Hours: {HOURS_START}:00 - {HOURS_END}:00
            </p>
          </div>
          <div className="flex items-center gap-4">
            {/* Work Period Selector */}
            {onWorkPeriodChange && (
              <div className="flex items-center gap-3">
                <label className="text-sm font-medium text-gray-700">
                  Period:
                </label>
                <Select
                  value={selectedWorkPeriodId?.toString() || "all"}
                  onValueChange={(value) => 
                    onWorkPeriodChange(value === "all" ? null : parseInt(value))
                  }
                >
                  <SelectTrigger className="w-48 border-gray-200 bg-white focus:ring-zirple-300 focus:border-zirple-300">
                    <SelectValue placeholder="Select work period" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Periods</SelectItem>
                    {Object.values(workPeriodsToUse).map((period) => (
                      <SelectItem
                        key={period.work_period_id}
                        value={period.work_period_id.toString()}
                      >
                        {externalGetWorkPeriodName 
                          ? externalGetWorkPeriodName(period.start_date, period.end_date)
                          : `${new Date(period.start_date).toLocaleDateString()} - ${period.end_date ? new Date(period.end_date).toLocaleDateString() : 'Ongoing'}`
                        }
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                
                {selectedWorkPeriodId && (
                  <Badge variant="secondary" className="text-xs">
                    {Object.values(shiftsToDisplay).length} shifts
                  </Badge>
                )}
              </div>
            )}
            
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-sm text-gray-500">Live Schedule</span>
            </div>
          </div>
        </div>

        {/* Day Selector */}
        <div className="flex gap-3 mb-8 overflow-x-auto pb-2">
          {daysOfWeek.map((day) => {
            const dayShifts = groupedShifts[day] || [];
            const assignedCount = dayShifts.filter(s => s.isAssigned).length;
            const totalCount = dayShifts.length;
            
            return (
              <motion.button
                key={day}
                onClick={() => setSelectedDay(day)}
                className={`px-6 py-3 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                  selectedDay === day
                    ? "bg-zirple-300 text-white shadow-md"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {day}
                {totalCount > 0 && (
                  <div className="flex gap-1 mt-1">
                    <Badge className={`text-xs ${selectedDay === day ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-600'}`}>
                      {assignedCount}/{totalCount}
                    </Badge>
                  </div>
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Timeline */}
        <div className="relative">
          {/* Hour markers */}
          <div className="flex justify-between text-sm text-gray-400 mb-4 px-2">
            {[HOURS_START, HOURS_START + 3, HOURS_START + 6, HOURS_START + 9, HOURS_START + 12, HOURS_END].map((hour) => (
              <span key={hour} className="font-mono">
                {hour > 12 ? hour - 12 : hour}:{hour >= 12 ? 'PM' : 'AM'}
              </span>
            ))}
          </div>

          {/* Timeline background */}
          <div className="relative h-96 bg-gray-50 rounded-xl border border-gray-200">
            {/* Hour grid lines */}
            {hours.map((hour) => (
              <div
                key={hour}
                className="absolute top-0 bottom-0 border-l border-gray-200"
                style={{ left: `${((hour - HOURS_START) / TOTAL_HOURS) * 100}%` }}
              />
            ))}

            {/* Shifts */}
            <AnimatePresence>
              {selectedDayShifts.map((shift, index) => {
                const stackLevel = shift.stackLevel || 0;
                const shiftTopPercent = getShiftTop(stackLevel, totalStackLevels);
                const isNarrow = isShiftNarrow(shift.duration);
                const isNearBottom = parseInt(shiftTopPercent) > 60;

                return (
                  <motion.div
                    key={shift.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ delay: index * 0.1 }}
                    className={`absolute rounded-lg shadow-md cursor-pointer transform transition-all duration-200 hover:scale-105 hover:shadow-lg border-2 ${
                      shift.isAssigned 
                        ? shift.employees[0]?.color + ' border-transparent' 
                        : 'bg-gray-200 border-gray-300 border-dashed'
                    }`}
                    style={{
                      ...getShiftPosition(shift.startTime, shift.duration, stackLevel),
                      top: shiftTopPercent,
                      height: getShiftHeight(stackLevel, totalStackLevels),
                      zIndex: hoveredShift === shift.id ? 10 : (stackLevel + 1),
                    }}
                    onMouseEnter={() => setHoveredShift(shift.id)}
                    onMouseLeave={() => setHoveredShift(null)}
                  >
                    <div className={`p-2 h-full flex flex-col justify-center ${shift.isAssigned ? 'text-white' : 'text-gray-600'}`}>
                      {/* Show different content based on width */}
                      {isNarrow ? (
                        // Narrow shift: show minimal info
                        <div className="flex items-center justify-center">
                          <div className="text-xs font-medium text-center">
                            {shift.isAssigned ? (
                              <div className="flex items-center justify-center">
                                <IconWrapper icon={User} className="w-3 h-3" />
                              </div>
                            ) : (
                              <IconWrapper icon={Plus} className="w-3 h-3" />
                            )}
                          </div>
                        </div>
                      ) : (
                        // Normal width: show full info
                        <>
                          <div className="flex items-center justify-between mb-1">
                            <p className="font-semibold text-xs truncate pr-1">
                              {shift.title}
                            </p>
                            <div className="flex items-center gap-1 text-xs opacity-90 shrink-0">
                              {shift.isAssigned ? (
                                <div className="flex items-center gap-1">
                                  <IconWrapper icon={User} className="w-3 h-3" />
                                  {shift.employees.length}
                                </div>
                              ) : (
                                <div className="flex items-center gap-1">
                                  <IconWrapper icon={Plus} className="w-3 h-3" />
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center justify-between">
                            <p className="text-xs opacity-90 flex items-center gap-1">
                              <IconWrapper icon={Clock} className="w-2 h-2" />
                              {shift.startTimeFormatted} - {shift.endTimeFormatted}
                            </p>
                            {shift.isAssigned && (
                              <p className="text-xs opacity-90 font-medium truncate">
                                {shift.employees[0]?.name.split(' ')[0]}
                              </p>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Hover tooltip */}
                    {hoveredShift === shift.id && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className={`absolute left-0 p-4 bg-white rounded-lg shadow-xl border border-gray-200 z-20 min-w-72 ${
                          isNearBottom ? "bottom-full mb-2" : "top-full mt-2"
                        }`}
                      >
                        <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                          {shift.title}
                          {!shift.isAssigned && (
                            <Badge variant="secondary" className="text-xs">
                              Needs Assignment
                            </Badge>
                          )}
                        </h4>
                        <div className="space-y-2 text-sm text-gray-600">
                          <div className="flex items-center gap-2">
                            <IconWrapper icon={Clock} className="w-4 h-4" />
                            <span>
                              {shift.startTimeFormatted} - {shift.endTimeFormatted} ({shift.duration}h)
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <IconWrapper icon={MapPin} className="w-4 h-4" />
                            <span>{shift.location}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <IconWrapper icon={Users} className="w-4 h-4" />
                            <span>
                              {shift.isAssigned 
                                ? shift.employees.map(emp => emp.name).join(", ")
                                : "Unassigned"
                              }
                            </span>
                          </div>
                          <Badge variant="secondary" className="mt-2">
                            {shift.role}
                          </Badge>
                          
                          {/* Quick assign buttons for unassigned shifts */}
                          {!shift.isAssigned && Object.keys(employees).length > 0 && (
                            <div className="mt-3 pt-3 border-t border-gray-200">
                              <p className="text-xs font-medium text-gray-700 mb-2">Quick Assign:</p>
                              <div className="flex flex-wrap gap-1">
                                {Object.values(employees as Record<number, any>).slice(0, 3).map((employee: any) => (
                                  <Button
                                    key={employee.employee_id}
                                    size="sm"
                                    variant="outline"
                                    className="text-xs px-2 py-1 h-auto"
                                    onClick={() => handleAssignEmployee(shift.id, employee.employee_id)}
                                  >
                                    {employee.first_name}
                                  </Button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {/* Empty state */}
            {selectedDayShifts.length === 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute inset-0 flex items-center justify-center"
              >
                <div className="text-center text-gray-400">
                  <IconWrapper
                    icon={Clock}
                    className="w-12 h-12 mx-auto mb-3 opacity-50"
                  />
                  <p className="text-base font-medium">
                    No shifts scheduled for {selectedDay}
                  </p>
                  <p className="text-sm mt-1">
                    Click "Create Shift" to add one
                  </p>
                </div>
              </motion.div>
            )}
          </div>
        </div>

        {/* Quick stats */}
        <div className="flex justify-between items-center mt-6 pt-6 border-t border-gray-200">
          <div className="flex gap-8 text-sm text-gray-600">
            <span>
              Total Shifts:{" "}
              <strong className="text-zirple-300">
                {selectedDayShifts.length}
              </strong>
            </span>
            <span>
              Assigned:{" "}
              <strong className="text-green-600">
                {selectedDayShifts.filter(s => s.isAssigned).length}
              </strong>
            </span>
            <span>
              Need Assignment:{" "}
              <strong className="text-red-600">
                {selectedDayShifts.filter(s => !s.isAssigned).length}
              </strong>
            </span>
            <span>
              Total Hours:{" "}
              <strong className="text-zirple-300">
                {selectedDayShifts.reduce(
                  (acc, shift) => acc + shift.duration,
                  0
                )}h
              </strong>
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
