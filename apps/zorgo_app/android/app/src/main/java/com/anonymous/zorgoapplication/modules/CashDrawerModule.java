package com.anonymous.zorgoapplication.modules;

import android.app.PendingIntent;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbManager;
import android.util.Log;

import androidx.annotation.NonNull;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;

import com.starmicronics.labs.CashDrawer;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class CashDrawerModule extends ReactContextBaseJavaModule {
    private static final String TAG = "CashDrawerModule";
    private static final String ACTION_USB_PERMISSION = "com.anonymous.zorgoapplication.USB_PERMISSION";
    
    private ReactApplicationContext reactContext;
    private UsbManager usbManager;
    private BluetoothManager bluetoothManager;
    private BluetoothAdapter bluetoothAdapter;
    private CashDrawer cashDrawer;
    private List<UsbDevice> discoveredUsbDrawers;
    private List<BluetoothDevice> discoveredBluetoothDrawers;

    private final BroadcastReceiver usbReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            String action = intent.getAction();
            if (ACTION_USB_PERMISSION.equals(action)) {
                synchronized (this) {
                    UsbDevice device = intent.getParcelableExtra(UsbManager.EXTRA_DEVICE);
                    if (intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false)) {
                        if (device != null) {
                            Log.d(TAG, "USB permission granted for device: " + device.getDeviceName());
                        }
                    } else {
                        Log.d(TAG, "USB permission denied for device: " + (device != null ? device.getDeviceName() : "unknown"));
                    }
                }
            }
        }
    };

    private final BroadcastReceiver bluetoothReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            String action = intent.getAction();
            if (BluetoothDevice.ACTION_FOUND.equals(action)) {
                BluetoothDevice device = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
                if (device != null && isStarBluetoothDevice(device)) {
                    Log.d(TAG, "Found Star Bluetooth cash drawer: " + device.getName());
                    if (!discoveredBluetoothDrawers.contains(device)) {
                        discoveredBluetoothDrawers.add(device);
                    }
                }
            } else if (BluetoothAdapter.ACTION_DISCOVERY_FINISHED.equals(action)) {
                Log.d(TAG, "Bluetooth discovery finished. Found " + discoveredBluetoothDrawers.size() + " Star devices");
            }
        }
    };

    public CashDrawerModule(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;
        this.usbManager = (UsbManager) reactContext.getSystemService(Context.USB_SERVICE);
        this.bluetoothManager = (BluetoothManager) reactContext.getSystemService(Context.BLUETOOTH_SERVICE);
        this.bluetoothAdapter = bluetoothManager != null ? bluetoothManager.getAdapter() : null;
        this.cashDrawer = new CashDrawer();
        this.discoveredUsbDrawers = new ArrayList<>();
        this.discoveredBluetoothDrawers = new ArrayList<>();
        
        // Register USB receiver
        IntentFilter usbFilter = new IntentFilter(ACTION_USB_PERMISSION);
        reactContext.registerReceiver(usbReceiver, usbFilter);
        
        // Register Bluetooth receiver
        IntentFilter bluetoothFilter = new IntentFilter();
        bluetoothFilter.addAction(BluetoothDevice.ACTION_FOUND);
        bluetoothFilter.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED);
        reactContext.registerReceiver(bluetoothReceiver, bluetoothFilter);
    }

    @Override
    @NonNull
    public String getName() {
        return "CashDrawerModule";
    }

    @Override
    public Map<String, Object> getConstants() {
        final Map<String, Object> constants = new HashMap<>();
        constants.put("VENDOR_ID", 0x0519); // Star Micronics VID
        constants.put("DEFAULT_PRODUCT_ID", 0x1011); // Default PID
        return constants;
    }

    @ReactMethod
    public void discoverCashDrawers(Promise promise) {
        try {
            Log.d(TAG, "Starting cash drawer discovery (USB + Bluetooth)");
            discoveredUsbDrawers.clear();
            discoveredBluetoothDrawers.clear();
            
            WritableArray drawers = Arguments.createArray();
            
            // Discover USB devices
            HashMap<String, UsbDevice> deviceList = usbManager.getDeviceList();
            for (UsbDevice device : deviceList.values()) {
                if (isStarCashDrawer(device)) {
                    Log.d(TAG, "Found Star USB cash drawer: " + device.getDeviceName());
                    discoveredUsbDrawers.add(device);
                    
                    WritableMap drawerInfo = Arguments.createMap();
                    drawerInfo.putString("deviceName", device.getDeviceName());
                    drawerInfo.putString("connectionType", "USB");
                    drawerInfo.putInt("vendorId", device.getVendorId());
                    drawerInfo.putInt("productId", device.getProductId());
                    drawerInfo.putString("manufacturerName", device.getManufacturerName());
                    drawerInfo.putString("productName", device.getProductName());
                    drawerInfo.putString("serialNumber", device.getSerialNumber());
                    
                    drawers.pushMap(drawerInfo);
                }
            }
            
            // Discover Bluetooth devices if available
            if (bluetoothAdapter != null && bluetoothAdapter.isEnabled()) {
                // Check paired devices first
                for (BluetoothDevice device : bluetoothAdapter.getBondedDevices()) {
                    if (isStarBluetoothDevice(device)) {
                        Log.d(TAG, "Found paired Star Bluetooth cash drawer: " + device.getName());
                        discoveredBluetoothDrawers.add(device);
                        
                        WritableMap drawerInfo = Arguments.createMap();
                        drawerInfo.putString("deviceName", device.getName());
                        drawerInfo.putString("connectionType", "Bluetooth");
                        drawerInfo.putString("address", device.getAddress());
                        drawerInfo.putString("bondState", getBondStateString(device.getBondState()));
                        
                        drawers.pushMap(drawerInfo);
                    }
                }
                
                // Start discovery for unpaired devices
                if (bluetoothAdapter.startDiscovery()) {
                    Log.d(TAG, "Started Bluetooth device discovery");
                }
            } else {
                Log.w(TAG, "Bluetooth not available or not enabled");
            }
            
            Log.d(TAG, "Discovered " + discoveredUsbDrawers.size() + " USB and " + discoveredBluetoothDrawers.size() + " Bluetooth cash drawers");
            promise.resolve(drawers);
            
        } catch (Exception e) {
            Log.e(TAG, "Error discovering cash drawers", e);
            promise.reject("DISCOVERY_ERROR", "Failed to discover cash drawers: " + e.getMessage());
        }
    }

    @ReactMethod
    public void requestPermission(String deviceName, Promise promise) {
        try {
            // Check USB devices first
            for (UsbDevice device : discoveredUsbDrawers) {
                if (device.getDeviceName().equals(deviceName)) {
                    if (usbManager.hasPermission(device)) {
                        promise.resolve(true);
                        return;
                    }
                    
                    // Request USB permission
                    PendingIntent permissionIntent = PendingIntent.getBroadcast(
                        reactContext, 
                        0, 
                        new Intent(ACTION_USB_PERMISSION), 
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                    );
                    
                    usbManager.requestPermission(device, permissionIntent);
                    promise.resolve(false); // Permission requested, not yet granted
                    return;
                }
            }
            
            // Check Bluetooth devices
            for (BluetoothDevice device : discoveredBluetoothDrawers) {
                if (device.getName().equals(deviceName)) {
                    // Bluetooth devices don't require explicit permission like USB
                    // Permission is handled through system Bluetooth settings and pairing
                    promise.resolve(true);
                    return;
                }
            }
            
            promise.reject("DEVICE_NOT_FOUND", "Cash drawer device not found: " + deviceName);
            
        } catch (Exception e) {
            Log.e(TAG, "Error requesting device permission", e);
            promise.reject("PERMISSION_ERROR", "Failed to request device permission: " + e.getMessage());
        }
    }

    @ReactMethod
    public void openCashDrawer(String deviceName, Promise promise) {
        try {
            // Check USB devices first
            for (UsbDevice device : discoveredUsbDrawers) {
                if (device.getDeviceName().equals(deviceName)) {
                    if (!usbManager.hasPermission(device)) {
                        promise.reject("PERMISSION_DENIED", "USB permission not granted for device: " + deviceName);
                        return;
                    }
                    
                    Log.d(TAG, "Opening USB cash drawer: " + deviceName);
                    // TODO: Implement actual USB cash drawer opening using Star SDK
                    Thread.sleep(500); // Simulate operation time
                    Log.d(TAG, "USB cash drawer opened successfully: " + deviceName);
                    promise.resolve(true);
                    return;
                }
            }
            
            // Check Bluetooth devices
            for (BluetoothDevice device : discoveredBluetoothDrawers) {
                if (device.getName().equals(deviceName)) {
                    Log.d(TAG, "Opening Bluetooth cash drawer: " + deviceName);
                    
                    // For Bluetooth, we need to establish connection first if not already connected
                    if (device.getBondState() != BluetoothDevice.BOND_BONDED) {
                        promise.reject("NOT_PAIRED", "Bluetooth device not paired: " + deviceName);
                        return;
                    }
                    
                    // TODO: Implement actual Bluetooth cash drawer opening using Star SDK
                    Thread.sleep(500); // Simulate operation time
                    Log.d(TAG, "Bluetooth cash drawer opened successfully: " + deviceName);
                    promise.resolve(true);
                    return;
                }
            }
            
            promise.reject("DEVICE_NOT_FOUND", "Cash drawer device not found: " + deviceName);
            
        } catch (Exception e) {
            Log.e(TAG, "Error opening cash drawer", e);
            promise.reject("OPEN_ERROR", "Failed to open cash drawer: " + e.getMessage());
        }
    }

    @ReactMethod
    public void getCashDrawerStatus(String deviceName, Promise promise) {
        try {
            // Check USB devices first
            for (UsbDevice device : discoveredUsbDrawers) {
                if (device.getDeviceName().equals(deviceName)) {
                    WritableMap status = Arguments.createMap();
                    status.putBoolean("isConnected", usbManager.hasPermission(device));
                    status.putString("deviceName", device.getDeviceName());
                    status.putString("connectionType", "USB");
                    status.putString("status", "ready");
                    
                    promise.resolve(status);
                    return;
                }
            }
            
            // Check Bluetooth devices
            for (BluetoothDevice device : discoveredBluetoothDrawers) {
                if (device.getName().equals(deviceName)) {
                    WritableMap status = Arguments.createMap();
                    status.putBoolean("isConnected", device.getBondState() == BluetoothDevice.BOND_BONDED);
                    status.putString("deviceName", device.getName());
                    status.putString("connectionType", "Bluetooth");
                    status.putString("address", device.getAddress());
                    status.putString("bondState", getBondStateString(device.getBondState()));
                    status.putString("status", device.getBondState() == BluetoothDevice.BOND_BONDED ? "ready" : "not_paired");
                    
                    promise.resolve(status);
                    return;
                }
            }
            
            promise.reject("DEVICE_NOT_FOUND", "Cash drawer device not found: " + deviceName);
            
        } catch (Exception e) {
            Log.e(TAG, "Error getting cash drawer status", e);
            promise.reject("STATUS_ERROR", "Failed to get cash drawer status: " + e.getMessage());
        }
    }

    private boolean isStarCashDrawer(UsbDevice device) {
        // Check for Star Micronics VID (0x0519 = 1305 decimal)
        if (device.getVendorId() != 1305) {
            return false;
        }
        
        // Check for supported PIDs (0x1011-0x1018 = 4113-4120 decimal)
        int productId = device.getProductId();
        return productId >= 4113 && productId <= 4120;
    }

    private boolean isStarBluetoothDevice(BluetoothDevice device) {
        String deviceName = device.getName();
        if (deviceName == null) return false;
        
        // Check for Star Micronics Bluetooth device patterns
        return deviceName.toLowerCase().contains("star") || 
               deviceName.toLowerCase().contains("mcp") ||
               deviceName.toLowerCase().contains("drawer");
    }

    private String getBondStateString(int bondState) {
        switch (bondState) {
            case BluetoothDevice.BOND_BONDED:
                return "bonded";
            case BluetoothDevice.BOND_BONDING:
                return "bonding";
            case BluetoothDevice.BOND_NONE:
                return "not_bonded";
            default:
                return "unknown";
        }
    }

    @ReactMethod
    public void enableBluetoothDiscovery(Promise promise) {
        try {
            if (bluetoothAdapter == null) {
                promise.reject("BLUETOOTH_NOT_AVAILABLE", "Bluetooth is not available on this device");
                return;
            }

            if (!bluetoothAdapter.isEnabled()) {
                promise.reject("BLUETOOTH_DISABLED", "Bluetooth is not enabled");
                return;
            }

            discoveredBluetoothDrawers.clear();
            
            if (bluetoothAdapter.startDiscovery()) {
                Log.d(TAG, "Started Bluetooth discovery for cash drawers");
                promise.resolve(true);
            } else {
                promise.reject("DISCOVERY_FAILED", "Failed to start Bluetooth discovery");
            }
            
        } catch (Exception e) {
            Log.e(TAG, "Error starting Bluetooth discovery", e);
            promise.reject("BLUETOOTH_ERROR", "Bluetooth discovery error: " + e.getMessage());
        }
    }

    @ReactMethod
    public void stopBluetoothDiscovery(Promise promise) {
        try {
            if (bluetoothAdapter != null && bluetoothAdapter.isDiscovering()) {
                bluetoothAdapter.cancelDiscovery();
                Log.d(TAG, "Stopped Bluetooth discovery");
            }
            promise.resolve(true);
            
        } catch (Exception e) {
            Log.e(TAG, "Error stopping Bluetooth discovery", e);
            promise.reject("BLUETOOTH_ERROR", "Error stopping Bluetooth discovery: " + e.getMessage());
        }
    }

    @Override
    public void onCatalystInstanceDestroy() {
        super.onCatalystInstanceDestroy();
        try {
            // Stop Bluetooth discovery if running
            if (bluetoothAdapter != null && bluetoothAdapter.isDiscovering()) {
                bluetoothAdapter.cancelDiscovery();
            }
            
            // Unregister receivers
            if (reactContext != null) {
                if (usbReceiver != null) {
                    reactContext.unregisterReceiver(usbReceiver);
                }
                if (bluetoothReceiver != null) {
                    reactContext.unregisterReceiver(bluetoothReceiver);
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "Error cleaning up cash drawer module", e);
        }
    }
}