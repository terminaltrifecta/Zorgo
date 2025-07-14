/**
 * Refactored Shift Management Dashboard
 * Professional, accessible, and maintainable dashboard architecture
 */
"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Calendar,
  Clock,
  Settings,
  ChevronLeft,
  ChevronRight,
  Briefcase,
  UserPlus,
  Plus,
  BarChart3,
  AlertCircle,
  CheckCircle,
  Calendar as CalendarIcon
} from 'lucide-react';

// Import new components
import { DashboardMetrics } from './dashboard-metrics';
import { TeamManagement } from './team-management';
import { ShiftTimeline } from './shift-timeline';

// Store and types
import useShiftManagerStore from '@/stores/shift-manager-store';
import type { Employee, CreateEmployeeForm, CreateShiftForm, AssignEmployeeForm } from '@/interface';

// Container animation variants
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

/**
 * Enhanced Calendar Component with better month navigation
 */
const EnhancedCalendar = React.memo(() => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  
  const generateCalendarDays = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0).getDate();
    const firstDayOfWeek = firstDay.getDay();
    
    const days: (number | null)[][] = [];
    let currentWeek: (number | null)[] = [];
    
    // Add empty cells for days before the first day of month
    for (let i = 0; i < firstDayOfWeek; i++) {
      currentWeek.push(null);
    }
    
    // Add all days of the month
    for (let day = 1; day <= lastDay; day++) {
      currentWeek.push(day);
      if (currentWeek.length === 7) {
        days.push(currentWeek);
        currentWeek = [];
      }
    }
    
    // Add empty cells for remaining days
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) {
        currentWeek.push(null);
      }
      days.push(currentWeek);
    }
    
    return days;
  };
  
  const calendarDays = generateCalendarDays(currentDate);
  const currentMonthName = currentDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  
  const today = new Date();
  const isToday = (day: number | null) => {
    if (!day) return false;
    return (
      day === today.getDate() &&
      currentDate.getMonth() === today.getMonth() &&
      currentDate.getFullYear() === today.getFullYear()
    );
  };
  
  const isSelected = (day: number | null) => {
    if (!day) return false;
    return (
      day === selectedDate.getDate() &&
      currentDate.getMonth() === selectedDate.getMonth() &&
      currentDate.getFullYear() === selectedDate.getFullYear()
    );
  };
  
  const handlePreviousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };
  
  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };
  
  const handleDateSelect = (day: number) => {
    setSelectedDate(new Date(currentDate.getFullYear(), currentDate.getMonth(), day));
  };
  
  return (
    <Card className="bg-white border border-gray-200 shadow-sm h-full flex flex-col">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xl text-gray-900 flex items-center gap-2">
            <CalendarIcon className="w-5 h-5" />
            Shift Calendar
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handlePreviousMonth}
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <div className="font-semibold text-gray-900 min-w-[140px] text-center">
              {currentMonthName}
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleNextMonth}
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-4 flex-1">
        <div className="max-w-md mx-auto">
          <div className="grid grid-cols-7 gap-1 mb-4">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, index) => (
              <div
                key={`day-header-${index}`}
                className="text-center text-sm font-semibold text-gray-700 py-2"
              >
                {day}
              </div>
            ))}
          </div>
          
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.flat().map((day, index) => (
              <div
                key={`calendar-day-${index}`}
                className="aspect-square flex items-center justify-center"
              >
                {day && (
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`
                      w-10 h-10 rounded-full text-sm font-medium transition-all
                      ${isSelected(day) 
                        ? 'bg-violet-600 text-white shadow-md' 
                        : isToday(day)
                          ? 'bg-gray-100 text-gray-900 ring-2 ring-gray-300'
                          : 'text-gray-700 hover:bg-gray-100'
                      }
                    `}
                    onClick={() => handleDateSelect(day)}
                    aria-label={`Select ${day} ${currentMonthName}`}
                  >
                    {day}
                  </motion.button>
                )}
              </div>
            ))}
          </div>
          
          {/* Calendar Summary */}
          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
            <div className="text-sm text-gray-600 mb-2">
              <strong>
                {selectedDate.toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  month: 'long', 
                  day: 'numeric' 
                })}
              </strong>
            </div>
            <div className="flex items-center gap-4 text-xs text-gray-500">
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                <span>0 scheduled</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span>6 online</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                <span>$0 cost</span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

EnhancedCalendar.displayName = 'EnhancedCalendar';

/**
 * Main Dashboard Component
 */
export default function RefactoredDashboard() {
  // Store state
  const {
    shifts,
    employees,
    locations,
    shiftStatuses,
    ui,
    workPeriods,
    employeeRoles,
    createEmployee,
    createShift,
    assignEmployee,
    refetch,
    init,
    cleanup,
  } = useShiftManagerStore();
  
  // Local state for UI management
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | undefined>();
  const [isInitialized, setIsInitialized] = useState(false);
  
  // Initialize store on mount
  useEffect(() => {
    const initializeStore = async () => {
      try {
        const dateISO: string = new Date().toISOString().substring(0, 10);
        await init(null, dateISO);
        setIsInitialized(true);
      } catch (error) {
        console.error('Failed to initialize dashboard:', error);
      }
    };
    
    if (!isInitialized) {
      initializeStore();
    }
    
    return () => {
      cleanup();
    };
  }, [init, cleanup, isInitialized]);
  
  // Form handlers with proper type safety
  const handleCreateEmployee = async (employeeData: CreateEmployeeForm) => {
    try {
      await createEmployee(employeeData);
      await refetch();
    } catch (error) {
      console.error('Failed to create employee:', error);
    }
  };
  
  const handleCreateShift = async (shiftData: CreateShiftForm) => {
    try {
      const newShift = await createShift(shiftData);
      
      // If an employee is assigned, assign them to the shift
      if (shiftData.assignedEmployeeId) {
        await assignEmployee({
          shiftId: newShift.shift_id,
          employeeId: shiftData.assignedEmployeeId,
          statusId: 1, // Default to "scheduled" status
          isActive: true,
        });
      }
      
      await refetch();
    } catch (error) {
      console.error('Failed to create shift:', error);
    }
  };
  
  /* ----------------------------------------------------------
   * Utilities for inline-grid shift creation (click-drag)
   * -------------------------------------------------------- */
  const hoursToTime = (h: number): string => {
    const hrs = Math.floor(h);
    const mins = Math.round((h - hrs) * 60);
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  };

  const handleGridCreateShift = async ({
    dateISO,
    startHour,
    endHour,
  }: {
    dateISO: string;
    startHour: number;
    endHour: number;
  }) => {
    try {
      if (!ui.selectedWorkPeriodId) {
        console.error('Cannot create shift – no active work period.');
        return;
      }

      // Temporarily choose the first available role; if none, abort and warn
      const firstRoleKey = Object.keys(employeeRoles)[0];
      if (!firstRoleKey) {
        console.warn('No roles available — cannot auto-create shift.');
        return;
      }
      const roleId = Number(firstRoleKey);

      await handleCreateShift({
        workPeriodId: ui.selectedWorkPeriodId,
        roleId,
        date: dateISO,
        startTime: hoursToTime(startHour),
        endTime: hoursToTime(endHour),
      });
    } catch (err) {
      console.error('Failed grid-create shift', err);
    }
  };
  
  // Action handlers
  const handleMetricClick = {
    activeShifts: () => setActiveTab('schedule'),
    staffOnline: () => setActiveTab('team'),
    laborCost: () => setActiveTab('analytics'),
  };
  
  const handleTeamActions = {
    onAddEmployee: () => {
      // This would open a modal or navigate to add employee form
      console.log('Add employee clicked');
    },
    onEditEmployee: (employee: Employee) => {
      console.log('Edit employee:', employee);
    },
    onDeleteEmployee: (employee: Employee) => {
      console.log('Delete employee:', employee);
    },
    onScheduleEmployee: (employee: Employee) => {
      setSelectedEmployee(employee);
      setActiveTab('schedule');
    },
    onViewEmployee: (employee: Employee) => {
      setSelectedEmployee(employee);
    },
  };
  
  if (!isInitialized) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600 mx-auto mb-4"></div>
          <div className="text-gray-600">Loading dashboard...</div>
        </div>
      </div>
    );
  }
  
  return (
    <div className="space-y-6">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        {/* Dashboard Header */}
        <motion.div variants={itemVariants} className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Shift Management</h1>
            <p className="text-gray-600">
              Manage your team's schedules and track performance
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="gap-1">
              <CheckCircle className="w-3 h-3 text-green-500" />
              Live Schedule
            </Badge>
            <Button variant="outline" size="sm" className="gap-2">
              <Settings className="w-4 h-4" />
              Settings
            </Button>
          </div>
        </motion.div>
        
        {/* Metrics Dashboard */}
        <motion.div variants={itemVariants}>
          <DashboardMetrics
            shifts={shifts}
            employees={employees}
            ui={ui}
            onMetricClick={handleMetricClick}
          />
        </motion.div>
        
        {/* Main Content Tabs */}
        <motion.div variants={itemVariants}>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="overview" className="gap-2">
                <BarChart3 className="w-4 h-4" />
                Overview
              </TabsTrigger>
              <TabsTrigger value="schedule" className="gap-2">
                <Calendar className="w-4 h-4" />
                Schedule
              </TabsTrigger>
              <TabsTrigger value="team" className="gap-2">
                <UserPlus className="w-4 h-4" />
                Team
              </TabsTrigger>
              <TabsTrigger value="analytics" className="gap-2">
                <BarChart3 className="w-4 h-4" />
                Analytics
              </TabsTrigger>
            </TabsList>
            
            <div className="mt-6">
              <TabsContent value="overview" className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <ShiftTimeline 
                    filteredShifts={shifts}
                    selectedWorkPeriodId={ui.selectedWorkPeriodId}
                    workPeriods={workPeriods}
                    onWorkPeriodChange={async (workPeriodId) => {
                      // Handle work period change
                      console.log('Work period changed:', workPeriodId);
                    }}
                    onCreateShift={handleGridCreateShift}
                  />
                  <EnhancedCalendar />
                </div>
              </TabsContent>
              
              <TabsContent value="schedule" className="space-y-6">
                <div className="grid grid-cols-1 gap-6">
                  <ShiftTimeline 
                    filteredShifts={shifts}
                    selectedWorkPeriodId={ui.selectedWorkPeriodId}
                    workPeriods={workPeriods}
                    onWorkPeriodChange={async (workPeriodId) => {
                      // Handle work period change
                      console.log('Work period changed:', workPeriodId);
                    }}
                    onCreateShift={handleGridCreateShift}
                  />
                  
                  <div className="flex justify-end">
                    <Button className="gap-2 bg-violet-600 hover:bg-violet-700">
                      <Plus className="w-4 h-4" />
                      Create Shift
                    </Button>
                  </div>
                </div>
              </TabsContent>
              
              <TabsContent value="team" className="space-y-6">
                <TeamManagement
                  employees={employees}
                  employeeRoles={employeeRoles}
                  shifts={shifts}
                  isLoading={ui.loading}
                  error={ui.error}
                  actions={handleTeamActions}
                  selectedEmployee={selectedEmployee}
                  onSelectEmployee={setSelectedEmployee}
                />
              </TabsContent>
              
              <TabsContent value="analytics" className="space-y-6">
                <Card>
                  <CardContent className="p-6">
                    <div className="text-center py-12">
                      <BarChart3 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                      <div className="text-gray-500 font-medium">Analytics Dashboard</div>
                      <div className="text-gray-400 text-sm">
                        Advanced analytics and reporting features coming soon
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </div>
          </Tabs>
        </motion.div>
      </motion.div>
    </div>
  );
} 