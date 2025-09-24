import { DeviceEventEmitter } from 'react-native';
import { RestaurantDataManager } from './RestaurantDataManager';
import { AuthenticationManager } from './AuthenticationManager';
import { InactivityManager } from './InactivityManager';
import { ConnectionMonitor } from './ConnectionMonitor';
import { RemoteManagementSystem } from './RemoteManagementSystem';
import { usePaymentProgressStore } from '../store/paymentProgressStore';
import { useKioskStore } from '../store/kioskStore';
import type {
  RestaurantData,
  AuthData,
  ConnectionStatus,
  KioskSettings,
  KioskConfiguration,
  ComponentStatus,
  KioskStatus,
  KioskError,
  PaymentStep
} from '../types/kiosk';

// Default configuration
const DEFAULT_CONFIG: KioskConfiguration = {
  defaultTimeout: 60,
  checkIntervals: {
    stripeReader: 10000,
    criticalConnections: 30000,
    internet: 60000,
    fullHealthCheck: 300000,
    remoteCommands: 120000,
  },
  retryAttempts: {
    maxConnectionRetries: 5,
    exponentialBackoffBase: 2,
  },
};

// Kiosk Manager events
const KIOSK_EVENTS = {
  KIOSK_READY: 'kiosk_ready',
  KIOSK_ERROR: 'kiosk_error',
  INITIALIZATION_PROGRESS: 'initialization_progress',
  MAINTENANCE_MODE_CHANGED: 'maintenance_mode_changed',
  COMPONENT_STATUS_CHANGED: 'component_status_changed',
  HEALTH_STATUS_CHANGED: 'health_status_changed',
};

export class KioskManager {
  private static instance: KioskManager;
  private config: KioskConfiguration;
  private isInitialized: boolean = false;
  private isMaintenanceMode: boolean = false;
  private componentStatus: ComponentStatus;
  private lastError: KioskError | null = null;

  // Manager instances
  private restaurantDataManager: RestaurantDataManager;
  private authenticationManager: AuthenticationManager;
  private inactivityManager: InactivityManager;
  private connectionMonitor: ConnectionMonitor;
  private remoteManagementSystem: RemoteManagementSystem;

  private constructor(config?: Partial<KioskConfiguration>) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    this.componentStatus = {
      restaurantData: false,
      authentication: false,
      inactivityManager: false,
      connectionMonitor: false,
      remoteManagement: false,
    };

    // Initialize manager instances
    this.restaurantDataManager = RestaurantDataManager.getInstance();
    this.authenticationManager = AuthenticationManager.getInstance();
    this.inactivityManager = InactivityManager.getInstance();
    this.connectionMonitor = ConnectionMonitor.getInstance();
    this.remoteManagementSystem = RemoteManagementSystem.getInstance();

    this.setupEventListeners();
  }

  public static getInstance(config?: Partial<KioskConfiguration>): KioskManager {
    if (!KioskManager.instance) {
      KioskManager.instance = new KioskManager(config);
    }
    return KioskManager.instance;
  }

  /**
   * Initialize all kiosk components
   */
  public async initialize(): Promise<void> {
    try {
      console.log('[KioskManager] Starting kiosk initialization...');

      this.emitProgress('Starting initialization...', 0);

      // Initialize components sequentially to handle dependencies
      await this.initializeRestaurantData();
      this.emitProgress('Restaurant data loaded', 20);

      await this.initializeAuthentication();
      this.emitProgress('Authentication initialized', 40);

      await this.initializeConnectionMonitor();
      this.emitProgress('Connection monitoring started', 60);

      await this.initializeRemoteManagement();
      this.emitProgress('Remote management initialized', 80);

      await this.initializeInactivityManager();
      this.emitProgress('Inactivity manager started', 90);

      // Final setup
      await this.performFinalSetup();
      this.emitProgress('Initialization complete', 100);

      this.isInitialized = true;

      console.log('[KioskManager] Kiosk initialization complete');
      DeviceEventEmitter.emit(KIOSK_EVENTS.KIOSK_READY, {
        timestamp: new Date(),
        status: this.getKioskStatus(),
      });

    } catch (error) {
      const kioskError: KioskError = {
        type: 'system',
        code: 'INITIALIZATION_FAILED',
        message: `Kiosk initialization failed: ${error}`,
        timestamp: new Date(),
        recoverable: false,
        context: { error },
      };

      this.lastError = kioskError;
      console.error('[KioskManager] Initialization failed:', error);

      DeviceEventEmitter.emit(KIOSK_EVENTS.KIOSK_ERROR, kioskError);
      throw error;
    }
  }

  /**
   * Initialize restaurant data manager
   */
  private async initializeRestaurantData(): Promise<void> {
    try {
      console.log('[KioskManager] Initializing restaurant data...');
      await this.restaurantDataManager.initialize();
      this.componentStatus.restaurantData = true;
      this.emitComponentStatusChange('restaurantData', true);
    } catch (error) {
      console.error('[KioskManager] Restaurant data initialization failed:', error);
      throw new Error(`Restaurant data initialization failed: ${error}`);
    }
  }

  /**
   * Initialize authentication manager
   */
  private async initializeAuthentication(): Promise<void> {
    try {
      console.log('[KioskManager] Initializing authentication...');
      await this.authenticationManager.initialize();
      this.componentStatus.authentication = true;
      this.emitComponentStatusChange('authentication', true);
    } catch (error) {
      console.error('[KioskManager] Authentication initialization failed:', error);
      throw new Error(`Authentication initialization failed: ${error}`);
    }
  }

  /**
   * Initialize connection monitor
   */
  private async initializeConnectionMonitor(): Promise<void> {
    try {
      console.log('[KioskManager] Initializing connection monitor...');
      await this.connectionMonitor.initialize();
      this.componentStatus.connectionMonitor = true;
      this.emitComponentStatusChange('connectionMonitor', true);
    } catch (error) {
      console.error('[KioskManager] Connection monitor initialization failed:', error);
      throw new Error(`Connection monitor initialization failed: ${error}`);
    }
  }

  /**
   * Initialize remote management system
   */
  private async initializeRemoteManagement(): Promise<void> {
    try {
      console.log('[KioskManager] Initializing remote management...');
      await this.remoteManagementSystem.initialize();
      this.componentStatus.remoteManagement = true;
      this.emitComponentStatusChange('remoteManagement', true);
    } catch (error) {
      console.error('[KioskManager] Remote management initialization failed:', error);
      throw new Error(`Remote management initialization failed: ${error}`);
    }
  }

  /**
   * Initialize inactivity manager
   */
  private async initializeInactivityManager(): Promise<void> {
    try {
      console.log('[KioskManager] Initializing inactivity manager...');

      // Apply remote timeout settings
      const settings = this.remoteManagementSystem.getKioskSettings();
      this.inactivityManager.setTimeoutDuration(settings.inactivityTimeout);

      this.inactivityManager.initialize();
      this.componentStatus.inactivityManager = true;
      this.emitComponentStatusChange('inactivityManager', true);
    } catch (error) {
      console.error('[KioskManager] Inactivity manager initialization failed:', error);
      throw new Error(`Inactivity manager initialization failed: ${error}`);
    }
  }

  /**
   * Perform final setup tasks
   */
  private async performFinalSetup(): Promise<void> {
    try {
      // Check if kiosk is enabled
      const isEnabled = this.remoteManagementSystem.isKioskEnabled();
      this.isMaintenanceMode = !isEnabled;

      if (this.isMaintenanceMode) {
        console.log('[KioskManager] Kiosk is in maintenance mode');
        DeviceEventEmitter.emit(KIOSK_EVENTS.MAINTENANCE_MODE_CHANGED, {
          enabled: true,
          message: 'Kiosk is currently inactive',
        });
      }

      // Setup payment flow monitoring
      this.setupPaymentFlowMonitoring();

      console.log('[KioskManager] Final setup complete');
    } catch (error) {
      console.error('[KioskManager] Final setup failed:', error);
      throw error;
    }
  }

  /**
   * Setup event listeners for all components
   */
  private setupEventListeners(): void {
    // Remote management events
    this.remoteManagementSystem.addEventListener('MAINTENANCE_MODE', (data) => {
      this.isMaintenanceMode = data.enabled;
      DeviceEventEmitter.emit(KIOSK_EVENTS.MAINTENANCE_MODE_CHANGED, data);
    });

    this.remoteManagementSystem.addEventListener('TIMEOUT_CHANGED', (data) => {
      this.inactivityManager.setTimeoutDuration(data.newTimeout);
    });

    // Connection monitor events
    this.connectionMonitor.addEventListener('CONNECTION_LOST', (data) => {
      this.inactivityManager.pause(); // Pause inactivity during connection issues
    });

    this.connectionMonitor.addEventListener('CONNECTION_RESTORED', (data) => {
      this.inactivityManager.resume(); // Resume inactivity after reconnection
    });

    this.connectionMonitor.addEventListener('HEALTH_CHECK_COMPLETE', (data) => {
      DeviceEventEmitter.emit(KIOSK_EVENTS.HEALTH_STATUS_CHANGED, data);
    });
  }

  /**
   * Setup payment flow monitoring
   */
  private setupPaymentFlowMonitoring(): void {
    const store = usePaymentProgressStore.getState();

    // Monitor payment steps to adjust connection monitoring frequency
    usePaymentProgressStore.subscribe((state) => {
      const isPaymentFlow = this.isPaymentStep(state.currentStep);
      this.connectionMonitor.setPaymentFlow(isPaymentFlow);

      // Reset inactivity timer on payment progress
      if (state.currentStep !== state.previousStep) {
        this.resetInactivityTimer();
      }
    });
  }

  /**
   * Check if current step is part of payment flow
   */
  private isPaymentStep(step: PaymentStep): boolean {
    const paymentSteps: PaymentStep[] = [
      'reader-connecting',
      'reader-ready',
      'awaiting-payment',
      'card-detected',
      'processing-payment',
    ];

    return paymentSteps.includes(step);
  }

  /**
   * Fetch and save restaurant data
   */
  public async fetchAndSaveRestaurantData(): Promise<RestaurantData> {
    try {
      console.log('[KioskManager] Fetching restaurant data...');
      const data = await this.restaurantDataManager.fetchAndSaveRestaurantData();
      console.log('[KioskManager] Restaurant data fetched successfully');
      return data;
    } catch (error) {
      console.error('[KioskManager] Failed to fetch restaurant data:', error);
      throw error;
    }
  }

  /**
   * Get restaurant data
   */
  public getRestaurantData(): RestaurantData | null {
    return this.restaurantDataManager.getRestaurantData();
  }

  /**
   * Start connection monitoring
   */
  public startConnectionMonitoring(): void {
    console.log('[KioskManager] Starting connection monitoring');
    this.connectionMonitor.startMonitoring();
  }

  /**
   * Check all connections
   */
  public async checkAllConnections(): Promise<ConnectionStatus> {
    console.log('[KioskManager] Checking all connections');
    return await this.connectionMonitor.checkAllConnections();
  }

  /**
   * Reset inactivity timer
   */
  public resetInactivityTimer(): void {
    if (this.componentStatus.inactivityManager) {
      this.inactivityManager.resetTimer();
    }
  }

  /**
   * Set inactivity timeout
   */
  public setInactivityTimeout(seconds: number): void {
    if (this.componentStatus.inactivityManager) {
      this.inactivityManager.setTimeoutDuration(seconds);
    }
  }

  /**
   * Check for remote commands
   */
  public async checkRemoteCommands(): Promise<void> {
    try {
      await this.remoteManagementSystem.checkForSettingsUpdates();
    } catch (error) {
      console.error('[KioskManager] Failed to check remote commands:', error);
    }
  }

  /**
   * Handle disable command
   */
  public handleDisableCommand(duration?: number): void {
    this.remoteManagementSystem.handleDisableRequest(duration);
  }

  /**
   * Get kiosk status
   */
  public getKioskStatus(): KioskStatus {
    const connectionStatus = this.connectionMonitor.getConnectionStatus();

    const kioskStatus: KioskStatus = {
      isOperational: this.isInitialized && !this.isMaintenanceMode && this.connectionMonitor.isFullyConnected(),
      lastHealthCheck: connectionStatus.lastChecked,
      activeConnections: connectionStatus,
      currentError: this.lastError?.message,
      maintenanceMode: this.isMaintenanceMode,
    };

    // Update Zustand store
    useKioskStore.getState().setKioskStatus(kioskStatus);

    return kioskStatus;
  }

  /**
   * Check if all components are ready
   */
  public isReady(): boolean {
    return this.isInitialized &&
           this.componentStatus.restaurantData &&
           this.componentStatus.authentication &&
           this.componentStatus.inactivityManager &&
           this.componentStatus.connectionMonitor &&
           this.componentStatus.remoteManagement;
  }

  /**
   * Check if kiosk is operational
   */
  public isOperational(): boolean {
    return this.isReady() && !this.isMaintenanceMode;
  }

  /**
   * Get component status
   */
  public getComponentStatus(): ComponentStatus {
    return { ...this.componentStatus };
  }

  /**
   * Get configuration
   */
  public getConfiguration(): KioskConfiguration {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  public updateConfiguration(newConfig: Partial<KioskConfiguration>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('[KioskManager] Configuration updated');
  }

  /**
   * Emit initialization progress
   */
  private emitProgress(message: string, progress: number): void {
    DeviceEventEmitter.emit(KIOSK_EVENTS.INITIALIZATION_PROGRESS, {
      message,
      progress,
      timestamp: new Date(),
    });
  }

  /**
   * Emit component status change
   */
  private emitComponentStatusChange(component: keyof ComponentStatus, status: boolean): void {
    // Update Zustand store
    useKioskStore.getState().setComponentState(component, status);

    DeviceEventEmitter.emit(KIOSK_EVENTS.COMPONENT_STATUS_CHANGED, {
      component,
      status,
      timestamp: new Date(),
    });
  }

  /**
   * Add event listener
   */
  public addEventListener(eventType: keyof typeof KIOSK_EVENTS, callback: (data?: any) => void): void {
    DeviceEventEmitter.addListener(KIOSK_EVENTS[eventType], callback);
  }

  /**
   * Remove event listener
   */
  public removeEventListener(eventType: keyof typeof KIOSK_EVENTS, callback: (data?: any) => void): void {
    DeviceEventEmitter.removeListener(KIOSK_EVENTS[eventType], callback);
  }

  /**
   * Get last error
   */
  public getLastError(): KioskError | null {
    return this.lastError;
  }

  /**
   * Clear last error
   */
  public clearLastError(): void {
    this.lastError = null;
  }

  /**
   * Perform health check
   */
  public async performHealthCheck(): Promise<{overall: string, details: any}> {
    try {
      const connectionStatus = await this.checkAllConnections();
      const componentStatus = this.getComponentStatus();
      const kioskStatus = this.getKioskStatus();

      const allComponentsReady = Object.values(componentStatus).every(status => status);
      const allConnectionsHealthy = Object.values(connectionStatus)
        .filter((_, index, arr) => index < arr.length - 1) // Exclude lastChecked
        .every(connected => connected);

      let overall = 'healthy';
      if (!allComponentsReady || !allConnectionsHealthy) {
        overall = kioskStatus.isOperational ? 'degraded' : 'unhealthy';
      }

      return {
        overall,
        details: {
          components: componentStatus,
          connections: connectionStatus,
          status: kioskStatus,
          timestamp: new Date(),
        },
      };
    } catch (error) {
      console.error('[KioskManager] Health check failed:', error);
      return {
        overall: 'unhealthy',
        details: { error: error instanceof Error ? error.message : 'Unknown error' },
      };
    }
  }

  /**
   * Graceful shutdown
   */
  public async shutdown(): Promise<void> {
    try {
      console.log('[KioskManager] Starting graceful shutdown...');

      // Stop all managers
      this.inactivityManager.stop();
      this.connectionMonitor.stopMonitoring();

      // Cleanup resources
      this.inactivityManager.destroy();
      this.connectionMonitor.destroy();
      this.authenticationManager.destroy();
      this.remoteManagementSystem.destroy();

      // Clear event listeners
      Object.values(KIOSK_EVENTS).forEach(eventName => {
        DeviceEventEmitter.removeAllListeners(eventName);
      });

      this.isInitialized = false;
      console.log('[KioskManager] Graceful shutdown complete');
    } catch (error) {
      console.error('[KioskManager] Error during shutdown:', error);
    }
  }

  /**
   * Get event constants for external use
   */
  public static getEventConstants() {
    return KIOSK_EVENTS;
  }

  /**
   * Access individual managers (for advanced use cases)
   */
  public getManagers() {
    return {
      restaurantData: this.restaurantDataManager,
      authentication: this.authenticationManager,
      inactivity: this.inactivityManager,
      connectionMonitor: this.connectionMonitor,
      remoteManagement: this.remoteManagementSystem,
    };
  }
}