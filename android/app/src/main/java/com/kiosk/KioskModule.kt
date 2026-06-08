package com.kiosk

import android.app.Activity
import android.app.ActivityManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class KioskModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String {
        return "KioskModule"
    }

    @ReactMethod
    fun startKioskMode(promise: Promise) {
        val context = reactApplicationContext
        val activity = reactApplicationContext.currentActivity

        if (activity == null) {
            promise.reject("ERR_NO_ACTIVITY", "Current activity is null")
            return
        }

        try {
            val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
            val cn = ComponentName(context, MyDeviceAdminReceiver::class.java)

            // If the app is Device Owner, configure Lock Task parameters
            if (dpm.isDeviceOwnerApp(context.packageName)) {
                val packages = arrayOf(context.packageName)
                dpm.setLockTaskPackages(cn, packages)

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    // Disable system features: notifications, keyguard, home button, recent apps list, global actions (power dialog), system info
                    val flags = DevicePolicyManager.LOCK_TASK_FEATURE_NONE
                    dpm.setLockTaskFeatures(cn, flags)
                }
            }

            // Start lock task mode (Screen pinning or Lock task mode depending on Device Owner status)
            activity.startLockTask()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERR_LOCK_TASK_FAILED", e.message ?: "Failed to start lock task mode", e)
        }
    }

    @ReactMethod
    fun stopKioskMode(promise: Promise) {
        val activity = reactApplicationContext.currentActivity

        if (activity == null) {
            promise.reject("ERR_NO_ACTIVITY", "Current activity is null")
            return
        }

        try {
            activity.stopLockTask()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERR_UNLOCK_TASK_FAILED", e.message ?: "Failed to stop lock task mode", e)
        }
    }

    @ReactMethod
    fun isKioskActive(promise: Promise) {
        val context = reactApplicationContext
        try {
            val activityManager = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val state = activityManager.lockTaskModeState
                promise.resolve(state != ActivityManager.LOCK_TASK_MODE_NONE)
            } else {
                promise.resolve(activityManager.isInLockTaskMode)
            }
        } catch (e: Exception) {
            promise.reject("ERR_CHECK_KIOSK_STATUS", e.message ?: "Failed to check kiosk status", e)
        }
    }

    @ReactMethod
    fun isDeviceOwner(promise: Promise) {
        val context = reactApplicationContext
        try {
            val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
            promise.resolve(dpm.isDeviceOwnerApp(context.packageName))
        } catch (e: Exception) {
            promise.reject("ERR_CHECK_DEVICE_OWNER", e.message ?: "Failed to check device owner status", e)
        }
    }
}
