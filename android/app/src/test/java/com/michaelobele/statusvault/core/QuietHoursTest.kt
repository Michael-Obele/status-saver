package com.michaelobele.statusvault.core

import com.michaelobele.statusvault.state.QuietHours
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar

class QuietHoursTest {
    private fun at(hour: Int, minute: Int): Long {
        val calendar = Calendar.getInstance()
        calendar.set(Calendar.HOUR_OF_DAY, hour)
        calendar.set(Calendar.MINUTE, minute)
        calendar.set(Calendar.SECOND, 0)
        calendar.set(Calendar.MILLISECOND, 0)
        return calendar.timeInMillis
    }

    /** Date-aware instant; [month] is 1-based. */
    private fun at(year: Int, month: Int, day: Int, hour: Int, minute: Int): Long {
        val calendar = Calendar.getInstance()
        calendar.set(Calendar.YEAR, year)
        calendar.set(Calendar.MONTH, month - 1)
        calendar.set(Calendar.DAY_OF_MONTH, day)
        calendar.set(Calendar.HOUR_OF_DAY, hour)
        calendar.set(Calendar.MINUTE, minute)
        calendar.set(Calendar.SECOND, 0)
        calendar.set(Calendar.MILLISECOND, 0)
        return calendar.timeInMillis
    }

    @Test
    fun `disabled window is never quiet`() {
        assertFalse(isQuiet(QuietHours(false, "22:00", "07:00"), at(23, 0)))
    }

    @Test
    fun `overnight window wraps midnight`() {
        val window = QuietHours(true, "22:00", "07:00")
        assertTrue(isQuiet(window, at(23, 30)))
        assertTrue(isQuiet(window, at(2, 0)))
        assertFalse(isQuiet(window, at(12, 0)))
    }

    @Test
    fun `day window is bounded`() {
        val window = QuietHours(true, "13:00", "15:00")
        assertTrue(isQuiet(window, at(14, 0)))
        assertFalse(isQuiet(window, at(16, 0)))
        assertFalse(isQuiet(window, at(12, 59)))
    }

    @Test
    fun `equal ends mean no quiet window`() {
        assertFalse(isQuiet(QuietHours(true, "08:00", "08:00"), at(8, 0)))
    }

    @Test
    fun `malformed time is not quiet`() {
        assertFalse(isQuiet(QuietHours(true, "nope", "07:00"), at(23, 0)))
    }

    private val bounded = QuietHours(
        enabled = true,
        start = "22:00",
        end = "07:00",
        fromDate = "2026-01-10",
        toDate = "2026-01-20"
    )

    @Test
    fun `before fromDate is not quiet even inside the time window`() {
        assertFalse(isQuiet(bounded, at(2026, 1, 9, 23, 0)))
        assertFalse(isQuiet(bounded, at(2026, 1, 9, 2, 0)))
    }

    @Test
    fun `between the dates is quiet, bounds inclusive`() {
        assertTrue(isQuiet(bounded, at(2026, 1, 10, 23, 0)))
        assertTrue(isQuiet(bounded, at(2026, 1, 15, 23, 0)))
        assertTrue(isQuiet(bounded, at(2026, 1, 20, 2, 0)))
    }

    @Test
    fun `after toDate is not quiet even inside the time window`() {
        assertFalse(isQuiet(bounded, at(2026, 1, 21, 2, 0)))
        assertFalse(isQuiet(bounded, at(2026, 1, 21, 23, 0)))
    }

    @Test
    fun `overnight window still wraps inside the dates`() {
        assertTrue(isQuiet(bounded, at(2026, 1, 15, 23, 30)))
        assertTrue(isQuiet(bounded, at(2026, 1, 16, 2, 0)))
        assertFalse(isQuiet(bounded, at(2026, 1, 16, 12, 0)))
    }

    @Test
    fun `malformed date bound is ignored as unbounded`() {
        val malformed = bounded.copy(fromDate = "2026-13-40", toDate = "garbage")
        assertTrue(isQuiet(malformed, at(2026, 1, 9, 23, 0)))
        assertTrue(isQuiet(malformed, at(2026, 6, 1, 2, 0)))
        val impossible = bounded.copy(fromDate = "2026-02-30", toDate = "")
        assertTrue(isQuiet(impossible, at(2026, 1, 1, 23, 0)))
    }
}
