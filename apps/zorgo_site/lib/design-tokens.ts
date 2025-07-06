/**
 * Design Tokens for Zorgo Shift Management System
 * Professional-grade design system foundation
 */

// =============================================================================
// PRIMITIVE TOKENS
// =============================================================================

export const primitiveTokens = {
  // Color Palette - Based on UI analysis
  colors: {
    // Primary Brand Colors
    zirple: {
      50: '#f4f3ff',
      100: '#ebe9fe',
      200: '#d9d6fe',
      300: '#bfb8fd', // Primary zirple-300 from UI
      400: '#a193fc',
      500: '#826df9',
      600: '#7c3aed',
      700: '#6d28d9',
      800: '#5b21b6',
      900: '#4c1d95',
    },
    
    // Neutral Colors
    neutral: {
      0: '#ffffff',
      50: '#f9fafb',
      100: '#f3f4f6',
      200: '#e5e7eb',
      300: '#d1d5db',
      400: '#9ca3af',
      500: '#6b7280',
      600: '#4b5563',
      700: '#374151',
      800: '#1f2937',
      900: '#111827',
      950: '#030712',
    },
    
    // Semantic Colors
    success: {
      50: '#f0fdf4',
      100: '#dcfce7',
      200: '#bbf7d0',
      300: '#86efac',
      400: '#4ade80',
      500: '#22c55e',
      600: '#16a34a', // Primary green from UI
      700: '#15803d',
      800: '#166534',
      900: '#14532d',
    },
    
    error: {
      50: '#fef2f2',
      100: '#fee2e2',
      200: '#fecaca',
      300: '#fca5a5',
      400: '#f87171',
      500: '#ef4444',
      600: '#dc2626',
      700: '#b91c1c',
      800: '#991b1b',
      900: '#7f1d1d',
    },
    
    warning: {
      50: '#fffbeb',
      100: '#fef3c7',
      200: '#fde68a',
      300: '#fbbf24',
      400: '#f59e0b',
      500: '#d97706',
      600: '#b45309',
      700: '#92400e',
      800: '#78350f',
      900: '#451a03',
    },
    
    // Employee Avatar Colors (Snapchat-style from analysis)
    avatar: {
      red: '#ef4444',
      blue: '#3b82f6',
      green: '#22c55e',
      yellow: '#eab308',
      purple: '#a855f7',
      pink: '#ec4899',
      indigo: '#6366f1',
      teal: '#14b8a6',
      orange: '#f97316',
      cyan: '#06b6d4',
    },
  },
  
  // Typography Scale
  typography: {
    fontFamily: {
      sans: ['Inter', 'system-ui', 'sans-serif'],
      mono: ['JetBrains Mono', 'monospace'],
    },
    fontSize: {
      xs: '0.75rem',    // 12px
      sm: '0.875rem',   // 14px
      base: '1rem',     // 16px
      lg: '1.125rem',   // 18px
      xl: '1.25rem',    // 20px
      '2xl': '1.5rem',  // 24px
      '3xl': '1.875rem', // 30px
      '4xl': '2.25rem', // 36px
    },
    fontWeight: {
      normal: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
    },
    lineHeight: {
      tight: '1.25',
      normal: '1.5',
      relaxed: '1.75',
    },
  },
  
  // Spacing Scale
  spacing: {
    0: '0',
    1: '0.25rem',   // 4px
    2: '0.5rem',    // 8px
    3: '0.75rem',   // 12px
    4: '1rem',      // 16px
    5: '1.25rem',   // 20px
    6: '1.5rem',    // 24px
    8: '2rem',      // 32px
    10: '2.5rem',   // 40px
    12: '3rem',     // 48px
    16: '4rem',     // 64px
    20: '5rem',     // 80px
    24: '6rem',     // 96px
  },
  
  // Border Radius
  borderRadius: {
    none: '0',
    sm: '0.125rem',   // 2px
    base: '0.25rem',  // 4px
    md: '0.375rem',   // 6px
    lg: '0.5rem',     // 8px
    xl: '0.75rem',    // 12px
    '2xl': '1rem',    // 16px
    full: '9999px',
  },
  
  // Shadows
  shadow: {
    sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
    base: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
    md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
    lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
    xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
    '2xl': '0 25px 50px -12px rgb(0 0 0 / 0.25)',
  },
  
  // Z-Index Scale
  zIndex: {
    hide: -1,
    base: 0,
    docked: 10,
    dropdown: 1000,
    sticky: 1100,
    banner: 1200,
    overlay: 1300,
    modal: 1400,
    popover: 1500,
    tooltip: 1600,
  },
} as const;

// =============================================================================
// SEMANTIC TOKENS
// =============================================================================

export const semanticTokens = {
  // Component-specific semantic tokens
  components: {
    // Dashboard Cards
    dashboard: {
      card: {
        background: primitiveTokens.colors.neutral[0],
        border: primitiveTokens.colors.neutral[200],
        shadow: primitiveTokens.shadow.sm,
        borderRadius: primitiveTokens.borderRadius.lg,
      },
      activeShifts: {
        background: primitiveTokens.colors.zirple[300],
        text: primitiveTokens.colors.neutral[0],
        accent: primitiveTokens.colors.zirple[200],
      },
      stats: {
        background: primitiveTokens.colors.neutral[0],
        text: primitiveTokens.colors.neutral[900],
        subtext: primitiveTokens.colors.neutral[500],
        icon: primitiveTokens.colors.neutral[400],
      },
    },
    
    // Buttons
    button: {
      primary: {
        background: primitiveTokens.colors.zirple[300],
        backgroundHover: primitiveTokens.colors.zirple[400],
        text: primitiveTokens.colors.neutral[0],
        border: primitiveTokens.colors.zirple[300],
        borderRadius: primitiveTokens.borderRadius.md,
        shadow: primitiveTokens.shadow.sm,
      },
      secondary: {
        background: primitiveTokens.colors.neutral[0],
        backgroundHover: primitiveTokens.colors.neutral[50],
        text: primitiveTokens.colors.zirple[300],
        border: primitiveTokens.colors.zirple[300],
        borderRadius: primitiveTokens.borderRadius.md,
      },
      success: {
        background: primitiveTokens.colors.success[600],
        backgroundHover: primitiveTokens.colors.success[700],
        text: primitiveTokens.colors.neutral[0],
        borderRadius: primitiveTokens.borderRadius.md,
        shadow: primitiveTokens.shadow.sm,
      },
      destructive: {
        background: primitiveTokens.colors.error[600],
        backgroundHover: primitiveTokens.colors.error[700],
        text: primitiveTokens.colors.neutral[0],
        borderRadius: primitiveTokens.borderRadius.md,
      },
    },
    
    // Forms
    form: {
      input: {
        background: primitiveTokens.colors.neutral[0],
        border: primitiveTokens.colors.neutral[200],
        borderFocus: primitiveTokens.colors.zirple[300],
        text: primitiveTokens.colors.neutral[900],
        placeholder: primitiveTokens.colors.neutral[400],
        borderRadius: primitiveTokens.borderRadius.md,
      },
      label: {
        text: primitiveTokens.colors.neutral[700],
        fontWeight: primitiveTokens.typography.fontWeight.medium,
      },
      error: {
        text: primitiveTokens.colors.error[600],
        background: primitiveTokens.colors.error[50],
        border: primitiveTokens.colors.error[200],
      },
    },
    
    // Employee Management
    employee: {
      card: {
        background: primitiveTokens.colors.neutral[0],
        border: primitiveTokens.colors.neutral[200],
        borderRadius: primitiveTokens.borderRadius.lg,
        shadow: primitiveTokens.shadow.sm,
      },
      avatar: {
        size: {
          sm: '2rem',
          md: '2.5rem',
          lg: '3rem',
        },
        borderRadius: primitiveTokens.borderRadius.full,
      },
      status: {
        available: primitiveTokens.colors.success[500],
        busy: primitiveTokens.colors.warning[500],
        offline: primitiveTokens.colors.neutral[400],
      },
    },
    
    // Schedule/Timeline
    schedule: {
      timeline: {
        background: primitiveTokens.colors.neutral[0],
        grid: primitiveTokens.colors.neutral[100],
        header: primitiveTokens.colors.neutral[50],
      },
      shift: {
        assigned: primitiveTokens.colors.zirple[300],
        unassigned: primitiveTokens.colors.neutral[300],
        conflict: primitiveTokens.colors.error[400],
        borderRadius: primitiveTokens.borderRadius.md,
      },
      workPeriod: {
        current: primitiveTokens.colors.zirple[50],
        selected: primitiveTokens.colors.zirple[100],
        border: primitiveTokens.colors.zirple[200],
      },
    },
    
    // Calendar
    calendar: {
      background: primitiveTokens.colors.neutral[0],
      border: primitiveTokens.colors.neutral[200],
      today: {
        background: primitiveTokens.colors.neutral[100],
        border: primitiveTokens.colors.neutral[300],
      },
      selected: {
        background: primitiveTokens.colors.zirple[600],
        text: primitiveTokens.colors.neutral[0],
      },
      hover: {
        background: primitiveTokens.colors.neutral[100],
      },
    },
  },
  
  // State-based tokens
  states: {
    loading: {
      background: primitiveTokens.colors.neutral[100],
      text: primitiveTokens.colors.neutral[500],
    },
    error: {
      background: primitiveTokens.colors.error[50],
      text: primitiveTokens.colors.error[700],
      border: primitiveTokens.colors.error[200],
    },
    success: {
      background: primitiveTokens.colors.success[50],
      text: primitiveTokens.colors.success[700],
      border: primitiveTokens.colors.success[200],
    },
    warning: {
      background: primitiveTokens.colors.warning[50],
      text: primitiveTokens.colors.warning[700],
      border: primitiveTokens.colors.warning[200],
    },
  },
  
  // Animation tokens
  animation: {
    duration: {
      fast: '150ms',
      normal: '300ms',
      slow: '500ms',
    },
    easing: {
      easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
      easeOut: 'cubic-bezier(0, 0, 0.2, 1)',
      easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
    },
  },
} as const;

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Get employee avatar color by index
 */
export const getEmployeeColor = (index: number): string => {
  const colors = Object.values(primitiveTokens.colors.avatar);
  return colors[index % colors.length];
};

/**
 * Get employee avatar color by employee ID (consistent)
 */
export const getEmployeeColorById = (employeeId: number): string => {
  return getEmployeeColor(employeeId);
};

/**
 * Get semantic color by status
 */
export const getStatusColor = (status: 'available' | 'busy' | 'offline'): string => {
  return semanticTokens.components.employee.status[status];
};

/**
 * Get shift color by assignment status
 */
export const getShiftColor = (isAssigned: boolean, hasConflict: boolean = false): string => {
  if (hasConflict) return semanticTokens.components.schedule.shift.conflict;
  return isAssigned 
    ? semanticTokens.components.schedule.shift.assigned 
    : semanticTokens.components.schedule.shift.unassigned;
};

// =============================================================================
// TYPE EXPORTS
// =============================================================================

export type PrimitiveTokens = typeof primitiveTokens;
export type SemanticTokens = typeof semanticTokens;
export type DesignTokens = {
  primitive: PrimitiveTokens;
  semantic: SemanticTokens;
};

export const designTokens: DesignTokens = {
  primitive: primitiveTokens,
  semantic: semanticTokens,
}; 