package com.michaelobele.statusvault.notify

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.michaelobele.statusvault.MainActivity
import com.michaelobele.statusvault.R

/**
 * Posts private new-status alerts on the new_statuses channel and the ongoing
 * foreground-service notification on the background_service channel.
 * Neither shows file names or thumbnails.
 */
class NotificationPublisher(private val context: Context) {

    fun ensureChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java)
        val channel = NotificationChannel(CHANNEL_ID, "New statuses", NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = "Alerts when new status files appear"
            lockscreenVisibility = android.app.Notification.VISIBILITY_PRIVATE
        }
        manager.createNotificationChannel(channel)
    }

    fun ensureBackgroundChannel() {
        // Android O+ promotes IMPORTANCE_MIN to IMPORTANCE_LOW when used with startForeground.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java)
        val channel = NotificationChannel(
            BACKGROUND_CHANNEL_ID,
            "Background service",
            NotificationManager.IMPORTANCE_MIN
        ).apply {
            description = "Keeps Status Saver running to detect new statuses"
            lockscreenVisibility = android.app.Notification.VISIBILITY_PRIVATE
            setShowBadge(false)
        }
        manager.createNotificationChannel(channel)
    }

    fun backgroundNotification(): Notification {
        val publicVersion = NotificationCompat.Builder(context, BACKGROUND_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_status)
            .setContentTitle("Status Saver is running")
            .build()
        return NotificationCompat.Builder(context, BACKGROUND_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_status)
            .setContentTitle("Running in the background")
            .setContentText("Checking for new WhatsApp statuses")
            .setContentIntent(contentPendingIntent())
            .setOngoing(true)
            .setAutoCancel(false)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(publicVersion)
            .build()
    }

    /** Returns false when the notification could not be posted (permission denied). */
    fun post(count: Int, whatsapp: Boolean, business: Boolean): Boolean {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            return false
        }
        ensureChannel()
        val body = when {
            whatsapp && business -> "From WhatsApp and WhatsApp Business"
            business -> "From WhatsApp Business"
            else -> "From WhatsApp"
        }
        val pending = contentPendingIntent()
        val publicVersion = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_status)
            .setContentTitle("New statuses")
            .build()
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_status)
            .setContentTitle("$count new status${if (count == 1) "" else "es"}")
            .setContentText(body)
            .setContentIntent(pending)
            .setAutoCancel(true)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(publicVersion)
            .setCategory(NotificationCompat.CATEGORY_EVENT)
            .build()
        NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification)
        return true
    }

    private fun contentPendingIntent(): PendingIntent {
        val intent = Intent(
            Intent.ACTION_VIEW,
            Uri.parse("statussaver://statuses?new=1"),
            context,
            MainActivity::class.java
        ).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return PendingIntent.getActivity(
            context,
            REQUEST_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    companion object {
        const val CHANNEL_ID = "new_statuses"
        const val NOTIFICATION_ID = 1001
        const val BACKGROUND_CHANNEL_ID = "background_service"
        const val BACKGROUND_NOTIFICATION_ID = 1002
        private const val REQUEST_CODE = 1001
    }
}
