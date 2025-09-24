// ============================================================================
// KIOSK STABILITY & UTILITY TYPES
// ============================================================================

import type { Reader, PaymentIntent } from "@stripe/stripe-terminal-react-native";

// ============================================================================
// RESTAURANT DATA TYPES
// ============================================================================

export interface OperatingHours {
  monday: DayHours;
  tuesday: DayHours;
  wednesday: DayHours;
  thursday: DayHours;
  friday: DayHours;
  saturday: DayHours;
  sunday: DayHours;
}

export interface DayHours {
  open: string; // "09:00"
  close: string; // "22:00"
  isClosed: boolean;
}

export interface RestaurantData {
  franchiseId: string;
  locationId: string;
  kioskId: string;
  restaurantName: string;
  timezone: string;
  operatingHours: OperatingHours;
  lastUpdated: Date;
}

// ============================================================================
// AUTHENTICATION TYPES
// ============================================================================

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface AuthData {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  setupComplete: boolean;
  lastLogin: Date;
}

export interface AuthResult {
  success: boolean;
  data?: AuthData;
  error?: string;
}

// ============================================================================
// INACTIVITY MANAGEMENT TYPES
// ============================================================================

export interface InactivityWarningModal {
  show: boolean;
  countdown: number;
  onGoBack: () => void;
  onStayHere: () => void;
}

// ============================================================================
// PAYMENT PROGRESS TYPES
// ============================================================================

export type PaymentStep =
  | "reader-connecting"
  | "reader-ready"
  | "awaiting-payment"
  | "card-detected"
  | "processing-payment"
  | "payment-success"
  | "payment-failed"
  | "payment-cancelled"
  | "reader-error"
  | "reader-updating";

export interface StripeReaderError {
  type: 'reader_disconnected' | 'reader_updating' | 'payment_declined' | 'card_read_error' | 'network_error';
  message: string;
  code?: string;
  canRetry: boolean;
  requiresReaderReconnection: boolean;
}

export interface PaymentProgressState {
  currentStep: PaymentStep;
  previousStep: PaymentStep | null;
  paymentAttempts: number;
  lastError: StripeReaderError | null;
  orderTotal: number;
  paymentIntent: string | null;
  stripeReaderId: string | null;
  isReaderConnected: boolean;
  isReaderUpdating: boolean;
  canRetry: boolean;
  savedOrderState: any;
}

export interface PaymentProgressActions {
  setCurrentStep: (step: PaymentStep) => void;
  setPreviousStep: (step: PaymentStep | null) => void;
  setReaderConnected: (connected: boolean) => void;
  setReaderUpdating: (updating: boolean) => void;
  saveOrderState: (orderState: any) => void;
  incrementAttempts: () => void;
  setStripeError: (error: StripeReaderError | null) => void;
  clearError: () => void;
  resetProgress: () => void;
  canProceedToNextStep: () => boolean;
}

// ============================================================================
// CONNECTION MONITORING TYPES
// ============================================================================

export interface ConnectionStatus {
  internet: boolean;
  database: boolean;
  zorgotechApi: boolean;
  stripeReader: boolean;
  lastChecked: Date;
}

export interface ReconnectionModal {
  show: boolean;
  message: string;
  reconnectingTo: string[];
  progress: number;
}

export type ConnectionType = 'internet' | 'database' | 'zorgotechApi' | 'stripeReader';

// ============================================================================
// REMOTE MANAGEMENT TYPES
// ============================================================================

export interface AvailableCommands {
  disable: boolean;
  enable: boolean;
  changeTimeout: number;
  restart: boolean;
}

export interface KioskSettings {
  isActive: boolean;
  inactivityTimeout: number;
  lastUpdated: Date;
}

export interface RemoteCommand {
  commandType: 'disable' | 'enable' | 'changeTimeout' | 'restart';
  value?: any;
  timestamp: Date;
  executed: boolean;
}

// ============================================================================
// KIOSK MANAGER TYPES
// ============================================================================

export interface KioskConfiguration {
  defaultTimeout: number;
  checkIntervals: {
    stripeReader: number;
    criticalConnections: number;
    internet: number;
    fullHealthCheck: number;
    remoteCommands: number;
  };
  retryAttempts: {
    maxConnectionRetries: number;
    exponentialBackoffBase: number;
  };
}

export interface ComponentStatus {
  restaurantData: boolean;
  authentication: boolean;
  inactivityManager: boolean;
  connectionMonitor: boolean;
  remoteManagement: boolean;
}

export interface KioskStatus {
  isOperational: boolean;
  lastHealthCheck: Date;
  activeConnections: ConnectionStatus;
  currentError?: string;
  maintenanceMode: boolean;
}

// ============================================================================
// INTEGRATION TESTING TYPES
// ============================================================================

export interface IntegrationTestResult {
  component: string;
  status: 'passed' | 'failed' | 'warning';
  message: string;
  timestamp: Date;
  details?: any;
}

export interface SystemIntegrationStatus {
  isReady: boolean;
  allTestsPassed: boolean;
  testResults: IntegrationTestResult[];
  systemHealth: any;
  lastUpdate: Date;
}

// ============================================================================
// ERROR HANDLING TYPES
// ============================================================================

export interface KioskError {
  type: 'connection' | 'authentication' | 'payment' | 'system' | 'remote';
  code: string;
  message: string;
  timestamp: Date;
  recoverable: boolean;
  context?: any;
}

export interface RecoveryAction {
  type: 'retry' | 'reset' | 'escalate' | 'maintain';
  description: string;
  automated: boolean;
}

// ============================================================================
// STORAGE TYPES
// ============================================================================

export interface StorageOptions {
  encrypt: boolean;
  backup: boolean;
  key: string;
}

export interface StorageResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// ============================================================================
// HEALTH CHECK TYPES
// ============================================================================

export interface HealthCheckResult {
  service: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  responseTime: number;
  lastCheck: Date;
  error?: string;
}

export interface SystemHealth {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  checks: HealthCheckResult[];
  lastUpdate: Date;
}