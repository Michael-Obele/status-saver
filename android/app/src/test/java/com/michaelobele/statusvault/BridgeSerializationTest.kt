package com.michaelobele.statusvault

import com.michaelobele.statusvault.state.NotificationSettings
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BridgeSerializationTest {
    @Test
    fun `toJs includes persistentNotification when disabled`() {
        assertFalse(NotificationSettings(persistentNotification = false)
            .toJs().getBoolean("persistentNotification"))
    }

    @Test
    fun `toJs includes persistentNotification by default`() {
        assertTrue(NotificationSettings().toJs().getBoolean("persistentNotification"))
    }

    @Test
    fun `toJs keeps the existing notification fields`() {
        val js = NotificationSettings(
            enabled = true,
            mode = "periodic",
            onlyAfterSeen = true,
            intervalMinutes = 15,
            persistentNotification = false
        ).toJs()

        assertTrue(js.getBoolean("enabled"))
        assertEquals("periodic", js.getString("mode"))
        assertTrue(js.getBoolean("onlyAfterSeen"))
        assertEquals(15, js.getInt("intervalMinutes"))
        assertEquals("22:00", js.getJSONObject("quietHours").getString("start"))
        assertFalse(js.getBoolean("persistentNotification"))
    }
}
