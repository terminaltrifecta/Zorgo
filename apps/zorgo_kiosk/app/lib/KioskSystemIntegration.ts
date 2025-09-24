/**
 * KIOSK SYSTEM INTEGRATION & TESTING
 *
 * This file demonstrates how to integrate all kiosk stability and utility components
 * and provides testing utilities to ensure everything works correctly.
 */

import { DeviceEventEmitter } from 'react-native';
import { KioskManager } from './KioskManager';
import { usePaymentProgressStore } from '../store/paymentProgressStore';
import type {
  RestaurantData,
  ConnectionStatus,
  KioskStatus,
  PaymentStep,
  IntegrationTestResult,
  SystemIntegrationStatus
} from '../types/kiosk';

export class KioskSystemIntegration {
  private static instance: KioskSystemIntegration;
  private kioskManager: KioskManager;
  private testResults: IntegrationTestResult[] = [];
  private eventListeners: Map<string, any> = new Map();

  private constructor() {
    this.kioskManager = KioskManager.getInstance();
    this.setupSystemEventListeners();
  }

  public static getInstance(): KioskSystemIntegration {
    if (!KioskSystemIntegration.instance) {
      KioskSystemIntegration.instance = new KioskSystemIntegration();
    }
    return KioskSystemIntegration.instance;
  }

  /**
   * Initialize the complete kiosk system
   */
  public async initializeKioskSystem(): Promise<SystemIntegrationStatus> {
    try {
      console.log('[KioskSystemIntegration] Starting complete system initialization...');

      // Clear previous test results
      this.testResults = [];

      // Initialize the main kiosk manager
      await this.kioskManager.initialize();

      // Run integration tests
      await this.runIntegrationTests();

      // Get system health
      const systemHealth = await this.kioskManager.performHealthCheck();

      const status: SystemIntegrationStatus = {
        isReady: this.kioskManager.isReady(),
        allTestsPassed: this.testResults.every(test => test.status === 'passed'),
        testResults: this.testResults,
        systemHealth,
        lastUpdate: new Date(),
      };

      console.log('[KioskSystemIntegration] System initialization complete');
      return status;

    } catch (error) {
      console.error('[KioskSystemIntegration] System initialization failed:', error);

      this.addTestResult('system', 'failed', `System initialization failed: ${error}`);

      return {
        isReady: false,
        allTestsPassed: false,
        testResults: this.testResults,
        systemHealth: { overall: 'unhealthy', details: { error } },
        lastUpdate: new Date(),
      };
    }
  }

  /**
   * Run comprehensive integration tests
   */
  private async runIntegrationTests(): Promise<void> {
    console.log('[KioskSystemIntegration] Running integration tests...');

    // Test restaurant data management
    await this.testRestaurantDataIntegration();

    // Test authentication persistence
    await this.testAuthenticationIntegration();

    // Test inactivity management
    await this.testInactivityIntegration();

    // Test payment progress tracking
    await this.testPaymentProgressIntegration();

    // Test connection monitoring
    await this.testConnectionMonitoringIntegration();

    // Test remote management
    await this.testRemoteManagementIntegration();

    // Test system orchestration
    await this.testSystemOrchestrationIntegration();

    console.log('[KioskSystemIntegration] Integration tests complete');
  }

  /**
   * Test restaurant data management integration
   */
  private async testRestaurantDataIntegration(): Promise<void> {
    try {
      console.log('[KioskSystemIntegration] Testing restaurant data integration...');

      const restaurantData = this.kioskManager.getRestaurantData();

      if (!restaurantData) {
        this.addTestResult('restaurantData', 'failed', 'No restaurant data available');
        return;
      }

      // Validate required fields
      const requiredFields = ['franchiseId', 'locationId', 'kioskId', 'restaurantName'];
      const missingFields = requiredFields.filter(field => !restaurantData[field as keyof RestaurantData]);

      if (missingFields.length > 0) {
        this.addTestResult('restaurantData', 'failed',
          `Missing required fields: ${missingFields.join(', ')}`);
        return;
      }

      // Test data persistence
      const managers = this.kioskManager.getManagers();
      const isReady = managers.restaurantData.isReady();

      if (!isReady) {
        this.addTestResult('restaurantData', 'failed', 'Restaurant data manager not ready');
        return;
      }

      this.addTestResult('restaurantData', 'passed',
        `Restaurant data loaded successfully: ${restaurantData.restaurantName}`, {
        franchiseId: restaurantData.franchiseId,
        locationId: restaurantData.locationId,
        kioskId: restaurantData.kioskId,
      });

    } catch (error) {
      this.addTestResult('restaurantData', 'failed', `Restaurant data test failed: ${error}`);
    }
  }

  /**
   * Test authentication integration
   */
  private async testAuthenticationIntegration(): Promise<void> {
    try {
      console.log('[KioskSystemIntegration] Testing authentication integration...');

      const managers = this.kioskManager.getManagers();
      const authManager = managers.authentication;

      if (!authManager.isReady()) {
        this.addTestResult('authentication', 'failed', 'Authentication manager not ready');
        return;
      }

      // Check if authenticated (may or may not be, both are valid states)
      const isAuthenticated = authManager.isAuthenticated();
      const setupComplete = await authManager.isSetupComplete();

      if (isAuthenticated) {
        const authData = authManager.getAuthData();
        if (!authData) {
          this.addTestResult('authentication', 'failed', 'Authenticated but no auth data available');
          return;
        }

        // Check token expiration
        const now = new Date();
        const expiresAt = new Date(authData.expiresAt);
        const timeUntilExpiry = expiresAt.getTime() - now.getTime();

        if (timeUntilExpiry <= 0) {
          this.addTestResult('authentication', 'warning', 'Auth token expired');
        } else {
          this.addTestResult('authentication', 'passed',
            `Authentication active, token expires in ${Math.round(timeUntilExpiry / 1000 / 60)} minutes`, {
            setupComplete,
            expiresAt: authData.expiresAt,
          });
        }
      } else {
        this.addTestResult('authentication', 'passed',
          `Authentication manager ready (not authenticated)`, {
          setupComplete,
        });
      }

    } catch (error) {
      this.addTestResult('authentication', 'failed', `Authentication test failed: ${error}`);
    }
  }

  /**
   * Test inactivity management integration
   */
  private async testInactivityIntegration(): Promise<void> {
    try {
      console.log('[KioskSystemIntegration] Testing inactivity integration...');

      const managers = this.kioskManager.getManagers();
      const inactivityManager = managers.inactivity;

      const isActive = inactivityManager.isManagerActive();
      const timeoutDuration = inactivityManager.getTimeoutDuration();
      const warningDuration = inactivityManager.getWarningDuration();

      if (!isActive) {
        this.addTestResult('inactivity', 'failed', 'Inactivity manager not active');
        return;
      }

      // Test timer reset functionality
      inactivityManager.resetTimer();

      // Validate configuration
      if (timeoutDuration < 10 || timeoutDuration > 300) {
        this.addTestResult('inactivity', 'warning',
          `Unusual timeout duration: ${timeoutDuration} seconds`);
      } else {
        this.addTestResult('inactivity', 'passed',
          `Inactivity manager active with ${timeoutDuration}s timeout`, {
          timeoutDuration,
          warningDuration,
          isActive,
        });
      }

    } catch (error) {
      this.addTestResult('inactivity', 'failed', `Inactivity test failed: ${error}`);
    }
  }

  /**
   * Test payment progress integration
   */
  private async testPaymentProgressIntegration(): Promise<void> {
    try {
      console.log('[KioskSystemIntegration] Testing payment progress integration...');

      const store = usePaymentProgressStore.getState();

      // Test basic store functionality
      const currentStep = store.currentStep;
      const debugInfo = store.getDebugInfo();

      // Test store methods
      const canProceed = store.canProceedToNextStep();
      const stepDescription = store.getStepDescription();

      // Test state persistence
      if (typeof store.resetProgress !== 'function') {
        this.addTestResult('paymentProgress', 'failed', 'Payment store missing essential methods');
        return;
      }

      // Test step validation
      const validSteps: PaymentStep[] = [
        'reader-connecting', 'reader-ready', 'awaiting-payment', 'card-detected',
        'processing-payment', 'payment-success', 'payment-failed', 'payment-cancelled',
        'reader-error', 'reader-updating'
      ];

      if (!validSteps.includes(currentStep)) {
        this.addTestResult('paymentProgress', 'failed', `Invalid payment step: ${currentStep}`);
        return;
      }

      this.addTestResult('paymentProgress', 'passed',
        `Payment progress store operational`, {
        currentStep,
        stepDescription,
        canProceed,
        debugInfo,
      });

    } catch (error) {
      this.addTestResult('paymentProgress', 'failed', `Payment progress test failed: ${error}`);
    }
  }

  /**
   * Test connection monitoring integration
   */
  private async testConnectionMonitoringIntegration(): Promise<void> {
    try {
      console.log('[KioskSystemIntegration] Testing connection monitoring integration...');

      const connectionStatus = await this.kioskManager.checkAllConnections();

      // Validate connection status structure
      const requiredConnections = ['internet', 'database', 'zorgotechApi', 'stripeReader'];
      const missingConnections = requiredConnections.filter(
        conn => connectionStatus[conn as keyof ConnectionStatus] === undefined
      );

      if (missingConnections.length > 0) {
        this.addTestResult('connectionMonitoring', 'failed',
          `Missing connection checks: ${missingConnections.join(', ')}`);
        return;
      }

      // Count healthy connections
      const healthyConnections = requiredConnections.filter(
        conn => connectionStatus[conn as keyof ConnectionStatus] === true
      ).length;

      const connectionHealth = healthyConnections / requiredConnections.length;

      if (connectionHealth === 1) {
        this.addTestResult('connectionMonitoring', 'passed',
          'All connections healthy', connectionStatus);
      } else if (connectionHealth >= 0.75) {
        this.addTestResult('connectionMonitoring', 'warning',
          `${healthyConnections}/${requiredConnections.length} connections healthy`, connectionStatus);
      } else {
        this.addTestResult('connectionMonitoring', 'failed',
          `Only ${healthyConnections}/${requiredConnections.length} connections healthy`, connectionStatus);
      }

    } catch (error) {
      this.addTestResult('connectionMonitoring', 'failed', `Connection monitoring test failed: ${error}`);
    }
  }

  /**
   * Test remote management integration
   */
  private async testRemoteManagementIntegration(): Promise<void> {
    try {
      console.log('[KioskSystemIntegration] Testing remote management integration...');

      const managers = this.kioskManager.getManagers();
      const remoteManager = managers.remoteManagement;

      if (!remoteManager.isReady()) {
        this.addTestResult('remoteManagement', 'failed', 'Remote management not ready');
        return;
      }

      const settings = remoteManager.getKioskSettings();
      const isEnabled = remoteManager.isKioskEnabled();
      const availableCommands = remoteManager.getAvailableCommands();

      // Validate settings structure
      const requiredSettings = ['isActive', 'inactivityTimeout'];
      const missingSettings = requiredSettings.filter(
        setting => settings[setting as keyof typeof settings] === undefined
      );

      if (missingSettings.length > 0) {
        this.addTestResult('remoteManagement', 'failed',
          `Missing settings: ${missingSettings.join(', ')}`);
        return;
      }

      // Test command checking (don't wait for result)
      remoteManager.checkForSettingsUpdates().catch(() => {
        // Command checking might fail if server is unreachable, which is okay for testing
      });

      this.addTestResult('remoteManagement', 'passed',
        `Remote management operational`, {
        isEnabled,
        settings,
        availableCommands,
      });

    } catch (error) {
      this.addTestResult('remoteManagement', 'failed', `Remote management test failed: ${error}`);
    }
  }

  /**
   * Test system orchestration integration
   */
  private async testSystemOrchestrationIntegration(): Promise<void> {
    try {
      console.log('[KioskSystemIntegration] Testing system orchestration integration...');

      // Test KioskManager status
      const isReady = this.kioskManager.isReady();
      const isOperational = this.kioskManager.isOperational();
      const kioskStatus = this.kioskManager.getKioskStatus();
      const componentStatus = this.kioskManager.getComponentStatus();

      if (!isReady) {
        this.addTestResult('systemOrchestration', 'failed', 'Kiosk manager not ready');
        return;
      }

      // Check component status
      const totalComponents = Object.keys(componentStatus).length;
      const readyComponents = Object.values(componentStatus).filter(status => status).length;

      if (readyComponents !== totalComponents) {
        this.addTestResult('systemOrchestration', 'warning',
          `${readyComponents}/${totalComponents} components ready`, {
          componentStatus,
          kioskStatus,
        });
      } else {
        this.addTestResult('systemOrchestration', 'passed',
          `All ${totalComponents} components orchestrated successfully`, {
          isReady,
          isOperational,
          componentStatus,
          kioskStatus,
        });
      }

    } catch (error) {
      this.addTestResult('systemOrchestration', 'failed', `System orchestration test failed: ${error}`);
    }
  }

  /**
   * Setup system event listeners for monitoring
   */
  private setupSystemEventListeners(): void {
    const kioskEvents = KioskManager.getEventConstants();

    // Listen for kiosk ready event
    const kioskReadyListener = (data: any) => {
      console.log('[KioskSystemIntegration] Kiosk ready event received:', data);
    };
    DeviceEventEmitter.addListener(kioskEvents.KIOSK_READY, kioskReadyListener);
    this.eventListeners.set('kioskReady', kioskReadyListener);

    // Listen for maintenance mode changes
    const maintenanceModeListener = (data: any) => {
      console.log('[KioskSystemIntegration] Maintenance mode changed:', data);
    };
    DeviceEventEmitter.addListener(kioskEvents.MAINTENANCE_MODE_CHANGED, maintenanceModeListener);
    this.eventListeners.set('maintenanceMode', maintenanceModeListener);

    // Listen for component status changes
    const componentStatusListener = (data: any) => {
      console.log('[KioskSystemIntegration] Component status changed:', data);
    };
    DeviceEventEmitter.addListener(kioskEvents.COMPONENT_STATUS_CHANGED, componentStatusListener);
    this.eventListeners.set('componentStatus', componentStatusListener);
  }

  /**
   * Add test result
   */
  private addTestResult(component: string, status: 'passed' | 'failed' | 'warning',
                       message: string, details?: any): void {
    const result: IntegrationTestResult = {
      component,
      status,
      message,
      timestamp: new Date(),
      details,
    };

    this.testResults.push(result);
    console.log(`[KioskSystemIntegration] ${component.toUpperCase()}: ${status.toUpperCase()} - ${message}`);
  }

  /**
   * Get integration test results
   */
  public getTestResults(): IntegrationTestResult[] {
    return [...this.testResults];
  }

  /**
   * Get system integration status
   */
  public async getSystemStatus(): Promise<SystemIntegrationStatus> {
    try {
      const systemHealth = await this.kioskManager.performHealthCheck();

      return {
        isReady: this.kioskManager.isReady(),
        allTestsPassed: this.testResults.every(test => test.status === 'passed'),
        testResults: this.testResults,
        systemHealth,
        lastUpdate: new Date(),
      };
    } catch (error) {
      return {
        isReady: false,
        allTestsPassed: false,
        testResults: this.testResults,
        systemHealth: { overall: 'unhealthy', details: { error } },
        lastUpdate: new Date(),
      };
    }
  }

  /**
   * Demonstrate kiosk functionality
   */
  public async demonstrateKioskFunctionality(): Promise<void> {
    console.log('[KioskSystemIntegration] Demonstrating kiosk functionality...');

    try {
      // 1. Show restaurant data
      const restaurantData = this.kioskManager.getRestaurantData();
      console.log('Restaurant Data:', restaurantData);

      // 2. Show connection status
      const connections = await this.kioskManager.checkAllConnections();
      console.log('Connection Status:', connections);

      // 3. Demonstrate inactivity timer reset
      this.kioskManager.resetInactivityTimer();
      console.log('Inactivity timer reset');

      // 4. Show payment progress
      const paymentStore = usePaymentProgressStore.getState();
      console.log('Payment Progress:', paymentStore.getDebugInfo());

      // 5. Show remote management status
      const managers = this.kioskManager.getManagers();
      const remoteSettings = managers.remoteManagement.getKioskSettings();
      console.log('Remote Settings:', remoteSettings);

      // 6. Show overall kiosk status
      const kioskStatus = this.kioskManager.getKioskStatus();
      console.log('Kiosk Status:', kioskStatus);

      console.log('[KioskSystemIntegration] Demonstration complete');

    } catch (error) {
      console.error('[KioskSystemIntegration] Demonstration failed:', error);
    }
  }

  /**
   * Cleanup event listeners
   */
  public cleanup(): void {
    console.log('[KioskSystemIntegration] Cleaning up event listeners...');

    this.eventListeners.forEach((listener, eventType) => {
      DeviceEventEmitter.removeListener(eventType, listener);
    });

    this.eventListeners.clear();
    console.log('[KioskSystemIntegration] Cleanup complete');
  }
}

// Export convenience functions for easy integration
export const initializeKiosk = async (): Promise<SystemIntegrationStatus> => {
  const integration = KioskSystemIntegration.getInstance();
  return await integration.initializeKioskSystem();
};

export const getKioskStatus = async (): Promise<SystemIntegrationStatus> => {
  const integration = KioskSystemIntegration.getInstance();
  return await integration.getSystemStatus();
};

export const demonstrateKiosk = async (): Promise<void> => {
  const integration = KioskSystemIntegration.getInstance();
  await integration.demonstrateKioskFunctionality();
};

export default KioskSystemIntegration;