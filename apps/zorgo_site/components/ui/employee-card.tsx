/**
 * EmployeeCard Component
 * Professional employee display with status indicators, role badges, and actions
 */
"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { 
  MoreVertical, 
  Edit2, 
  Trash2, 
  Phone, 
  DollarSign,
  Clock,
  AlertCircle,
  CheckCircle,
  User
} from 'lucide-react';
import type { Employee, EmployeeRole } from '@/interface';

export interface EmployeeCardProps {
  /**
   * Employee data
   */
  employee: Employee;
  
  /**
   * Employee's primary role
   */
  role?: EmployeeRole;
  
  /**
   * Current availability status
   */
  status?: 'available' | 'busy' | 'offline' | 'scheduled';
  
  /**
   * Current shift information
   */
  currentShift?: {
    startTime: string;
    endTime: string;
    role: string;
  };
  
  /**
   * Show additional details
   */
  showDetails?: boolean;
  
  /**
   * Actions available for this employee
   */
  actions?: {
    onEdit?: (employee: Employee) => void;
    onDelete?: (employee: Employee) => void;
    onSchedule?: (employee: Employee) => void;
    onViewDetails?: (employee: Employee) => void;
  };
  
  /**
   * Loading state
   */
  isLoading?: boolean;
  
  /**
   * Selection state
   */
  isSelected?: boolean;
  
  /**
   * Click handler for selection
   */
  onSelect?: (employee: Employee) => void;
  
  /**
   * Additional CSS classes
   */
  className?: string;
  
  /**
   * Compact display mode
   */
  compact?: boolean;
  
  /**
   * Test ID for testing
   */
  'data-testid'?: string;
}

const statusConfig = {
  available: {
    color: 'bg-green-500',
    label: 'Available',
    icon: CheckCircle,
    textColor: 'text-green-700',
    badgeVariant: 'default' as const,
  },
  busy: {
    color: 'bg-yellow-500',
    label: 'On Shift',
    icon: Clock,
    textColor: 'text-yellow-700',
    badgeVariant: 'secondary' as const,
  },
  offline: {
    color: 'bg-gray-400',
    label: 'Offline',
    icon: AlertCircle,
    textColor: 'text-gray-500',
    badgeVariant: 'outline' as const,
  },
  scheduled: {
    color: 'bg-blue-500',
    label: 'Scheduled',
    icon: Clock,
    textColor: 'text-blue-700',
    badgeVariant: 'secondary' as const,
  },
};

// Employee colors for consistent avatar backgrounds
const avatarColors = [
  'bg-red-500',
  'bg-blue-500',
  'bg-green-500',
  'bg-yellow-500',
  'bg-purple-500',
  'bg-pink-500',
  'bg-indigo-500',
  'bg-teal-500',
  'bg-orange-500',
  'bg-cyan-500',
];

const getEmployeeColor = (employeeId: number): string => {
  return avatarColors[employeeId % avatarColors.length];
};

const getEmployeeInitials = (firstName: string, lastName: string): string => {
  return `${firstName.charAt(0).toUpperCase()}${lastName.charAt(0).toUpperCase()}`;
};

const formatPhoneNumber = (phone: number): string => {
  const phoneStr = phone.toString();
  if (phoneStr.length === 10) {
    return `(${phoneStr.slice(0, 3)}) ${phoneStr.slice(3, 6)}-${phoneStr.slice(6)}`;
  }
  return phoneStr;
};

const formatPayRate = (payRate: number): string => {
  return `$${payRate}/hr`;
};

const EmployeeCardSkeleton = ({ compact = false }: { compact?: boolean }) => (
  <Card className="animate-pulse">
    <CardContent className={cn("p-4", compact && "p-3")}>
      <div className="flex items-center gap-3">
        <div className={cn(
          "rounded-full bg-gray-200",
          compact ? "w-8 h-8" : "w-12 h-12"
        )}></div>
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-gray-200 rounded w-32"></div>
          <div className="h-3 bg-gray-200 rounded w-20"></div>
        </div>
        <div className="w-8 h-8 bg-gray-200 rounded"></div>
      </div>
    </CardContent>
  </Card>
);

export const EmployeeCard = React.memo<EmployeeCardProps>(({
  employee,
  role,
  status = 'offline',
  currentShift,
  showDetails = false,
  actions,
  isLoading = false,
  isSelected = false,
  onSelect,
  className,
  compact = false,
  'data-testid': testId,
}) => {
  const statusInfo = statusConfig[status];
  const StatusIcon = statusInfo.icon;
  const avatarColor = getEmployeeColor(employee.employee_id);
  const initials = getEmployeeInitials(employee.first_name, employee.last_name);
  const fullName = `${employee.first_name} ${employee.last_name}`;
  const displayName = employee.display_name || fullName;
  
  if (isLoading) {
    return <EmployeeCardSkeleton compact={compact} />;
  }
  
  const handleCardClick = () => {
    if (onSelect) {
      onSelect(employee);
    }
  };
  
  const cardContent = (
    <CardContent className={cn("p-4", compact && "p-3")}>
      <div className="flex items-center gap-3">
        {/* Avatar with Status Indicator */}
        <div className="relative flex-shrink-0">
          <Avatar className={cn(compact ? "w-8 h-8" : "w-12 h-12")}>
            <AvatarFallback className={cn("text-white font-medium", avatarColor)}>
              {initials}
            </AvatarFallback>
          </Avatar>
          
          {/* Status Indicator */}
          <div className={cn(
            "absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-white",
            statusInfo.color,
            compact ? "w-3 h-3" : "w-4 h-4"
          )} />
        </div>
        
        {/* Employee Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className={cn(
              "font-medium text-gray-900 truncate",
              compact ? "text-sm" : "text-base"
            )}>
              {displayName}
            </h3>
            
            {role && (
              <Badge variant="outline" className="text-xs flex-shrink-0">
                {role.role_name}
              </Badge>
            )}
          </div>
          
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <Badge variant={statusInfo.badgeVariant} className="text-xs">
              <StatusIcon className="w-3 h-3 mr-1" />
              {statusInfo.label}
            </Badge>
            
            {employee.pay_rate && !compact && (
              <div className="flex items-center gap-1">
                <DollarSign className="w-3 h-3" />
                <span>{formatPayRate(employee.pay_rate)}</span>
              </div>
            )}
          </div>
          
          {/* Current Shift Info */}
          {currentShift && !compact && (
            <div className="mt-2 text-xs text-gray-600">
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>
                  {currentShift.startTime} - {currentShift.endTime} • {currentShift.role}
                </span>
              </div>
            </div>
          )}
          
          {/* Detailed Info */}
          {showDetails && !compact && (
            <div className="mt-2 space-y-1 text-xs text-gray-600">
              {employee.phone_number && (
                <div className="flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  <span>{formatPhoneNumber(employee.phone_number)}</span>
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* Actions Menu */}
        {actions && Object.keys(actions).length > 0 && (
          <div className="flex-shrink-0">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-8 w-8 p-0 hover:bg-gray-100"
                  aria-label={`Actions for ${fullName}`}
                >
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {actions.onViewDetails && (
                  <DropdownMenuItem
                    onClick={() => actions.onViewDetails?.(employee)}
                    className="cursor-pointer"
                  >
                    <User className="w-4 h-4 mr-2" />
                    View Details
                  </DropdownMenuItem>
                )}
                
                {actions.onSchedule && (
                  <DropdownMenuItem
                    onClick={() => actions.onSchedule?.(employee)}
                    className="cursor-pointer"
                  >
                    <Clock className="w-4 h-4 mr-2" />
                    Schedule Shift
                  </DropdownMenuItem>
                )}
                
                {actions.onEdit && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => actions.onEdit?.(employee)}
                      className="cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4 mr-2" />
                      Edit Employee
                    </DropdownMenuItem>
                  </>
                )}
                
                {actions.onDelete && (
                  <DropdownMenuItem
                    onClick={() => actions.onDelete?.(employee)}
                    className="cursor-pointer text-red-600 focus:text-red-600"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete Employee
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
    </CardContent>
  );
  
  const cardElement = (
    <Card
      className={cn(
        "transition-all duration-200 hover:shadow-md",
        isSelected && "ring-2 ring-violet-500 ring-offset-2",
        onSelect && "cursor-pointer",
        className
      )}
      onClick={handleCardClick}
      data-testid={testId}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={onSelect ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleCardClick();
        }
      } : undefined}
    >
      {cardContent}
    </Card>
  );
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.2 }}
    >
      {cardElement}
    </motion.div>
  );
});

EmployeeCard.displayName = 'EmployeeCard';

export default EmployeeCard; 