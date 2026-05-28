package com.kcjayd69.zorgo_pos

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableArray

class AndroidBluetoothPrinterModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "AndroidBluetoothPrinterModule"

  private fun getAdapter(): BluetoothAdapter? {
    val manager = reactContext.getSystemService(Context.BLUETOOTH_SERVICE) as? android.bluetooth.BluetoothManager
    return manager?.adapter ?: BluetoothAdapter.getDefaultAdapter()
  }

  @SuppressLint("MissingPermission")
  @ReactMethod
  fun scanDevices(options: ReadableMap?, promise: Promise) {
    val adapter = getAdapter()
    if (adapter == null) {
      promise.reject("BT_NOT_SUPPORTED", "Bluetooth adapter is not available")
      return
    }

    val timeoutMs = if (options?.hasKey("timeoutMs") == true) options.getInt("timeoutMs") else 10000
    val includePaired = options?.hasKey("includePaired") == true && options.getBoolean("includePaired")

    val found = linkedMapOf<String, BluetoothDevice>()
    var resolved = false
    var receiver: BroadcastReceiver? = null

    fun resolve() {
      if (resolved) return
      resolved = true
      try { reactContext.unregisterReceiver(receiver) } catch (_: Throwable) {}
      promise.resolve(toArray(found.values.toList()))
    }

    receiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context?, intent: Intent?) {
        when (intent?.action) {
          BluetoothDevice.ACTION_FOUND -> {
            val device = intent.getParcelableExtra<BluetoothDevice>(BluetoothDevice.EXTRA_DEVICE)
            if (device != null) {
              if (!includePaired && device.bondState == BluetoothDevice.BOND_BONDED) return
              found[device.address] = device
            }
          }
          BluetoothAdapter.ACTION_DISCOVERY_FINISHED -> resolve()
        }
      }
    }

    val filter = IntentFilter().apply {
      addAction(BluetoothDevice.ACTION_FOUND)
      addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED)
    }
    reactContext.registerReceiver(receiver, filter)

    if (adapter.isDiscovering) adapter.cancelDiscovery()

    val started = adapter.startDiscovery()
    if (!started) {
      try { reactContext.unregisterReceiver(receiver) } catch (_: Throwable) {}
      promise.reject("BT_DISCOVERY_FAILED", "Failed to start bluetooth discovery")
      return
    }

    // Timeout: cancel discovery and resolve with whatever was found so far
    android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({
      try { if (adapter.isDiscovering) adapter.cancelDiscovery() } catch (_: Throwable) {}
      resolve()
    }, timeoutMs.toLong())
  }

  @SuppressLint("MissingPermission")
  @ReactMethod
  fun pairDevice(address: String, promise: Promise) {
    val adapter = getAdapter()
    if (adapter == null) {
      promise.reject("BT_NOT_SUPPORTED", "Bluetooth adapter is not available")
      return
    }

    val device = try {
      adapter.getRemoteDevice(address)
    } catch (e: IllegalArgumentException) {
      promise.reject("BT_INVALID_ADDRESS", "Invalid bluetooth address: $address")
      return
    }

    if (device == null) {
      promise.reject("BT_DEVICE_NOT_FOUND", "No device found for address: $address")
      return
    }

    // Already bonded — Star SDK can use it immediately
    if (device.bondState == BluetoothDevice.BOND_BONDED) {
      promise.resolve("already_bonded")
      return
    }

    var receiver: BroadcastReceiver? = null

    receiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context?, intent: Intent?) {
        if (intent?.action != BluetoothDevice.ACTION_BOND_STATE_CHANGED) return
        val d = intent.getParcelableExtra<BluetoothDevice>(BluetoothDevice.EXTRA_DEVICE)
        if (d?.address != address) return

        when (intent.getIntExtra(BluetoothDevice.EXTRA_BOND_STATE, BluetoothDevice.ERROR)) {
          BluetoothDevice.BOND_BONDED -> {
            try { reactContext.unregisterReceiver(this) } catch (_: Throwable) {}
            promise.resolve("bonded")
          }
          BluetoothDevice.BOND_NONE -> {
            try { reactContext.unregisterReceiver(this) } catch (_: Throwable) {}
            promise.reject("BT_BOND_FAILED", "Bonding failed or was rejected for $address")
          }
          // BOND_BONDING — still in progress, keep waiting
        }
      }
    }

    reactContext.registerReceiver(
      receiver,
      IntentFilter(BluetoothDevice.ACTION_BOND_STATE_CHANGED)
    )

    val initiated = device.createBond()
    if (!initiated) {
      try { reactContext.unregisterReceiver(receiver) } catch (_: Throwable) {}
      promise.reject("BT_BOND_INIT_FAILED", "createBond() returned false for $address")
    }
  }

  @SuppressLint("MissingPermission")
  @ReactMethod
  fun getPairedDevices(promise: Promise) {
    val adapter = getAdapter()
    if (adapter == null) {
      promise.reject("BT_NOT_SUPPORTED", "Bluetooth adapter is not available")
      return
    }
    promise.resolve(toArray(adapter.bondedDevices.toList()))
  }

  @ReactMethod
  fun getAdapterState(promise: Promise) {
    val adapter = getAdapter()
    if (adapter == null) {
      val result = Arguments.createMap()
      result.putBoolean("available", false)
      result.putBoolean("enabled", false)
      promise.resolve(result)
      return
    }

    val result = Arguments.createMap()
    result.putBoolean("available", true)
    result.putBoolean("enabled", adapter.isEnabled)
    promise.resolve(result)
  }

  @SuppressLint("MissingPermission")
  private fun toArray(devices: List<BluetoothDevice>): WritableArray {
    val arr = Arguments.createArray()
    devices.forEach { d ->
      val m = Arguments.createMap()
      m.putString("address", d.address)
      m.putString("name", d.name ?: "Unknown Bluetooth Device")
      m.putInt("bondState", d.bondState)
      m.putInt("type", d.type)
      arr.pushMap(m)
    }
    return arr
  }
}