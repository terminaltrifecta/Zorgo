import { NativeModules, Platform } from 'react-native';

const { CashDrawerModule } = NativeModules;

export interface CashDrawerInfo {
  deviceName: string;
  connectionType: 'USB' | 'Bluetooth';
  vendorId?: number;
  productId?: number;
  manufacturerName?: string;
  productName?: string;
  serialNumber?: string;
  address?: string; // Bluetooth MAC address
  bondState?: string; // Bluetooth bond state
}

export interface CashDrawerStatus {
  isConnected: boolean;
  deviceName: string;
  connectionType: 'USB' | 'Bluetooth';
  status: 'ready' | 'busy' | 'error' | 'disconnected' | 'not_paired';
  address?: string; // Bluetooth MAC address
  bondState?: string; // Bluetooth bond state
}

export interface CashDrawerConstants {
  VENDOR_ID: number;
  DEFAULT_PRODUCT_ID: number;
}

class CashDrawerService {
  private constants: CashDrawerConstants | null = null;
  private isInitialized = false;

  constructor() {
    if (Platform.OS === 'android' && CashDrawerModule) {
      this.constants = CashDrawerModule.getConstants();
      this.isInitialized = true;
    }
  }

  /**
   * Check if the cash drawer service is available
   */
  isAvailable(): boolean {
    return Platform.OS === 'android' && this.isInitialized && !!CashDrawerModule;
  }

  /**
   * Get service constants
   */
  getConstants(): CashDrawerConstants | null {
    return this.constants;
  }

  /**
   * Discover available cash drawers
   * @returns Promise<CashDrawerInfo[]> - Array of discovered cash drawers
   */
  async discoverCashDrawers(): Promise<CashDrawerInfo[]> {
    if (!this.isAvailable()) {
      throw new Error('Cash drawer service not available on this platform');
    }

    try {
      console.log('[CASH_DRAWER_SERVICE] Starting discovery');
      const drawers = await CashDrawerModule.discoverCashDrawers();
      console.log(`[CASH_DRAWER_SERVICE] Found ${drawers.length} cash drawers`);
      return drawers;
    } catch (error) {
      console.error('[CASH_DRAWER_SERVICE] Discovery failed:', error);
      throw error;
    }
  }

  /**
   * Request permission for a specific cash drawer (USB or Bluetooth)
   * @param deviceName - The device name of the cash drawer
   * @returns Promise<boolean> - True if permission already granted, false if permission requested
   */
  async requestPermission(deviceName: string): Promise<boolean> {
    if (!this.isAvailable()) {
      throw new Error('Cash drawer service not available on this platform');
    }

    try {
      console.log(`[CASH_DRAWER_SERVICE] Requesting permission for ${deviceName}`);
      const hasPermission = await CashDrawerModule.requestPermission(deviceName);
      console.log(`[CASH_DRAWER_SERVICE] Permission result: ${hasPermission}`);
      return hasPermission;
    } catch (error) {
      console.error('[CASH_DRAWER_SERVICE] Permission request failed:', error);
      throw error;
    }
  }

  /**
   * Open a specific cash drawer
   * @param deviceName - The device name of the cash drawer to open
   * @returns Promise<boolean> - True if successfully opened
   */
  async openCashDrawer(deviceName: string): Promise<boolean> {
    if (!this.isAvailable()) {
      throw new Error('Cash drawer service not available on this platform');
    }

    try {
      console.log(`[CASH_DRAWER_SERVICE] Opening cash drawer: ${deviceName}`);
      const success = await CashDrawerModule.openCashDrawer(deviceName);
      console.log(`[CASH_DRAWER_SERVICE] Open result: ${success}`);
      return success;
    } catch (error) {
      console.error('[CASH_DRAWER_SERVICE] Failed to open cash drawer:', error);
      throw error;
    }
  }

  /**
   * Get the status of a specific cash drawer
   * @param deviceName - The device name of the cash drawer
   * @returns Promise<CashDrawerStatus> - Current status of the cash drawer
   */
  async getCashDrawerStatus(deviceName: string): Promise<CashDrawerStatus> {
    if (!this.isAvailable()) {
      throw new Error('Cash drawer service not available on this platform');
    }

    try {
      console.log(`[CASH_DRAWER_SERVICE] Getting status for ${deviceName}`);
      const status = await CashDrawerModule.getCashDrawerStatus(deviceName);
      console.log(`[CASH_DRAWER_SERVICE] Status:`, status);
      return status;
    } catch (error) {
      console.error('[CASH_DRAWER_SERVICE] Failed to get status:', error);
      throw error;
    }
  }

  /**
   * Enable Bluetooth discovery for cash drawers
   * @returns Promise<boolean> - True if discovery started successfully
   */
  async enableBluetoothDiscovery(): Promise<boolean> {
    if (!this.isAvailable()) {
      throw new Error('Cash drawer service not available on this platform');
    }

    try {
      console.log('[CASH_DRAWER_SERVICE] Starting Bluetooth discovery');
      const success = await CashDrawerModule.enableBluetoothDiscovery();
      console.log(`[CASH_DRAWER_SERVICE] Bluetooth discovery result: ${success}`);
      return success;
    } catch (error) {
      console.error('[CASH_DRAWER_SERVICE] Bluetooth discovery failed:', error);
      throw error;
    }
  }

  /**
   * Stop Bluetooth discovery for cash drawers
   * @returns Promise<boolean> - True if discovery stopped successfully
   */
  async stopBluetoothDiscovery(): Promise<boolean> {
    if (!this.isAvailable()) {
      throw new Error('Cash drawer service not available on this platform');
    }

    try {
      console.log('[CASH_DRAWER_SERVICE] Stopping Bluetooth discovery');
      const success = await CashDrawerModule.stopBluetoothDiscovery();
      console.log(`[CASH_DRAWER_SERVICE] Bluetooth discovery stopped: ${success}`);
      return success;
    } catch (error) {
      console.error('[CASH_DRAWER_SERVICE] Failed to stop Bluetooth discovery:', error);
      throw error;
    }
  }

  /**
   * Discover and auto-connect to the first available cash drawer (USB or Bluetooth)
   * @returns Promise<CashDrawerInfo | null> - Connected cash drawer info or null if none found
   */
  async discoverAndConnect(): Promise<CashDrawerInfo | null> {
    try {
      const drawers = await this.discoverCashDrawers();
      
      if (drawers.length === 0) {
        console.log('[CASH_DRAWER_SERVICE] No cash drawers found');
        return null;
      }

      // Prefer USB devices over Bluetooth for reliability
      const usbDrawers = drawers.filter(d => d.connectionType === 'USB');
      const bluetoothDrawers = drawers.filter(d => d.connectionType === 'Bluetooth');
      
      const firstDrawer = usbDrawers.length > 0 ? usbDrawers[0] : bluetoothDrawers[0];
      const hasPermission = await this.requestPermission(firstDrawer.deviceName);
      
      if (hasPermission) {
        console.log(`[CASH_DRAWER_SERVICE] Connected to ${firstDrawer.connectionType} device: ${firstDrawer.deviceName}`);
        return firstDrawer;
      } else {
        console.log(`[CASH_DRAWER_SERVICE] Permission request sent for ${firstDrawer.deviceName}`);
        return firstDrawer; // Permission requested, device info returned for later use
      }
    } catch (error) {
      console.error('[CASH_DRAWER_SERVICE] Discovery and connect failed:', error);
      return null;
    }
  }

  /**
   * Get available cash drawers by connection type
   * @param connectionType - Filter by USB or Bluetooth
   * @returns Promise<CashDrawerInfo[]> - Array of discovered cash drawers of the specified type
   */
  async getDrawersByConnectionType(connectionType: 'USB' | 'Bluetooth'): Promise<CashDrawerInfo[]> {
    const allDrawers = await this.discoverCashDrawers();
    return allDrawers.filter(drawer => drawer.connectionType === connectionType);
  }
}

// Export singleton instance
export const cashDrawerService = new CashDrawerService();

// Export types and service
export { CashDrawerService };
export default cashDrawerService;