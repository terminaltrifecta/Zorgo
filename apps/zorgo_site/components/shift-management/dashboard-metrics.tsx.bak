/**
 * DashboardMetrics Component - Enhanced 2-Column Layout
 * Optimized metrics dashboard with Staff Online widget removed
 */
"use client";

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { MetricCard } from '@/components/ui/metric-card';
import { 
  Calendar, 
  BarChart3, 
  TrendingUp, 
  DollarSign,
  Clock,
  Users
} from 'lucide-react';
import type { 
  ShiftWithDetails, 
  Employee, 
  ShiftsUIState 
} from '@/interface';

export interface DashboardMetricsProps {
  /**
   * All shifts data
   */
  shifts: Record<number, ShiftWithDetails>;
  
  /**
   * All employees data
   */
  employees: Record<number, Employee>;
  
  /**
   * UI state for loading/error states
   */
  ui: ShiftsUIState;
  
  /**
   * Optional click handlers for interactive metrics
   */
  onMetricClick?: {
    activeShifts?: () => void;
    laborCost?: () => void;
    scheduleEfficiency?: () => void;
  };
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

export const DashboardMetrics = React.memo<DashboardMetricsProps>(({
  shifts,
  employees,
  ui,
  onMetricClick,
}) => {
  // Enhanced metrics with better business intelligence
  const metrics = useMemo(() => {
    try {
      const shiftsArray = Object.values(shifts);
      const employeesArray = Object.values(employees);
      
      // Active shifts calculation with enhanced logic
      const now = new Date();
      const activeShifts = shiftsArray.filter(shift => {
        const startTime = new Date(shift.start_time);
        const endTime = new Date(shift.end_time);
        return now >= startTime && now <= endTime && shift.assignments.length > 0;
      });
      
      // Enhanced labor cost calculation with overtime detection
      const laborMetrics = activeShifts.reduce((acc, shift) => {
        const duration = (new Date(shift.end_time).getTime() - new Date(shift.start_time).getTime()) / (1000 * 60 * 60);
        const regularHours = Math.min(duration, 8); // Standard 8-hour day
        const overtimeHours = Math.max(0, duration - 8);
        
        const shiftCost = shift.assignments.reduce((shiftTotal, assignment) => {
          const employee = employees[assignment.employee_id];
          const payRate = employee?.pay_rate || 0;
          const regularCost = payRate * regularHours;
          const overtimeCost = payRate * 1.5 * overtimeHours; // 1.5x overtime rate
          return shiftTotal + regularCost + overtimeCost;
        }, 0);
        
        return {
          totalCost: acc.totalCost + shiftCost,
          totalHours: acc.totalHours + duration,
          overtimeHours: acc.overtimeHours + overtimeHours,
          regularHours: acc.regularHours + regularHours,
        };
      }, { totalCost: 0, totalHours: 0, overtimeHours: 0, regularHours: 0 });
      
      // Schedule efficiency calculation
      const totalScheduledShifts = shiftsArray.length;
      const assignedShifts = shiftsArray.filter(shift => shift.assignments.length > 0).length;
      const scheduleEfficiency = totalScheduledShifts > 0 ? (assignedShifts / totalScheduledShifts) * 100 : 0;
      
      // Staff utilization metrics
      const activeEmployees = new Set(
        activeShifts.flatMap(shift => 
          shift.assignments.map(assignment => assignment.employee_id)
        )
      ).size;
      
      return {
        activeShiftsCount: activeShifts.length,
        totalEmployees: employeesArray.length,
        activeEmployees,
        laborCost: laborMetrics.totalCost,
        totalHours: laborMetrics.totalHours,
        overtimeHours: laborMetrics.overtimeHours,
        scheduleEfficiency,
        // Trend data (would come from historical analysis)
        previousActiveShifts: 0,
        previousLaborCost: 0,
        previousEfficiency: 0,
      };
    } catch (error) {
      console.error('Error calculating dashboard metrics:', error);
      return {
        activeShiftsCount: 0,
        totalEmployees: 0,
        activeEmployees: 0,
        laborCost: 0,
        totalHours: 0,
        overtimeHours: 0,
        scheduleEfficiency: 0,
        previousActiveShifts: 0,
        previousLaborCost: 0,
        previousEfficiency: 0,
      };
    }
  }, [shifts, employees]);
  
  // Calculate trends for visual indicators
  const trends = useMemo(() => {
    const shiftsChange = metrics.activeShiftsCount - metrics.previousActiveShifts;
    const laborChange = metrics.laborCost - metrics.previousLaborCost;
    const efficiencyChange = metrics.scheduleEfficiency - metrics.previousEfficiency;
    
    return {
      activeShifts: {
        direction: shiftsChange > 0 ? 'up' : shiftsChange < 0 ? 'down' : 'neutral',
        value: shiftsChange !== 0 ? `${Math.abs(shiftsChange)}` : undefined,
        label: 'vs yesterday'
      } as const,
      laborCost: {
        direction: laborChange > 0 ? 'up' : laborChange < 0 ? 'down' : 'neutral',
        value: laborChange !== 0 ? `$${Math.abs(laborChange).toFixed(0)}` : undefined,
        label: 'vs yesterday'
      } as const,
      efficiency: {
        direction: efficiencyChange > 0 ? 'up' : efficiencyChange < 0 ? 'down' : 'neutral',
        value: efficiencyChange !== 0 ? `${Math.abs(efficiencyChange).toFixed(1)}%` : undefined,
        label: 'vs yesterday'
      } as const
    };
  }, [metrics]);
  
  // Enhanced budget status with overtime awareness
  const budgetStatus = useMemo(() => {
    const budgetLimit = 1000; // This would come from settings/config
    const budgetRatio = metrics.laborCost / budgetLimit;
    const hasOvertime = metrics.overtimeHours > 0;
    
    if (hasOvertime && budgetRatio > 0.9) {
      return { status: 'critical', message: 'Over budget with overtime' };
    } else if (budgetRatio > 1.0) {
      return { status: 'critical', message: 'Over budget' };
    } else if (budgetRatio > 0.8) {
      return { status: 'warning', message: 'Near budget limit' };
    } else {
      return { status: 'good', message: 'Within budget' };
    }
  }, [metrics.laborCost, metrics.overtimeHours]);
  
  // Schedule efficiency status
  const efficiencyStatus = useMemo(() => {
    if (metrics.scheduleEfficiency >= 95) {
      return { status: 'good', message: 'Excellent coverage' };
    } else if (metrics.scheduleEfficiency >= 80) {
      return { status: 'warning', message: 'Good coverage' };
    } else {
      return { status: 'critical', message: 'Poor coverage' };
    }
  }, [metrics.scheduleEfficiency]);
  
  if (ui.error) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {[1, 2].map((i) => (
          <MetricCard
            key={i}
            value="--"
            label="Error loading data"
            variant="error"
            data-testid={`metric-error-${i}`}
          />
        ))}
      </div>
    );
  }
  
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6"
    >
      {/* Active Shifts Metric - Enhanced */}
      <MetricCard
        value={metrics.activeShiftsCount}
        label="Active Shifts"
        subtitle={ui.loading ? "Loading..." : `${metrics.activeEmployees}/${metrics.totalEmployees} staff working`}
        icon={Calendar}
        variant="primary"
        isLoading={ui.loading}
        trend={trends.activeShifts}
        badge={metrics.overtimeHours > 0 ? {
          text: `${metrics.overtimeHours.toFixed(1)}h OT`,
          variant: 'secondary'
        } : undefined}
        onClick={onMetricClick?.activeShifts}
        aria-label={`${metrics.activeShiftsCount} active shifts with ${metrics.activeEmployees} employees working`}
        data-testid="metric-active-shifts"
      />
      
      {/* Labor Cost Metric - Enhanced with Overtime */}
      <MetricCard
        value={`$${metrics.laborCost.toFixed(0)}`}
        label="Labor Cost"
        subtitle={budgetStatus.message}
        icon={BarChart3}
        variant={budgetStatus.status === 'good' ? 'default' : 
                budgetStatus.status === 'warning' ? 'warning' : 'error'}
        isLoading={ui.loading}
        trend={trends.laborCost}
        badge={{
          text: `${metrics.totalHours.toFixed(1)}h total`,
          variant: metrics.overtimeHours > 0 ? 'destructive' : 'default'
        }}
        onClick={onMetricClick?.laborCost}
        aria-label={`Current labor cost is $${metrics.laborCost.toFixed(0)} for ${metrics.totalHours.toFixed(1)} hours`}
        data-testid="metric-labor-cost"
      />
    </motion.div>
  );
});

DashboardMetrics.displayName = 'DashboardMetrics';

export default DashboardMetrics; 