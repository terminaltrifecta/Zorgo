import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceEventEmitter } from 'react-native';
import { Updates } from 'expo-updates';
import { supabase } from './supabase';
import { useKioskStore } from '../store/kioskStore';
import type {
  AvailableCommands,
  KioskSettings,
  RemoteCommand,
  KioskStatus
} from '../types/kiosk';
import { config } from '../config/environment';

// Storage keys
const STORAGE_KEYS = {
  KIOSK_SETTINGS: 'kiosk_settings',
  LAST_COMMAND_CHECK: 'last_command_check',
  PENDING_COMMANDS: 'pending_commands',
  KIOSK_STATUS: 'kiosk_status',
};

// Default settings
const DEFAULT_SETTINGS: KioskSettings = {
  isActive: true,
  inactivityTimeout: 60,
  lastUpdated: new Date(),
};

// Remote management events
const REMOTE_EVENTS = {
  SETTINGS_UPDATED: 'remote_settings_updated',
  KIOSK_DISABLED: 'remote_kiosk_disabled',
  KIOSK_ENABLED: 'remote_kiosk_enabled',
  TIMEOUT_CHANGED: 'remote_timeout_changed',
  RESTART_REQUEST: 'remote_restart_request',
  STATUS_REPORTED: 'remote_status_reported',
};

// Check interval (2 minutes)
const COMMAND_CHECK_INTERVAL = 2 * 60 * 1000;

export class RemoteManagementSystem {
  private static instance: RemoteManagementSystem;
  private kioskSettings: KioskSettings;
  private checkInterval: NodeJS.Timeout | null = null;
  private isInitialized: boolean = false;
  private pendingCommands: RemoteCommand[] = [];
  private realtimeSubscription: any = null;

  private constructor() {
    this.kioskSettings = DEFAULT_SETTINGS;
  }

  public static getInstance(): RemoteManagementSystem {
    if (!RemoteManagementSystem.instance) {
      RemoteManagementSystem.instance = new RemoteManagementSystem();
    }
    return RemoteManagementSystem.instance;
  }

  /**
   * Initialize the remote management system
   */
  public async initialize(): Promise<void> {
    try {
      console.log('[RemoteManagementSystem] Initializing...');

      // Load existing settings
      await this.loadKioskSettings();

      // Load pending commands
      await this.loadPendingCommands();

      // Execute any pending commands
      await this.executePendingCommands();

      // Start periodic command checking
      this.startCommandChecking();

      // Setup real-time subscription for device changes
      await this.setupRealtimeSubscription();

      this.isInitialized = true;
      console.log('[RemoteManagementSystem] Initialization complete');
    } catch (error) {
      console.error('[RemoteManagementSystem] Initialization failed:', error);
      throw error;
    }
  }

  /**
   * Start periodic command checking
   */
  private startCommandChecking(): void {
    console.log('[RemoteManagementSystem] Starting command checking');

    this.stopCommandChecking(); // Stop any existing checking

    this.checkInterval = setInterval(async () => {
      await this.checkForSettingsUpdates();
    }, COMMAND_CHECK_INTERVAL);

    // Perform initial check
    this.checkForSettingsUpdates();
  }

  /**
   * Setup real-time subscription for device changes
   */
  private async setupRealtimeSubscription(): Promise<void> {
    try {
      // Get kiosk ID from persistent storage
      const { PERSISTENT_KEYS } = await import('../config/storage');
      const setupData = await AsyncStorage.getItem(PERSISTENT_KEYS.RESTAURANT_SETUP);

      if (!setupData) {
        console.warn('[RemoteManagementSystem] No setup data found, skipping real-time subscription');
        return;
      }

      const { kioskId } = JSON.parse(setupData);

      console.log('[RemoteManagementSystem] Setting up real-time subscription for device:', kioskId);

      this.realtimeSubscription = supabase
        .channel('device-changes')
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'devices',
          filter: `device_id=eq.${kioskId}`
        }, (payload) => {
          console.log('[RemoteManagementSystem] Real-time device update received:', payload);
          this.handleRealtimeDeviceUpdate(payload.new);
        })
        .subscribe((status) => {
          console.log('[RemoteManagementSystem] Subscription status:', status);
        });

    } catch (error) {
      console.error('[RemoteManagementSystem] Failed to setup real-time subscription:', error);
      // Don't throw - fallback to polling only
    }
  }

  /**
   * Handle real-time device updates
   */
  private async handleRealtimeDeviceUpdate(deviceData: any): Promise<void> {
    try {
      console.log('[RemoteManagementSystem] Processing real-time device update');

      // Verify this is actually a kiosk device (if device_type_id is included)
      // For now, assume it's valid since it matched our filter

      const remoteSettings: KioskSettings = {
        isActive: deviceData.is_active ?? true,
        inactivityTimeout: this.kioskSettings.inactivityTimeout, // Keep current timeout
        lastUpdated: new Date(),
      };

      // Check if settings have changed
      if (this.hasSettingsChanged(remoteSettings)) {
        console.log('[RemoteManagementSystem] Real-time settings changed, applying updates');
        await this.applyNewSettings(remoteSettings);
      } else {
        console.log('[RemoteManagementSystem] Real-time update had no setting changes');
      }
    } catch (error) {
      console.error('[RemoteManagementSystem] Failed to handle real-time device update:', error);
    }
  }

  /**
   * Stop periodic command checking
   */
  private stopCommandChecking(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  /**
   * Check for settings updates from devices table
   */
  public async checkForSettingsUpdates(): Promise<KioskSettings> {
    try {
      console.log('[RemoteManagementSystem] Checking for settings updates...');

      // Update last check time
      await AsyncStorage.setItem(STORAGE_KEYS.LAST_COMMAND_CHECK, Date.now().toString());

      // Get kiosk ID from persistent storage
      const { PERSISTENT_KEYS } = await import('../config/storage');
      const setupData = await AsyncStorage.getItem(PERSISTENT_KEYS.RESTAURANT_SETUP);

      if (!setupData) {
        console.warn('[RemoteManagementSystem] No setup data found, using default settings');
        return this.kioskSettings;
      }

      const { kioskId } = JSON.parse(setupData);

      // Query devices table for this kiosk
      const { data: device, error: deviceError } = await supabase
        .from('devices')
        .select(`
          is_active,
          device_type_id,
          device_types(name)
        `)
        .eq('device_id', kioskId)
        .single();

      if (deviceError || !device) {
        console.warn('[RemoteManagementSystem] Failed to fetch device data:', deviceError?.message);
        return this.kioskSettings;
      }

      // Verify this is actually a kiosk device
      if (device.device_types?.name !== 'Kiosk') {
        console.warn('[RemoteManagementSystem] Device is not a kiosk, ignoring');
        return this.kioskSettings;
      }

      const remoteSettings: KioskSettings = {
        isActive: device.is_active ?? true,
        inactivityTimeout: this.kioskSettings.inactivityTimeout, // Keep current timeout
        lastUpdated: new Date(),
      };

      // Check if settings have changed
      if (this.hasSettingsChanged(remoteSettings)) {
        console.log('[RemoteManagementSystem] Settings changed, applying updates');
        await this.applyNewSettings(remoteSettings);
      }

      return remoteSettings;
    } catch (error) {
      console.error('[RemoteManagementSystem] Settings check error:', error);
      return this.kioskSettings;
    }
  }

  /**
   * Apply new settings from devices table
   */
  private async applyNewSettings(deviceSettings: KioskSettings): Promise<void> {
    try {
      const previousSettings = { ...this.kioskSettings };

      // Apply settings changes
      await this.saveKioskSettings(deviceSettings);

      // Handle specific setting changes
      await this.handleSettingChanges(previousSettings, deviceSettings);

      // Report status back to server
      await this.reportCurrentStatus();

      console.log('[RemoteManagementSystem] Settings applied successfully');
    } catch (error) {
      console.error('[RemoteManagementSystem] Failed to apply new settings:', error);
      throw error;
    }
  }

  /**
   * Handle specific setting changes
   */
  private async handleSettingChanges(previous: KioskSettings, current: KioskSettings): Promise<void> {
    // Handle active/inactive changes
    if (previous.isActive !== current.isActive) {
      if (current.isActive) {
        await this.handleEnableRequest();
      } else {
        await this.handleDisableRequest();
      }
    }

    // Handle timeout changes
    if (previous.inactivityTimeout !== current.inactivityTimeout) {
      await this.handleTimeoutChange(current.inactivityTimeout);
    }

    // Emit general settings updated event
    DeviceEventEmitter.emit(REMOTE_EVENTS.SETTINGS_UPDATED, {
      previous,
      current,
      timestamp: new Date(),
    });
  }

  /**
   * Handle disable request
   */
  public async handleDisableRequest(duration?: number): Promise<void> {
    try {
      console.log('[RemoteManagementSystem] Handling disable request');

      const newSettings: KioskSettings = {
        ...this.kioskSettings,
        isActive: false,
        lastUpdated: new Date(),
      };

      await this.saveKioskSettings(newSettings);

      // If duration is specified, schedule re-enable
      if (duration && duration > 0) {
        console.log(`[RemoteManagementSystem] Scheduling re-enable in ${duration} minutes`);

        setTimeout(async () => {
          await this.handleEnableRequest();
        }, duration * 60 * 1000);
      }

      // Emit disable event
      DeviceEventEmitter.emit(REMOTE_EVENTS.KIOSK_DISABLED, {
        duration,
        timestamp: new Date(),
      });

      console.log('[RemoteManagementSystem] Kiosk disabled successfully');
    } catch (error) {
      console.error('[RemoteManagementSystem] Failed to disable kiosk:', error);
      throw error;
    }
  }

  /**
   * Handle enable request
   */
  public async handleEnableRequest(): Promise<void> {
    try {
      console.log('[RemoteManagementSystem] Handling enable request');

      const newSettings: KioskSettings = {
        ...this.kioskSettings,
        isActive: true,
        lastUpdated: new Date(),
      };

      await this.saveKioskSettings(newSettings);

      // Emit enable event
      DeviceEventEmitter.emit(REMOTE_EVENTS.KIOSK_ENABLED, {
        timestamp: new Date(),
      });

      console.log('[RemoteManagementSystem] Kiosk enabled successfully');
    } catch (error) {
      console.error('[RemoteManagementSystem] Failed to enable kiosk:', error);
      throw error;
    }
  }

  /**
   * Handle timeout change
   */
  public async handleTimeoutChange(newTimeout: number): Promise<void> {
    try {
      console.log(`[RemoteManagementSystem] Changing timeout to ${newTimeout} seconds`);

      // Validate timeout value
      if (newTimeout < 10 || newTimeout > 300) {
        console.warn('[RemoteManagementSystem] Invalid timeout value, ignoring');
        return;
      }

      const newSettings: KioskSettings = {
        ...this.kioskSettings,
        inactivityTimeout: newTimeout,
        lastUpdated: new Date(),
      };

      await this.saveKioskSettings(newSettings);

      // Emit timeout change event
      DeviceEventEmitter.emit(REMOTE_EVENTS.TIMEOUT_CHANGED, {
        oldTimeout: this.kioskSettings.inactivityTimeout,
        newTimeout,
        timestamp: new Date(),
      });

      console.log('[RemoteManagementSystem] Timeout changed successfully');
    } catch (error) {
      console.error('[RemoteManagementSystem] Failed to change timeout:', error);
      throw error;
    }
  }

  /**
   * Handle restart request
   */
  public async handleRestartRequest(): Promise<void> {
    try {
      console.log('[RemoteManagementSystem] Handling restart request');

      // Emit restart event to allow cleanup
      DeviceEventEmitter.emit(REMOTE_EVENTS.RESTART_REQUEST, {
        timestamp: new Date(),
      });

      // Report status before restart
      await this.reportCurrentStatus();

      // Wait a moment for cleanup
      setTimeout(async () => {
        try {
          // Attempt to reload the app
          if (Updates.isEnabled) {
            await Updates.reloadAsync();
          } else {
            console.warn('[RemoteManagementSystem] Updates not enabled, cannot restart');
          }
        } catch (error) {
          console.error('[RemoteManagementSystem] Failed to restart app:', error);
        }
      }, 2000);

      console.log('[RemoteManagementSystem] Restart initiated');
    } catch (error) {
      console.error('[RemoteManagementSystem] Failed to handle restart:', error);
      throw error;
    }
  }

  /**
   * Report current status to server
   */
  public async reportCurrentStatus(): Promise<void> {
    try {
      console.log('[RemoteManagementSystem] Reporting current status...');

      const status: KioskStatus = {
        isOperational: this.kioskSettings.isActive,
        lastHealthCheck: new Date(),
        activeConnections: {
          internet: true, // Would get from ConnectionMonitor
          database: true,
          zorgotechApi: true,
          stripeReader: true,
          lastChecked: new Date(),
        },
        maintenanceMode: !this.kioskSettings.isActive,
      };

      const response = await fetch(`${config.SUPABASE_URL}/api/kiosk/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.SUPABASE_ANON_KEY}`,
          'X-Kiosk-ID': 'current_kiosk_id', // Should come from RestaurantDataManager
        },
        body: JSON.stringify({
          status,
          settings: this.kioskSettings,
          timestamp: new Date().toISOString(),
        }),
        timeout: 10000,
      });

      if (response.ok) {
        console.log('[RemoteManagementSystem] Status reported successfully');

        // Emit status reported event
        DeviceEventEmitter.emit(REMOTE_EVENTS.STATUS_REPORTED, {
          status,
          timestamp: new Date(),
        });
      } else {
        console.warn('[RemoteManagementSystem] Status report failed:', response.status);
      }
    } catch (error) {
      console.error('[RemoteManagementSystem] Failed to report status:', error);
    }
  }

  /**
   * Load kiosk settings from storage
   */
  private async loadKioskSettings(): Promise<void> {
    try {
      const settingsString = await AsyncStorage.getItem(STORAGE_KEYS.KIOSK_SETTINGS);

      if (settingsString) {
        const loadedSettings = JSON.parse(settingsString) as KioskSettings;

        // Validate settings
        if (this.validateSettings(loadedSettings)) {
          this.kioskSettings = {
            ...loadedSettings,
            lastUpdated: new Date(loadedSettings.lastUpdated),
          };

          // Update Zustand store
          useKioskStore.getState().setKioskSettings(this.kioskSettings);

          console.log('[RemoteManagementSystem] Loaded kiosk settings');
        } else {
          console.warn('[RemoteManagementSystem] Invalid settings, using defaults');
          await this.saveKioskSettings(DEFAULT_SETTINGS);
        }
      } else {
        console.log('[RemoteManagementSystem] No existing settings, using defaults');
        await this.saveKioskSettings(DEFAULT_SETTINGS);
      }
    } catch (error) {
      console.error('[RemoteManagementSystem] Failed to load settings:', error);
      this.kioskSettings = DEFAULT_SETTINGS;
    }
  }

  /**
   * Save kiosk settings to storage
   */
  private async saveKioskSettings(settings: KioskSettings): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.KIOSK_SETTINGS, JSON.stringify(settings));
      this.kioskSettings = settings;

      // Update Zustand store
      useKioskStore.getState().setKioskSettings(settings);

      console.log('[RemoteManagementSystem] Kiosk settings saved');
    } catch (error) {
      console.error('[RemoteManagementSystem] Failed to save settings:', error);
      throw error;
    }
  }

  /**
   * Load pending commands from storage
   */
  private async loadPendingCommands(): Promise<void> {
    try {
      const commandsString = await AsyncStorage.getItem(STORAGE_KEYS.PENDING_COMMANDS);

      if (commandsString) {
        this.pendingCommands = JSON.parse(commandsString);
        console.log(`[RemoteManagementSystem] Loaded ${this.pendingCommands.length} pending commands`);
      }
    } catch (error) {
      console.error('[RemoteManagementSystem] Failed to load pending commands:', error);
      this.pendingCommands = [];
    }
  }

  /**
   * Save pending commands to storage
   */
  private async savePendingCommands(): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.PENDING_COMMANDS, JSON.stringify(this.pendingCommands));
    } catch (error) {
      console.error('[RemoteManagementSystem] Failed to save pending commands:', error);
    }
  }

  /**
   * Execute pending commands
   */
  private async executePendingCommands(): Promise<void> {
    if (this.pendingCommands.length === 0) return;

    console.log(`[RemoteManagementSystem] Executing ${this.pendingCommands.length} pending commands`);

    for (const command of this.pendingCommands) {
      if (!command.executed) {
        await this.executeCommand(command);
        command.executed = true;
      }
    }

    // Clear executed commands
    this.pendingCommands = this.pendingCommands.filter(cmd => !cmd.executed);
    await this.savePendingCommands();
  }

  /**
   * Execute a single command
   */
  private async executeCommand(command: RemoteCommand): Promise<void> {
    try {
      console.log(`[RemoteManagementSystem] Executing command: ${command.commandType}`);

      switch (command.commandType) {
        case 'disable':
          await this.handleDisableRequest(command.value);
          break;
        case 'enable':
          await this.handleEnableRequest();
          break;
        case 'changeTimeout':
          await this.handleTimeoutChange(command.value);
          break;
        case 'restart':
          await this.handleRestartRequest();
          break;
        default:
          console.warn(`[RemoteManagementSystem] Unknown command type: ${command.commandType}`);
      }
    } catch (error) {
      console.error(`[RemoteManagementSystem] Failed to execute command ${command.commandType}:`, error);
    }
  }

  /**
   * Check if settings have changed
   */
  private hasSettingsChanged(deviceSettings: KioskSettings): boolean {
    return deviceSettings.isActive !== this.kioskSettings.isActive ||
           deviceSettings.inactivityTimeout !== this.kioskSettings.inactivityTimeout;
  }

  /**
   * Validate settings structure
   */
  private validateSettings(settings: any): boolean {
    try {
      if (!settings || typeof settings !== 'object') return false;

      return typeof settings.isActive === 'boolean' &&
             typeof settings.inactivityTimeout === 'number' &&
             settings.inactivityTimeout >= 10 &&
             settings.inactivityTimeout <= 300;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get current kiosk settings
   */
  public getKioskSettings(): KioskSettings {
    return { ...this.kioskSettings };
  }

  /**
   * Get available commands
   */
  public getAvailableCommands(): AvailableCommands {
    return {
      disable: true,
      enable: true,
      changeTimeout: this.kioskSettings.inactivityTimeout,
      restart: true,
    };
  }

  /**
   * Check if kiosk is active
   */
  public isKioskEnabled(): boolean {
    return this.kioskSettings.isActive;
  }

  /**
   * Add event listener
   */
  public addEventListener(eventType: keyof typeof REMOTE_EVENTS, callback: (data?: any) => void): void {
    DeviceEventEmitter.addListener(REMOTE_EVENTS[eventType], callback);
  }

  /**
   * Remove event listener
   */
  public removeEventListener(eventType: keyof typeof REMOTE_EVENTS, callback: (data?: any) => void): void {
    DeviceEventEmitter.removeListener(REMOTE_EVENTS[eventType], callback);
  }

  /**
   * Check if system is ready
   */
  public isReady(): boolean {
    return this.isInitialized;
  }

  /**
   * Cleanup resources
   */
  public destroy(): void {
    console.log('[RemoteManagementSystem] Destroying remote management system');

    this.stopCommandChecking();

    // Cleanup real-time subscription
    if (this.realtimeSubscription) {
      this.realtimeSubscription.unsubscribe();
      this.realtimeSubscription = null;
    }

    // Remove all event listeners
    Object.values(REMOTE_EVENTS).forEach(eventName => {
      DeviceEventEmitter.removeAllListeners(eventName);
    });

    console.log('[RemoteManagementSystem] Cleanup complete');
  }

  /**
   * Get event constants for external use
   */
  public static getEventConstants() {
    return REMOTE_EVENTS;
  }
}