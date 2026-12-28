package com.michaelobele.statusvault.core

import java.util.Calendar

/** True when [nowMillis] falls inside a quiet window, including overnight windows. */
fun isQuiet(window: com.michaelobele.statusvault.state.QuietHours, nowMillis: Long = System.currentTimeMillis()): Boolean {
    if (!window.enabled) return false
    val calendar = Calendar.getInstance().apply { timeInMillis = nowMillis }
    if (!withinDateBounds(window, calendar)) return false
    val start = minutesOf(window.start) ?: return false
    val end = minutesOf(window.end) ?: return false
    if (start == end) return false
    val now = calendar.get(Calendar.HOUR_OF_DAY) * 60 + calendar.get(Calendar.MINUTE)
    return if (start < end) now in start until end else now >= start || now < end
}

/** Inclusive local-date gate; a malformed bound is ignored, i.e. treated as unbounded. */
private fun withinDateBounds(
    window: com.michaelobele.statusvault.state.QuietHours,
    calendar: Calendar
): Boolean {
    val local = calendar.get(Calendar.YEAR) * 10_000 +
        (calendar.get(Calendar.MONTH) + 1) * 100 +
        calendar.get(Calendar.DAY_OF_MONTH)
    val from = dateKey(window.fromDate)
    if (from != null && local < from) return false
    val to = dateKey(window.toDate)
    if (to != null && local > to) return false
    return true
}

/** Strict yyyy-MM-dd to a comparable yyyymmdd key, or null when malformed/impossible. */
private fun dateKey(value: String): Int? {
    val parts = value.split("-")
    if (parts.size != 3) return null
    val year = parts[0].toIntOrNull() ?: return null
    val month = parts[1].toIntOrNull() ?: return null
    val day = parts[2].toIntOrNull() ?: return null
    if (month !in 1..12) return null
    val leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0)
    val daysInMonth = when (month) {
        2 -> if (leap) 29 else 28
        4, 6, 9, 11 -> 30
        else -> 31
    }
    if (day !in 1..daysInMonth) return null
    return year * 10_000 + month * 100 + day
}

/** "HH:mm" to minutes since midnight, or null when the value is malformed. */
fun minutesOf(value: String): Int? {
    val parts = value.split(":")
    if (parts.size != 2) return null
    val hour = parts[0].toIntOrNull() ?: return null
    val minute = parts[1].toIntOrNull() ?: return null
    if (hour !in 0..23 || minute !in 0..59) return null
    return hour * 60 + minute
}
