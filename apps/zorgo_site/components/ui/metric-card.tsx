/**
 * MetricCard Component
 * Professional metric display with loading states, icons, and accessibility
 */
"use client";

import React from 'react';
import { motion, Variants } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

export interface MetricCardProps {
  /**
   * The primary metric value to display
   */
  value: string | number;
  
  /**
   * The label/title for the metric
   */
  label: string;
  
  /**
   * Optional subtitle or additional context
   */
  subtitle?: string;
  
  /**
   * Icon to display alongside the metric
   */
  icon?: LucideIcon;
  
  /**
   * Visual variant for different metric types
   */
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'error';
  
  /**
   * Loading state
   */
  isLoading?: boolean;
  
  /**
   * Trend indicator
   */
  trend?: {
    direction: 'up' | 'down' | 'neutral';
    value?: string;
    label?: string;
  };
  
  /**
   * Additional badge information
   */
  badge?: {
    text: string;
    variant?: 'default' | 'secondary' | 'destructive' | 'outline';
  };
  
  /**
   * Click handler for interactive cards
   */
  onClick?: () => void;
  
  /**
   * Additional CSS classes
   */
  className?: string;
  
  /**
   * Accessibility label
   */
  'aria-label'?: string;
  
  /**
   * Test ID for testing
   */
  'data-testid'?: string;
}

const variantStyles = {
  default: {
    card: "bg-white border-gray-200 shadow-sm",
    value: "text-gray-900",
    label: "text-gray-500",
    subtitle: "text-gray-500",
    icon: "text-gray-400",
  },
  primary: {
    card: "bg-gradient-to-br from-violet-500 to-purple-600 text-white border-0 shadow-md",
    value: "text-white",
    label: "text-purple-100",
    subtitle: "text-purple-200",
    icon: "text-purple-200",
  },
  success: {
    card: "bg-green-50 border-green-200 shadow-sm",
    value: "text-green-900",
    label: "text-green-700",
    subtitle: "text-green-600",
    icon: "text-green-500",
  },
  warning: {
    card: "bg-yellow-50 border-yellow-200 shadow-sm",
    value: "text-yellow-900",
    label: "text-yellow-700",
    subtitle: "text-yellow-600",
    icon: "text-yellow-500",
  },
  error: {
    card: "bg-red-50 border-red-200 shadow-sm",
    value: "text-red-900",
    label: "text-red-700",
    subtitle: "text-red-600",
    icon: "text-red-500",
  },
};

const MetricCardSkeleton = ({ variant = 'default' }: { variant?: MetricCardProps['variant'] }) => {
  const styles = variantStyles[variant];
  
  return (
    <Card className={cn(styles.card, "animate-pulse")}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-3">
            <div className="h-4 bg-gray-200 rounded w-20"></div>
            <div className="h-8 bg-gray-200 rounded w-16"></div>
            <div className="h-3 bg-gray-200 rounded w-24"></div>
          </div>
          <div className="w-8 h-8 bg-gray-200 rounded"></div>
        </div>
      </CardContent>
    </Card>
  );
};

const TrendIndicator = ({ trend, variant }: { 
  trend: MetricCardProps['trend']; 
  variant: MetricCardProps['variant'] 
}) => {
  if (!trend) return null;
  
  const trendColors = {
    up: variant === 'primary' ? 'text-purple-200' : 'text-green-600',
    down: variant === 'primary' ? 'text-purple-200' : 'text-red-600',
    neutral: variant === 'primary' ? 'text-purple-200' : 'text-gray-500',
  };
  
  const trendIcons = {
    up: '↗',
    down: '↘',
    neutral: '→',
  };
  
  return (
    <div className={cn("flex items-center gap-1 text-xs font-medium", trendColors[trend.direction])}>
      <span className="text-sm">{trendIcons[trend.direction]}</span>
      {trend.value && <span>{trend.value}</span>}
      {trend.label && <span>{trend.label}</span>}
    </div>
  );
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: {
      duration: 0.3,
      ease: [0.4, 0, 0.2, 1]
    }
  },
};

export const MetricCard = React.memo<MetricCardProps>(({
  value,
  label,
  subtitle,
  icon: Icon,
  variant = 'default',
  isLoading = false,
  trend,
  badge,
  onClick,
  className,
  'aria-label': ariaLabel,
  'data-testid': testId,
}) => {
  const styles = variantStyles[variant];
  const isInteractive = Boolean(onClick);
  
  if (isLoading) {
    return <MetricCardSkeleton variant={variant} />;
  }
  
  const cardContent = (
    <CardContent className="p-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <p className={cn("text-sm font-medium", styles.label)}>
            {label}
          </p>
          <div className="flex items-baseline gap-2">
            <p className={cn("text-3xl font-semibold tracking-tight", styles.value)}>
              {value}
            </p>
            {badge && (
              <Badge 
                variant={badge.variant || 'secondary'} 
                className="text-xs"
              >
                {badge.text}
              </Badge>
            )}
          </div>
          {(subtitle || trend) && (
            <div className="flex items-center gap-2 mt-2">
              {subtitle && (
                <p className={cn("text-xs", styles.subtitle)}>
                  {subtitle}
                </p>
              )}
              <TrendIndicator trend={trend} variant={variant} />
            </div>
          )}
        </div>
        
        {Icon && (
          <div className={cn("flex-shrink-0", styles.icon)}>
            <Icon className="w-8 h-8" aria-hidden="true" />
          </div>
        )}
      </div>
    </CardContent>
  );
  
  if (isInteractive) {
    return (
      <motion.div
        variants={itemVariants}
        initial="hidden"
        animate="visible"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className={className}
      >
        <Card
          className={cn(
            styles.card,
            "cursor-pointer transition-all duration-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2",
            className
          )}
          onClick={onClick}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onClick?.();
            }
          }}
          aria-label={ariaLabel || `${label}: ${value}`}
          data-testid={testId}
        >
          {cardContent}
        </Card>
      </motion.div>
    );
  }
  
  return (
    <motion.div
      variants={itemVariants}
      initial="hidden"
      animate="visible"
      className={className}
    >
      <Card
        className={cn(styles.card, className)}
        aria-label={ariaLabel || `${label}: ${value}`}
        data-testid={testId}
      >
        {cardContent}
      </Card>
    </motion.div>
  );
});

MetricCard.displayName = 'MetricCard';

export default MetricCard; 