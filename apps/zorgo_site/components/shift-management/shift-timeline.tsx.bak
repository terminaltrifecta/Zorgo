"use client";

import { useState, useMemo, useRef, useEffect } from "react";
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
import { Clock, Users, MapPin, Plus, User, Trash2 } from "lucide-react";
import useShiftManagerStore from "@/stores/shift-manager-store";
import React from "react";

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
  originalShift?: any; // raw shift object for editing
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
  onShiftClick?: (shift: any) => void;
  onBackgroundDoubleClick?: () => void;
  onCreateShift?: (details: { dateISO: string; startHour: number; endHour: number; }) => void;
  focusDateISO?: string; // external date selection to focus day
}

export function ShiftTimeline({ 
  filteredShifts, 
  selectedWorkPeriodId, 
  workPeriods: externalWorkPeriods,
  onWorkPeriodChange,
  getWorkPeriodName: externalGetWorkPeriodName,
  onShiftClick,
  onBackgroundDoubleClick,
  onCreateShift,
  focusDateISO
}: ShiftTimelineProps = {}) {
  const { shifts, locations, employees, workPeriods, employeeRoles, assignEmployee, updateShift, deleteShift } = useShiftManagerStore();
  
  // Use external work periods if provided, otherwise use store
  const workPeriodsToUse = externalWorkPeriods || workPeriods;
  
  // Use filtered shifts if provided, otherwise use all shifts
  const shiftsToDisplay = filteredShifts || shifts;

  // Hours of operation (adjustable based on business needs)
  const HOURS_START = 0; // 12 AM
  const HOURS_END = 24;  // 12 AM next day
  const TOTAL_HOURS = HOURS_END - HOURS_START;

  // Days of week Sunday-first, plus helper dates for current week
  const daysOfWeek = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ] as const;

  // Compute Date objects for the current week (starts on Sunday)
  const today = new Date();
  const weekStart = new Date(today);
  weekStart.setUTCHours(0, 0, 0, 0);
  weekStart.setUTCDate(weekStart.getUTCDate() - weekStart.getUTCDay());
  const weekDates = daysOfWeek.map((_, idx) => {
    const d = new Date(weekStart);
    d.setUTCDate(weekStart.getUTCDate() + idx);
    return d;
  });

  const [selectedDay, setSelectedDay] =
    useState<(typeof daysOfWeek)[number]>("Sunday");
  const [hoveredShift, setHoveredShift] = useState<number | null>(null);
  const [hourStep, setHourStep] = useState(2);

  /* Sync selected day when parent passes focusDateISO */
  useEffect(() => {
    if (!focusDateISO) return;
    const dateObj = new Date(focusDateISO + "T00:00:00Z");
    if (isNaN(dateObj.getTime())) return;
    const dayName = daysOfWeek[dateObj.getUTCDay()];
    if (dayName && dayName !== selectedDay) {
      setSelectedDay(dayName);
    }
  }, [focusDateISO]);

  // Responsive hour label density
  useEffect(() => {
    const calcStep = () => {
      if (typeof window === 'undefined') return;
      const w = window.innerWidth;
      if (w < 640) setHourStep(6);      // every 6 h
      else if (w < 1024) setHourStep(3); // every 3 h
      else setHourStep(2);               // every 2 h
    };
    calcStep();
    window.addEventListener('resize', calcStep);
    return () => window.removeEventListener('resize', calcStep);
  }, []);

  // Get current work period name
  const getCurrentWorkPeriodName = () => {
    // If a specific work period is selected, show its name
    if (selectedWorkPeriodId) {
      const selectedWorkPeriod = workPeriodsToUse[selectedWorkPeriodId];
      if (selectedWorkPeriod) {
        try {
          const start = new Date(selectedWorkPeriod.start_date);
          const end = selectedWorkPeriod.end_date ? new Date(selectedWorkPeriod.end_date) : start;
          
          // Check if dates are valid
          if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            console.warn("Invalid work period dates:", selectedWorkPeriod);
            return "Invalid Period";
          }
          
          const startStr = start.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
          const endStr = end.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
          return `${startStr} - ${endStr}`;
        } catch (error) {
          console.warn("Error parsing work period dates:", error);
          return "Invalid Period";
        }
      }
    }
    
    // Otherwise find the current work period based on date
    const currentWorkPeriod = Object.values(workPeriodsToUse).find(wp => {
      try {
        const start = new Date(wp.start_date);
        const end = wp.end_date ? new Date(wp.end_date) : start;
        const now = new Date();
        
        // Check if dates are valid
        if (isNaN(start.getTime()) || isNaN(end.getTime()) || isNaN(now.getTime())) {
          return false;
        }
        
        return now >= start && now <= end;
      } catch (error) {
        console.warn("Error parsing work period dates for comparison:", error);
        return false;
      }
    });
    
    if (currentWorkPeriod) {
      try {
        const start = new Date(currentWorkPeriod.start_date);
        const end = currentWorkPeriod.end_date ? new Date(currentWorkPeriod.end_date) : start;
        
        // Check if dates are valid
        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
          console.warn("Invalid current work period dates:", currentWorkPeriod);
          return "Invalid Period";
        }
        
        const startStr = start.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
        const endStr = end.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
        return `${startStr} - ${endStr}`;
      } catch (error) {
        console.warn("Error parsing current work period dates:", error);
        return "Invalid Period";
      }
    }
    
    return selectedWorkPeriodId ? "Selected Period" : "This period";
  };

  // Transform raw store data into timeline-friendly format with improved positioning
  const groupedShifts = useMemo(() => {
    console.log("ShiftTimeline - Processing shifts:", shiftsToDisplay);
    console.log("ShiftTimeline - Employees data:", employees);
    
    // Log sample shift data to identify date format issues
    if (Object.keys(shiftsToDisplay).length > 0) {
      const sampleShift = Object.values(shiftsToDisplay)[0];
      console.log("Sample shift data:", {
        shift_id: sampleShift.shift_id,
        start_time: sampleShift.start_time,
        end_time: sampleShift.end_time,
        start_time_type: typeof sampleShift.start_time,
        end_time_type: typeof sampleShift.end_time
      });
    }
    
    const result: Record<string, TimelineShift[]> = {
      Sunday: [],
      Monday: [],
      Tuesday: [],
      Wednesday: [],
      Thursday: [],
      Friday: [],
      Saturday: [],
    };

    const employeesArray = Object.values(employees as Record<number, any>);
    console.log("ShiftTimeline - Employees array:", employeesArray);

    Object.values(shiftsToDisplay).forEach((shift) => {
      // Validate that start_time and end_time exist and are valid
      if (!shift.start_time || !shift.end_time) {
        console.warn("Shift missing start_time or end_time:", shift);
        return;
      }

      let start: Date;
      let end: Date;
      
      try {
        start = new Date(shift.start_time);
        end = new Date(shift.end_time);
        
        // Check if the dates are valid
        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
          console.warn("Invalid date values in shift:", {
            shift_id: shift.shift_id,
            start_time: shift.start_time,
            end_time: shift.end_time
          });
          return;
        }
      } catch (error) {
        console.warn("Error parsing dates for shift:", {
          shift_id: shift.shift_id,
          start_time: shift.start_time,
          end_time: shift.end_time,
          error
        });
        return;
      }

      // Calculate decimal hours including minutes for accurate positioning
      const startHour = start.getUTCHours();
      const endHour = end.getUTCHours();
      const startDecimal = startHour + (start.getUTCMinutes() / 60);
      const endDecimal = endHour + (end.getUTCMinutes() / 60);
      
      // Only show shifts within hours of operation (using decimal comparison)
      if (startDecimal < HOURS_START || endDecimal > HOURS_END) {
        return; // Skip shifts outside operating hours
      }

      // JavaScript getDay(): 0 = Sunday, 1 = Monday, ... matches our array index
      const jsDay = start.getUTCDay();
      const dayKey = daysOfWeek[jsDay];

      // Skip if dayKey is undefined
      if (!dayKey) return;

      const title = shift.role?.role_name ?? "Shift";

      // Employees assigned with colors
      const assignedEmployees =
        shift.assignments?.map((asgmt: any, index: number) => {
          const emp = asgmt.employee;
          // Skip if employee is undefined
          if (!emp) {
            console.warn("Employee assignment found without employee data:", asgmt);
            return null;
          }
          
          const colorIndex = employeesArray.findIndex((e: any) => e.employee_id === emp.employee_id) % employeeColors.length;
          const color = employeeColors[colorIndex];
          return {
            id: emp.employee_id,
            name: `${emp.first_name} ${emp.last_name}`,
            color: color || "bg-gray-500", // ensure color is always defined
          };
        }).filter(Boolean) ?? []; // Filter out null values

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
          originalShift: shift,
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

  const hours = useMemo(() => Array.from({ length: TOTAL_HOURS + 1 }, (_, i) => HOURS_START + i), []);

  const fmtHour = (h:number) => {
    const hr = h % 24;
    const ampm = hr < 12 ? 'AM' : 'PM';
    const display = hr === 0 ? 12 : hr>12? hr-12 : hr;
    return `${display}:00 ${ampm}`;
  };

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

  const selectedDayShifts = [...(groupedShifts[selectedDay] || [])].sort((a,b)=>a.id-b.id);
  const totalStackLevels = selectedDayShifts.length;
  const dynamicMinHeight = 360 + (totalStackLevels - 1) * 40;

  const handleAssignEmployee = async (shiftId: number, employeeId: number) => {
    try {
      await assignEmployee({
        shiftId: shiftId,
        employeeId: employeeId,
        statusId: 1, // scheduled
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

  /* ------------------------------------------------------------------
   *  Click-and-drag selection state
   * ----------------------------------------------------------------- */
  const [isSelecting, setIsSelecting] = useState(false);
  const [selection, setSelection] = useState<{start:number; end:number}|null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  // Flag to know if the pointer originated on a shift item
  const pointerOnShift = useRef(false);

  const clearSelection = () => {
    setIsSelecting(false);
    setSelection(null);
    pointerOnShift.current = false;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return; // left click only
    if (pointerOnShift.current) return; // ignore if started over a shift
    setIsSelecting(true);
    setSelection({ start: e.clientX, end: e.clientX });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isSelecting) return;
    setSelection(sel => sel ? { ...sel, end: e.clientX } : sel);
  };

  const handleMouseUp = () => {
    if (!isSelecting || !selection || !gridRef.current) { clearSelection(); return; }
    const rect = gridRef.current.getBoundingClientRect();
    const startPx = Math.min(selection.start, selection.end) - rect.left;
    const endPx = Math.max(selection.start, selection.end) - rect.left;
    if (endPx - startPx < 10) { clearSelection(); return; } // ignore tiny drags

    const pxToHour = (px:number)=> HOURS_START + (px/rect.width)*TOTAL_HOURS;
    const snap = (h:number)=> Math.round(h*2)/2; // snap to 30m
    const startHour = snap(pxToHour(startPx));
    const endHour = snap(pxToHour(endPx));

    // date of selectedDay
    const dayIdx = daysOfWeek.indexOf(selectedDay);
    const dateObj = weekDates[dayIdx] ?? new Date();
    const dateISO = dateObj.toISOString().substring(0,10);

    onCreateShift && onCreateShift({ dateISO, startHour, endHour });

    clearSelection();
  };

  return (
    <Card className="bg-white border border-gray-200 shadow-sm h-full flex flex-col">
      <div className="p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
              <IconWrapper icon={Clock} className="w-6 h-6 text-zirple-300" />
              Work Period Schedule
            </h3>
            <p className="text-gray-500 mt-2">
              {getCurrentWorkPeriodName()} • Operating Hours: {fmtHour(HOURS_START)} – {fmtHour(HOURS_END % 24)}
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
          {daysOfWeek.map((day, idx) => {
            const dateObj = weekDates[idx] ?? new Date();
            const labelDate = `${dateObj.getUTCMonth() + 1}/${dateObj.getUTCDate()}`;
            const dayShifts = groupedShifts[day] || [];
            const assignedCount = dayShifts.filter(s => s.isAssigned).length;
            const totalCount = dayShifts.length;
            
            return (
              <button
                key={day}
                onClick={() => setSelectedDay(day)}
                className={`px-6 py-3 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                  selectedDay === day
                    ? "bg-zirple-300 text-white shadow-md"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {day.substring(0,3)} {labelDate}
                {totalCount > 0 && (
                  <div className="flex gap-1 mt-1">
                    <Badge className={`text-xs ${selectedDay === day ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-600'}`}>
                      {assignedCount}/{totalCount}
                    </Badge>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Timeline – horizontally scrollable container */}
        <div 
          className="relative overflow-x-auto"
          onDoubleClick={() => onBackgroundDoubleClick && onBackgroundDoubleClick()}
        >
          {/* Hour markers */}
          <div
            className="flex justify-between text-sm text-gray-400 mb-4 px-2 min-w-full"
          >
            {hours.filter((_, i) => i % hourStep === 0).map((hour) => (
              <span key={hour} className="font-mono">
                {fmtHour(hour)}
              </span>
            ))}
          </div>

          {/* Timeline background */}
          <div
            ref={gridRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            className="relative bg-gray-50 rounded-xl border border-gray-200 min-h-[360px] select-none"
            style={{ minHeight: `${dynamicMinHeight}px` }}
          >
            {/* Selection overlay */}
            {isSelecting && selection && (
              <div
                className="absolute top-0 h-full bg-zirple-300/30 pointer-events-none"
                style={{
                  left: `${Math.min(selection.start, selection.end) - (gridRef.current?.getBoundingClientRect().left || 0)}px`,
                  width: `${Math.abs(selection.end - selection.start)}px`,
                }}
              />
            )}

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
                const rowIndex = selectedDayShifts.indexOf(shift);
                const shiftTopPercent = getShiftTop(rowIndex, totalStackLevels);
                const isNarrow = isShiftNarrow(shift.duration);
                const isNearBottom = parseInt(shiftTopPercent) > 60;

                return (
                  <motion.div
                    key={shift.id}
                    className={`shift-item absolute rounded-lg shadow-md cursor-pointer transform transition-all duration-200 hover:scale-105 hover:shadow-lg border-2 ${
                      shift.isAssigned 
                        ? shift.employees[0]?.color + ' border-transparent' 
                        : 'bg-gray-200 border-gray-300 border-dashed'
                    }`}
                    style={{
                      ...getShiftPosition(shift.startTime, shift.duration, rowIndex),
                      top: shiftTopPercent,
                      height: getShiftHeight(rowIndex, totalStackLevels),
                      zIndex: hoveredShift === shift.id ? 10 : (rowIndex + 1),
                    }}
                    drag="x"
                    dragMomentum={false}
                    onDragEnd={(e, info) => {
                      if (!gridRef.current) return;
                      const rect = gridRef.current.getBoundingClientRect();
                      const hourDelta = (info.offset.x / rect.width) * TOTAL_HOURS;
                      if (Math.abs(hourDelta) < 0.25) return; // ignore tiny drags <15min
                      const snap = (h:number)=> Math.round(h*2)/2;
                      const newStart = snap(shift.startTime + hourDelta);
                      let newStartClamped = Math.max(HOURS_START, Math.min(newStart, HOURS_END - shift.duration));
                      const newEnd = newStartClamped + shift.duration;

                      // Build ISO strings
                      const dayIdx = daysOfWeek.indexOf(selectedDay);
                      const baseDate = weekDates[dayIdx] ?? new Date();
                      const dateISO = baseDate.toISOString().substring(0,10);
                      const toISO = (decimal:number)=> {
                        const h = Math.floor(decimal);
                        const m = decimal%1===0?0:30;
                        const hh = String(h).padStart(2,'0');
                        const mm = m===0?"00":"30";
                        return `${dateISO}T${hh}:${mm}:00.000Z`;
                      };

                      updateShift(shift.id, {
                        start_time: toISO(newStartClamped),
                        end_time: toISO(newEnd),
                      });
                    }}
                    onMouseEnter={() => setHoveredShift(shift.id)}
                    onMouseLeave={() => setHoveredShift(null)}
                    onClick={() => onShiftClick && onShiftClick(shift.originalShift || shift)}
                    onPointerDown={(e)=> { pointerOnShift.current = true; e.stopPropagation(); }}
                    onPointerUp={() => { pointerOnShift.current = false; }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      if (confirm('Delete this shift?')) {
                        deleteShift(shift.id);
                      }
                    }}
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
                          {shift.isAssigned && (
                            <p className="text-xs opacity-90 font-medium truncate">
                              {shift.employees[0]?.name.split(' ')[0]}
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    {/* Hover tooltip */}
                    {hoveredShift === shift.id && (
                      <div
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
                          {Object.keys(employees).length > 0 && (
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
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {/* Empty state */}
            {selectedDayShifts.length === 0 && (
              <div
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
              </div>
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
