/**
 * TeamManagement Component
 * Professional team member management with search, filtering, and actions
 */
"use client";

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { EmployeeCard } from '@/components/ui/employee-card';
import { 
  Users, 
  Search, 
  Filter, 
  Plus,
  UserPlus,
  Grid3X3,
  List,
  ChevronDown
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { 
  Employee, 
  EmployeeRole, 
  ShiftWithDetails 
} from '@/interface';

export interface TeamManagementProps {
  /**
   * All employees data
   */
  employees: Record<number, Employee>;
  
  /**
   * Employee roles data
   */
  employeeRoles: Record<number, EmployeeRole>;
  
  /**
   * Current shifts for status calculation
   */
  shifts: Record<number, ShiftWithDetails>;
  
  /**
   * Loading state
   */
  isLoading?: boolean;
  
  /**
   * Error state
   */
  error?: string | null;
  
  /**
   * Actions for employee management
   */
  actions?: {
    onAddEmployee?: () => void;
    onEditEmployee?: (employee: Employee) => void;
    onDeleteEmployee?: (employee: Employee) => void;
    onScheduleEmployee?: (employee: Employee) => void;
    onViewEmployee?: (employee: Employee) => void;
  };
  
  /**
   * Optional selected employee for external state management
   */
  selectedEmployee?: Employee;
  
  /**
   * Selection handler
   */
  onSelectEmployee?: (employee: Employee) => void;
  
  /**
   * Compact view mode
   */
  compact?: boolean;
  
  /**
   * Test ID for testing
   */
  'data-testid'?: string;
}

type ViewMode = 'grid' | 'list';
type FilterStatus = 'all' | 'available' | 'busy' | 'offline';
type SortOption = 'name' | 'role' | 'status' | 'payRate';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

export const TeamManagement = React.memo<TeamManagementProps>(({
  employees,
  employeeRoles,
  shifts,
  isLoading = false,
  error = null,
  actions,
  selectedEmployee,
  onSelectEmployee,
  compact = false,
  'data-testid': testId,
}) => {
  // Local state for UI controls
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterRole, setFilterRole] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('name');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [showFilters, setShowFilters] = useState(false);
  
  // Get employee status based on current shifts
  const getEmployeeStatus = (employeeId: number): 'available' | 'busy' | 'offline' => {
    const now = new Date();
    const activeShift = Object.values(shifts).find(shift => {
      const isCurrentShift = now >= new Date(shift.start_time) && now <= new Date(shift.end_time);
      const isAssigned = shift.assignments.some(assignment => assignment.employee_id === employeeId);
      return isCurrentShift && isAssigned;
    });
    
    if (activeShift) return 'busy';
    // For now, we'll consider non-busy employees as available
    // In a real app, this would be based on actual availability data
    return 'available';
  };
  
  // Get employee's current shift info
  const getCurrentShift = (employeeId: number) => {
    const now = new Date();
    const activeShift = Object.values(shifts).find(shift => {
      const isCurrentShift = now >= new Date(shift.start_time) && now <= new Date(shift.end_time);
      const isAssigned = shift.assignments.some(assignment => assignment.employee_id === employeeId);
      return isCurrentShift && isAssigned;
    });
    
    if (!activeShift) return undefined;
    
    return {
      startTime: new Date(activeShift.start_time).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }),
      endTime: new Date(activeShift.end_time).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }),
      role: activeShift.role?.role_name || 'Unknown Role',
    };
  };
  
  // Filter and sort employees
  const filteredAndSortedEmployees = useMemo(() => {
    let filtered = Object.values(employees);
    
    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(employee => 
        employee.first_name.toLowerCase().includes(query) ||
        employee.last_name.toLowerCase().includes(query) ||
        (employee.display_name && employee.display_name.toLowerCase().includes(query))
      );
    }
    
    // Apply status filter
    if (filterStatus !== 'all') {
      filtered = filtered.filter(employee => 
        getEmployeeStatus(employee.employee_id) === filterStatus
      );
    }
    
    // Apply role filter
    if (filterRole !== 'all') {
      // Note: This would need proper role assignment data in a real implementation
      filtered = filtered.filter(() => true); // Placeholder
    }
    
    // Apply sorting
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`);
        case 'payRate':
          return (b.pay_rate || 0) - (a.pay_rate || 0);
        case 'status':
          const statusA = getEmployeeStatus(a.employee_id);
          const statusB = getEmployeeStatus(b.employee_id);
          return statusA.localeCompare(statusB);
        default:
          return 0;
      }
    });
    
    return filtered;
  }, [employees, searchQuery, filterStatus, filterRole, sortBy, shifts]);
  
  // Status statistics
  const statusStats = useMemo(() => {
    const stats = { available: 0, busy: 0, offline: 0 };
    Object.values(employees).forEach(employee => {
      const status = getEmployeeStatus(employee.employee_id);
      stats[status]++;
    });
    return stats;
  }, [employees, shifts]);
  
  if (error) {
    return (
      <Card className="bg-red-50 border-red-200">
        <CardContent className="p-6 text-center">
          <div className="text-red-600 font-medium">Error loading team data</div>
          <div className="text-red-500 text-sm mt-1">{error}</div>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card className="bg-white border border-gray-200 shadow-sm" data-testid={testId}>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <CardTitle className="text-xl text-gray-900">Team Management</CardTitle>
              <div className="text-sm text-gray-500 mt-1">
                Manage your team members and their assignments
              </div>
            </div>
          </div>
          
          {actions?.onAddEmployee && (
            <Button
              onClick={actions.onAddEmployee}
              className="bg-green-600 hover:bg-green-700 text-white gap-2"
              disabled={isLoading}
            >
              <UserPlus className="w-4 h-4" />
              Add Employee
            </Button>
          )}
        </div>
        
        {/* Status Overview */}
        <div className="flex items-center gap-4 mt-4">
          <div className="text-sm text-gray-600">Team Status:</div>
          <div className="flex items-center gap-3">
            <Badge variant="default" className="gap-1">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              {statusStats.available} Available
            </Badge>
            <Badge variant="secondary" className="gap-1">
              <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
              {statusStats.busy} On Shift
            </Badge>
            <Badge variant="outline" className="gap-1">
              <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
              {statusStats.offline} Offline
            </Badge>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="p-4 pt-0">
        {/* Search and Filters */}
        <div className="space-y-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search employees..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            
            <Button
              variant="outline"
              onClick={() => setShowFilters(!showFilters)}
              className="gap-2"
            >
              <Filter className="w-4 h-4" />
              Filters
              <ChevronDown className={cn("w-4 h-4 transition-transform", showFilters && "rotate-180")} />
            </Button>
            
            <div className="flex items-center gap-1 border rounded-md p-1">
              <Button
                variant={viewMode === 'grid' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('grid')}
                className="p-2"
              >
                <Grid3X3 className="w-4 h-4" />
              </Button>
              <Button
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('list')}
                className="p-2"
              >
                <List className="w-4 h-4" />
              </Button>
            </div>
          </div>
          
          {/* Advanced Filters */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg"
              >
                <Select value={filterStatus} onValueChange={(value: FilterStatus) => setFilterStatus(value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="available">Available</SelectItem>
                    <SelectItem value="busy">On Shift</SelectItem>
                    <SelectItem value="offline">Offline</SelectItem>
                  </SelectContent>
                </Select>
                
                <Select value={filterRole} onValueChange={setFilterRole}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filter by role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    {Object.values(employeeRoles).map(role => (
                      <SelectItem key={role.role_id} value={role.role_id.toString()}>
                        {role.role_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                
                <Select value={sortBy} onValueChange={(value: SortOption) => setSortBy(value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name">Name</SelectItem>
                    <SelectItem value="role">Role</SelectItem>
                    <SelectItem value="status">Status</SelectItem>
                    <SelectItem value="payRate">Pay Rate</SelectItem>
                  </SelectContent>
                </Select>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        
        {/* Employee List/Grid */}
        {isLoading ? (
          <div className={cn(
            "gap-4",
            viewMode === 'grid' ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3" : "space-y-3"
          )}>
            {[1, 2, 3, 4, 5, 6].map(i => (
              <EmployeeCard
                key={i}
                employee={{} as Employee}
                isLoading={true}
                compact={viewMode === 'list' || compact}
              />
            ))}
          </div>
        ) : filteredAndSortedEmployees.length === 0 ? (
          <div className="text-center py-12">
            <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <div className="text-gray-500 font-medium">No employees found</div>
            <div className="text-gray-400 text-sm">
              {searchQuery ? 'Try adjusting your search or filters' : 'Add your first team member to get started'}
            </div>
          </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className={cn(
              "gap-4",
              viewMode === 'grid' ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3" : "space-y-3"
            )}
          >
            {filteredAndSortedEmployees.map(employee => (
              <motion.div key={employee.employee_id} variants={itemVariants}>
                <EmployeeCard
                  employee={employee}
                  role={employeeRoles[1]} // This would need proper role assignment lookup
                  status={getEmployeeStatus(employee.employee_id)}
                  currentShift={getCurrentShift(employee.employee_id)}
                  isSelected={selectedEmployee?.employee_id === employee.employee_id}
                  onSelect={onSelectEmployee}
                  actions={actions}
                  compact={viewMode === 'list' || compact}
                  data-testid={`employee-card-${employee.employee_id}`}
                />
              </motion.div>
            ))}
          </motion.div>
        )}
      </CardContent>
    </Card>
  );
});

TeamManagement.displayName = 'TeamManagement';

export default TeamManagement; 