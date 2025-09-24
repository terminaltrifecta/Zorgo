import NetInfo from '@react-native-community/netinfo';
import { DeviceEventEmitter, AppState } from 'react-native';
import { StripeTerminal } from '@stripe/stripe-terminal-react-native';
import { useConnectionStore } from '../store/connectionStore';
import type {
  ConnectionStatus,
  ConnectionType,
  ReconnectionModal,
  HealthCheckResult,
  SystemHealth
} from '../types/kiosk';
import { config } from '../config/environment';

// Check intervals (in milliseconds)
const CHECK_INTERVALS = {
  STRIPE_READER_PAYMENT: 10000, // 10 seconds during payments
  STRIPE_READER_NORMAL: 120000, // 2 minutes normally
  CRITICAL_CONNECTIONS: 30000, // 30 seconds
  INTERNET: 60000, // 1 minute
  FULL_HEALTH_CHECK: 300000, // 5 minutes
};

// Connection event names
const CONNECTION_EVENTS = {
  CONNECTION_LOST: 'connection_lost',
  CONNECTION_RESTORED: 'connection_restored',
  SHOW_RECONNECTION_MODAL: 'show_reconnection_modal',
  HIDE_RECONNECTION_MODAL: 'hide_reconnection_modal',
  UPDATE_RECONNECTION_PROGRESS: 'update_reconnection_progress',
  HEALTH_CHECK_COMPLETE: 'health_check_complete',
};

// Reconnection attempt configuration
const RECONNECTION_CONFIG = {
  MAX_ATTEMPTS: 5,
  INITIAL_DELAY: 1000, // 1 second
  EXPONENTIAL_BASE: 2,
  MAX_DELAY: 30000, // 30 seconds
};

export class ConnectionMonitor {
  private static instance: ConnectionMonitor;
  private connectionStatus: ConnectionStatus;
  private monitoringIntervals: Map<string, NodeJS.Timeout> = new Map();
  private reconnectionAttempts: Map<ConnectionType, number> = new Map();
  private userStateSnapshot: any = null;
  private isReconnecting: boolean = false;
  private isPaymentFlow: boolean = false;
  private appStateSubscription: any = null;
  private netInfoUnsubscribe: any = null;

  private constructor() {
    this.connectionStatus = {
      internet: false,
      database: false,
      zorgotechApi: false,
      stripeReader: false,
      lastChecked: new Date(),
    };

    this.setupAppStateListener();
    this.setupNetworkListener();
  }

  public static getInstance(): ConnectionMonitor {
    if (!ConnectionMonitor.instance) {
      ConnectionMonitor.instance = new ConnectionMonitor();
    }
    return ConnectionMonitor.instance;
  }

  /**
   * Initialize the connection monitor
   */
  public async initialize(): Promise<void> {
    try {
      console.log('[ConnectionMonitor] Initializing...');

      // Perform initial health check
      await this.checkAllConnections();

      // Start monitoring
      this.startMonitoring();

      console.log('[ConnectionMonitor] Initialization complete');
    } catch (error) {
      console.error('[ConnectionMonitor] Initialization failed:', error);
      throw error;
    }
  }

  /**
   * Start connection monitoring
   */
  public startMonitoring(): void {
    console.log('[ConnectionMonitor] Starting connection monitoring');

    this.stopMonitoring(); // Stop any existing monitoring

    // Internet connection monitoring
    this.monitoringIntervals.set('internet', setInterval(async () => {
      await this.checkInternetConnection();
    }, CHECK_INTERVALS.INTERNET));

    // Critical connections monitoring
    this.monitoringIntervals.set('critical', setInterval(async () => {
      await this.checkCriticalConnections();
    }, CHECK_INTERVALS.CRITICAL_CONNECTIONS));

    // Stripe reader monitoring (adaptive based on payment flow)
    this.monitoringIntervals.set('stripe', setInterval(async () => {
      await this.checkStripeReaderConnection();
    }, this.isPaymentFlow ? CHECK_INTERVALS.STRIPE_READER_PAYMENT : CHECK_INTERVALS.STRIPE_READER_NORMAL));

    // Full health check
    this.monitoringIntervals.set('health', setInterval(async () => {
      await this.performFullHealthCheck();
    }, CHECK_INTERVALS.FULL_HEALTH_CHECK));
  }

  /**
   * Stop connection monitoring
   */
  public stopMonitoring(): void {
    console.log('[ConnectionMonitor] Stopping connection monitoring');

    this.monitoringIntervals.forEach((interval, key) => {
      clearInterval(interval);
    });
    this.monitoringIntervals.clear();
  }

  /**
   * Check all connections
   */
  public async checkAllConnections(): Promise<ConnectionStatus> {
    try {
      console.log('[ConnectionMonitor] Checking all connections...');

      const [internet, database, zorgotechApi, stripeReader] = await Promise.allSettled([
        this.checkInternetConnection(),
        this.checkDatabaseConnection(),
        this.checkZorgotechApiConnection(),
        this.checkStripeReaderConnection(),
      ]);

      const newStatus: ConnectionStatus = {
        internet: internet.status === 'fulfilled' ? internet.value : false,
        database: database.status === 'fulfilled' ? database.value : false,
        zorgotechApi: zorgotechApi.status === 'fulfilled' ? zorgotechApi.value : false,
        stripeReader: stripeReader.status === 'fulfilled' ? stripeReader.value : false,
        lastChecked: new Date(),
      };

      // Compare with previous status and handle changes
      this.handleConnectionStatusChange(newStatus);

      this.connectionStatus = newStatus;

      // Update Zustand store
      useConnectionStore.getState().setConnectionStatus(newStatus);

      return newStatus;
    } catch (error) {
      console.error('[ConnectionMonitor] Failed to check all connections:', error);
      throw error;
    }
  }

  /**
   * Check internet connectivity
   */
  private async checkInternetConnection(): Promise<boolean> {
    try {
      // Use NetInfo for primary check
      const netInfo = await NetInfo.fetch();

      if (!netInfo.isConnected) {
        return false;
      }

      // Secondary check with actual network request
      const response = await fetch('https://www.google.com', {
        method: 'HEAD',
        timeout: 5000,
      });

      return response.ok;
    } catch (error) {
      console.warn('[ConnectionMonitor] Internet check failed:', error);
      return false;
    }
  }

  /**
   * Check database connection
   */
  private async checkDatabaseConnection(): Promise<boolean> {
    try {
      const response = await fetch(`${config.SUPABASE_URL}/health`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.SUPABASE_ANON_KEY}`,
        },
        timeout: 5000,
      });

      return response.ok;
    } catch (error) {
      console.warn('[ConnectionMonitor] Database check failed:', error);
      return false;
    }
  }

  /**
   * Check Zorgotech API connection
   */
  private async checkZorgotechApiConnection(): Promise<boolean> {
    try {
      // Use a lightweight health endpoint
      const response = await fetch(`${config.SUPABASE_URL}/api/health`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 5000,
      });

      return response.ok;
    } catch (error) {
      console.warn('[ConnectionMonitor] Zorgotech API check failed:', error);
      return false;
    }
  }

  /**
   * Check Stripe reader connection
   */
  public async checkStripeReaderConnection(): Promise<boolean> {
    try {
      const reader = await StripeTerminal.getConnectedReader();
      return reader !== null;
    } catch (error) {
      console.warn('[ConnectionMonitor] Stripe reader check failed:', error);
      return false;
    }
  }

  /**
   * Attempt to reconnect Stripe reader
   */
  public async reconnectStripeReader(): Promise<boolean> {
    try {
      console.log('[ConnectionMonitor] Attempting to reconnect Stripe reader...');

      // First try to get the last known reader
      const readers = await StripeTerminal.discoverReaders({
        discoveryMethod: 'bluetoothScan',
        simulated: false,
      });

      if (readers.length === 0) {
        console.warn('[ConnectionMonitor] No readers found during reconnection');
        return false;
      }

      // Connect to the first available reader
      const reader = await StripeTerminal.connectBluetoothReader({
        reader: readers[0],
        locationId: '1', // This should come from restaurant data
      });

      console.log('[ConnectionMonitor] Stripe reader reconnected successfully');
      return true;
    } catch (error) {
      console.error('[ConnectionMonitor] Stripe reader reconnection failed:', error);
      return false;
    }
  }

  /**
   * Check critical connections (database and API)
   */
  private async checkCriticalConnections(): Promise<void> {
    const [database, zorgotechApi] = await Promise.allSettled([
      this.checkDatabaseConnection(),
      this.checkZorgotechApiConnection(),
    ]);

    const newDatabase = database.status === 'fulfilled' ? database.value : false;
    const newZorgotechApi = zorgotechApi.status === 'fulfilled' ? zorgotechApi.value : false;

    // Handle individual connection changes
    if (newDatabase !== this.connectionStatus.database) {
      this.handleIndividualConnectionChange('database', newDatabase);
    }

    if (newZorgotechApi !== this.connectionStatus.zorgotechApi) {
      this.handleIndividualConnectionChange('zorgotechApi', newZorgotechApi);
    }

    // Update status
    this.connectionStatus.database = newDatabase;
    this.connectionStatus.zorgotechApi = newZorgotechApi;
    this.connectionStatus.lastChecked = new Date();
  }

  /**
   * Handle connection status changes
   */
  private handleConnectionStatusChange(newStatus: ConnectionStatus): void {
    const previousStatus = this.connectionStatus;

    // Check for any connection losses
    const lostConnections: ConnectionType[] = [];
    const restoredConnections: ConnectionType[] = [];

    (Object.keys(newStatus) as Array<keyof ConnectionStatus>).forEach((key) => {
      if (key === 'lastChecked') return;

      const connectionType = key as ConnectionType;
      const wasConnected = previousStatus[connectionType];
      const isConnected = newStatus[connectionType];

      if (wasConnected && !isConnected) {
        lostConnections.push(connectionType);
      } else if (!wasConnected && isConnected) {
        restoredConnections.push(connectionType);
      }
    });

    // Handle lost connections
    if (lostConnections.length > 0) {
      console.warn('[ConnectionMonitor] Lost connections:', lostConnections);
      this.handleConnectionLoss(lostConnections);
    }

    // Handle restored connections
    if (restoredConnections.length > 0) {
      console.log('[ConnectionMonitor] Restored connections:', restoredConnections);
      this.handleConnectionRestored(restoredConnections);
    }
  }

  /**
   * Handle individual connection changes
   */
  private handleIndividualConnectionChange(connectionType: ConnectionType, isConnected: boolean): void {
    if (isConnected) {
      this.handleConnectionRestored([connectionType]);
    } else {
      this.handleConnectionLoss([connectionType]);
    }
  }

  /**
   * Handle connection loss
   */
  private handleConnectionLoss(connectionTypes: ConnectionType[]): void {
    console.log(`[ConnectionMonitor] Handling connection loss:`, connectionTypes);

    // Capture user state before showing modal
    this.captureUserState();

    // Update Zustand store with reconnection state
    useConnectionStore.getState().setReconnecting(true, 0);
    useConnectionStore.getState().setFailedConnections(connectionTypes);

    // Show reconnection modal
    this.showReconnectionModal(connectionTypes);

    // Start reconnection attempts
    this.attemptReconnection(connectionTypes);

    // Emit connection lost event
    DeviceEventEmitter.emit(CONNECTION_EVENTS.CONNECTION_LOST, {
      lostConnections: connectionTypes,
      timestamp: new Date(),
    });
  }

  /**
   * Handle connection restored
   */
  private handleConnectionRestored(connectionTypes: ConnectionType[]): void {
    console.log(`[ConnectionMonitor] Handling connection restored:`, connectionTypes);

    // If all critical connections are restored, hide modal and restore user state
    if (this.isFullyConnected() && this.isReconnecting) {
      this.hideReconnectionModal();
      this.restoreUserState();
      this.isReconnecting = false;

      // Update Zustand store - reconnection complete
      useConnectionStore.getState().setReconnecting(false, 100);
      useConnectionStore.getState().setFailedConnections([]);

      // Reset reconnection attempts
      connectionTypes.forEach(type => {
        this.reconnectionAttempts.set(type, 0);
      });
    }

    // Emit connection restored event
    DeviceEventEmitter.emit(CONNECTION_EVENTS.CONNECTION_RESTORED, {
      restoredConnections: connectionTypes,
      timestamp: new Date(),
    });
  }

  /**
   * Capture user state before showing reconnection modal
   */
  private captureUserState(): void {
    try {
      // Capture actual navigation and payment state
      this.userStateSnapshot = {
        route: this.getCurrentRoute(),
        segments: this.getCurrentSegments(),
        canGoBack: this.getCanGoBack(),
        paymentData: this.capturePaymentState(),
        timestamp: new Date(),
      };

      console.log('[ConnectionMonitor] User state captured');
    } catch (error) {
      console.error('[ConnectionMonitor] Failed to capture user state:', error);
    }
  }

  /**
   * Get current route using expo-router
   */
  private getCurrentRoute(): string {
    try {
      // Note: This would need to be called from a component context
      // For now, return a default route
      return '/';
    } catch (error) {
      return '/';
    }
  }

  /**
   * Get current segments using expo-router
   */
  private getCurrentSegments(): string[] {
    try {
      // Note: This would need to be called from a component context
      // For now, return empty array
      return [];
    } catch (error) {
      return [];
    }
  }

  /**
   * Check if navigation can go back
   */
  private getCanGoBack(): boolean {
    try {
      // Note: This would need to be called from a component context
      // For now, return false
      return false;
    } catch (error) {
      return false;
    }
  }

  /**
   * Capture current payment progress state
   */
  private capturePaymentState(): any {
    try {
      // Get current payment progress state from zustand store
      const { usePaymentProgressStore } = require('../store/paymentProgressStore');
      const paymentState = usePaymentProgressStore.getState();
      return {
        currentStep: paymentState.currentStep,
        paymentAttempts: paymentState.paymentAttempts,
        orderTotal: paymentState.orderTotal,
        paymentIntent: paymentState.paymentIntent,
        savedOrderState: paymentState.savedOrderState,
      };
    } catch (error) {
      console.warn('[ConnectionMonitor] Failed to capture payment state:', error);
      return {};
    }
  }

  /**
   * Restore user state after reconnection
   */
  private restoreUserState(): void {
    try {
      if (!this.userStateSnapshot) {
        console.log('[ConnectionMonitor] No user state to restore');
        return;
      }

      console.log('[ConnectionMonitor] Restoring user state');

      // Emit event for UI components to restore state
      DeviceEventEmitter.emit('restore_user_state', this.userStateSnapshot);

      // Clear the snapshot
      this.userStateSnapshot = null;
    } catch (error) {
      console.error('[ConnectionMonitor] Failed to restore user state:', error);
    }
  }

  /**
   * Show reconnection modal
   */
  private showReconnectionModal(reconnectingTo: ConnectionType[]): void {
    console.log('[ConnectionMonitor] Showing reconnection modal');

    this.isReconnecting = true;

    const modalData: ReconnectionModal = {
      show: true,
      message: 'Hold tight, we\'re getting everything back online',
      reconnectingTo: reconnectingTo.map(type => this.getConnectionDisplayName(type)),
      progress: 0,
    };

    DeviceEventEmitter.emit(CONNECTION_EVENTS.SHOW_RECONNECTION_MODAL, modalData);
  }

  /**
   * Hide reconnection modal
   */
  private hideReconnectionModal(): void {
    console.log('[ConnectionMonitor] Hiding reconnection modal');

    DeviceEventEmitter.emit(CONNECTION_EVENTS.HIDE_RECONNECTION_MODAL);
  }

  /**
   * Update reconnection progress
   */
  private updateReconnectionProgress(progress: number): void {
    const normalizedProgress = Math.min(100, Math.max(0, progress));

    // Update Zustand store
    useConnectionStore.getState().setReconnectionProgress(normalizedProgress);

    DeviceEventEmitter.emit(CONNECTION_EVENTS.UPDATE_RECONNECTION_PROGRESS, {
      progress: normalizedProgress,
    });
  }

  /**
   * Attempt reconnection for lost connections
   */
  private async attemptReconnection(connectionTypes: ConnectionType[]): Promise<void> {
    console.log('[ConnectionMonitor] Starting reconnection attempts');

    for (const connectionType of connectionTypes) {
      const currentAttempts = this.reconnectionAttempts.get(connectionType) || 0;

      if (currentAttempts >= RECONNECTION_CONFIG.MAX_ATTEMPTS) {
        console.warn(`[ConnectionMonitor] Max reconnection attempts reached for ${connectionType}`);
        continue;
      }

      // Calculate delay with exponential backoff
      const delay = Math.min(
        RECONNECTION_CONFIG.INITIAL_DELAY * Math.pow(RECONNECTION_CONFIG.EXPONENTIAL_BASE, currentAttempts),
        RECONNECTION_CONFIG.MAX_DELAY
      );

      setTimeout(async () => {
        await this.attemptSingleReconnection(connectionType);
      }, delay);
    }
  }

  /**
   * Attempt reconnection for a single connection type
   */
  private async attemptSingleReconnection(connectionType: ConnectionType): Promise<void> {
    const currentAttempts = this.reconnectionAttempts.get(connectionType) || 0;
    this.reconnectionAttempts.set(connectionType, currentAttempts + 1);

    console.log(`[ConnectionMonitor] Reconnection attempt ${currentAttempts + 1} for ${connectionType}`);

    let success = false;

    try {
      switch (connectionType) {
        case 'internet':
          success = await this.checkInternetConnection();
          break;
        case 'database':
          success = await this.checkDatabaseConnection();
          break;
        case 'zorgotechApi':
          success = await this.checkZorgotechApiConnection();
          break;
        case 'stripeReader':
          success = await this.reconnectStripeReader();
          break;
      }

      if (success) {
        console.log(`[ConnectionMonitor] Reconnection successful for ${connectionType}`);
        this.connectionStatus[connectionType] = true;
        this.handleConnectionRestored([connectionType]);
      } else {
        console.log(`[ConnectionMonitor] Reconnection failed for ${connectionType}`);
        // Schedule next attempt if under max attempts
        if (currentAttempts < RECONNECTION_CONFIG.MAX_ATTEMPTS - 1) {
          this.attemptReconnection([connectionType]);
        }
      }

      // Update progress
      const totalConnections = Object.keys(this.connectionStatus).length - 1; // Exclude lastChecked
      const connectedCount = Object.values(this.connectionStatus).filter((connected, index) =>
        index < totalConnections && connected
      ).length;
      const progress = (connectedCount / totalConnections) * 100;
      this.updateReconnectionProgress(progress);

    } catch (error) {
      console.error(`[ConnectionMonitor] Reconnection error for ${connectionType}:`, error);
    }
  }

  /**
   * Perform full health check
   */
  private async performFullHealthCheck(): Promise<SystemHealth> {
    console.log('[ConnectionMonitor] Performing full health check');

    const healthChecks: HealthCheckResult[] = [];

    // Check each service individually with timing
    const services = [
      { name: 'internet', checker: () => this.checkInternetConnection() },
      { name: 'database', checker: () => this.checkDatabaseConnection() },
      { name: 'zorgotechApi', checker: () => this.checkZorgotechApiConnection() },
      { name: 'stripeReader', checker: () => this.checkStripeReaderConnection() },
    ];

    for (const service of services) {
      const startTime = Date.now();

      try {
        const isHealthy = await service.checker();
        const responseTime = Date.now() - startTime;

        healthChecks.push({
          service: service.name,
          status: isHealthy ? 'healthy' : 'unhealthy',
          responseTime,
          lastCheck: new Date(),
        });
      } catch (error) {
        const responseTime = Date.now() - startTime;

        healthChecks.push({
          service: service.name,
          status: 'unhealthy',
          responseTime,
          lastCheck: new Date(),
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    // Determine overall health
    const healthyCount = healthChecks.filter(check => check.status === 'healthy').length;
    let overall: SystemHealth['overall'];

    if (healthyCount === healthChecks.length) {
      overall = 'healthy';
    } else if (healthyCount >= healthChecks.length / 2) {
      overall = 'degraded';
    } else {
      overall = 'unhealthy';
    }

    const systemHealth: SystemHealth = {
      overall,
      checks: healthChecks,
      lastUpdate: new Date(),
    };

    // Emit health check complete event
    DeviceEventEmitter.emit(CONNECTION_EVENTS.HEALTH_CHECK_COMPLETE, systemHealth);

    return systemHealth;
  }

  /**
   * Set payment flow status (affects monitoring intervals)
   */
  public setPaymentFlow(isPaymentFlow: boolean): void {
    if (this.isPaymentFlow !== isPaymentFlow) {
      console.log(`[ConnectionMonitor] Payment flow status changed: ${isPaymentFlow}`);
      this.isPaymentFlow = isPaymentFlow;

      // Restart Stripe reader monitoring with new interval
      if (this.monitoringIntervals.has('stripe')) {
        clearInterval(this.monitoringIntervals.get('stripe')!);
        this.monitoringIntervals.set('stripe', setInterval(async () => {
          await this.checkStripeReaderConnection();
        }, this.isPaymentFlow ? CHECK_INTERVALS.STRIPE_READER_PAYMENT : CHECK_INTERVALS.STRIPE_READER_NORMAL));
      }
    }
  }

  /**
   * Check if all connections are healthy
   */
  public isFullyConnected(): boolean {
    return this.connectionStatus.internet &&
           this.connectionStatus.database &&
           this.connectionStatus.zorgotechApi &&
           this.connectionStatus.stripeReader;
  }

  /**
   * Get current connection status
   */
  public getConnectionStatus(): ConnectionStatus {
    return { ...this.connectionStatus };
  }

  /**
   * Get failed connections
   */
  public getFailedConnections(): ConnectionType[] {
    const failed: ConnectionType[] = [];

    (Object.keys(this.connectionStatus) as Array<keyof ConnectionStatus>).forEach((key) => {
      if (key === 'lastChecked') return;

      const connectionType = key as ConnectionType;
      if (!this.connectionStatus[connectionType]) {
        failed.push(connectionType);
      }
    });

    return failed;
  }

  /**
   * Get connection display name
   */
  private getConnectionDisplayName(connectionType: ConnectionType): string {
    const displayNames: Record<ConnectionType, string> = {
      internet: 'Internet Connection',
      database: 'Database',
      zorgotechApi: 'Zorgotech API',
      stripeReader: 'Card Reader',
    };

    return displayNames[connectionType] || connectionType;
  }

  /**
   * Setup app state listener
   */
  private setupAppStateListener(): void {
    this.appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        console.log('[ConnectionMonitor] App became active, checking connections');
        this.checkAllConnections();
      }
    });
  }

  /**
   * Setup network listener
   */
  private setupNetworkListener(): void {
    this.netInfoUnsubscribe = NetInfo.addEventListener(state => {
      console.log('[ConnectionMonitor] Network state changed:', state.isConnected);

      if (state.isConnected !== this.connectionStatus.internet) {
        this.handleIndividualConnectionChange('internet', !!state.isConnected);
      }
    });
  }

  /**
   * Add event listener
   */
  public addEventListener(eventType: keyof typeof CONNECTION_EVENTS, callback: (data?: any) => void): void {
    DeviceEventEmitter.addListener(CONNECTION_EVENTS[eventType], callback);
  }

  /**
   * Remove event listener
   */
  public removeEventListener(eventType: keyof typeof CONNECTION_EVENTS, callback: (data?: any) => void): void {
    DeviceEventEmitter.removeListener(CONNECTION_EVENTS[eventType], callback);
  }

  /**
   * Cleanup resources
   */
  public destroy(): void {
    console.log('[ConnectionMonitor] Destroying connection monitor');

    this.stopMonitoring();

    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
    }

    if (this.netInfoUnsubscribe) {
      this.netInfoUnsubscribe();
    }

    // Remove all event listeners
    Object.values(CONNECTION_EVENTS).forEach(eventName => {
      DeviceEventEmitter.removeAllListeners(eventName);
    });

    console.log('[ConnectionMonitor] Cleanup complete');
  }

  /**
   * Get event constants for external use
   */
  public static getEventConstants() {
    return CONNECTION_EVENTS;
  }
}