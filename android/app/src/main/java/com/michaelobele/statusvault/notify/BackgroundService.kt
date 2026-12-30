package com.michaelobele.statusvault.notify

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.content.ContextCompat

/** Keeps the app alive in the background with a lowest-priority persistent notification. */
class BackgroundService : Service() {

    override fun onCreate() {
        super.onCreate()
        NotificationPublisher(this).ensureBackgroundChannel()
        val notification = NotificationPublisher(this).backgroundNotification()
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NotificationPublisher.BACKGROUND_NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(NotificationPublisher.BACKGROUND_NOTIFICATION_ID, notification)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int = START_NOT_STICKY

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val TAG = "BackgroundService"

        fun start(context: Context) {
            runCatching {
                ContextCompat.startForegroundService(context, Intent(context, BackgroundService::class.java))
            }.onFailure { error ->
                Log.w(TAG, "Failed to start background foreground service", error)
            }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, BackgroundService::class.java))
        }
    }
}
