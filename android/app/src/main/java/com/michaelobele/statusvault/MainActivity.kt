package com.michaelobele.statusvault

import android.os.Bundle
import androidx.core.view.WindowCompat
import com.getcapacitor.BridgeActivity
import com.michaelobele.statusvault.notify.BackgroundService
import com.michaelobele.statusvault.state.StateStore

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(StatusVaultPlugin::class.java)
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
    }

    override fun onResume() {
        super.onResume()
        if (StateStore(this).snapshot().settings.notifications.persistentNotification) {
            // Retry the foreground service if an earlier start failed.
            BackgroundService.start(this)
        }
    }
}
