package com.michaelobele.statusvault.media

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar

class PosterMetadataTest {
    @Test
    fun `exif datetime parses to the local fields it carried`() {
        val parsed = parseExifDateTime("2026:01:15 23:30:45")
        assertNotNull(parsed)
        val calendar = Calendar.getInstance().apply { timeInMillis = parsed!! }
        assertEquals(2026, calendar.get(Calendar.YEAR))
        assertEquals(Calendar.JANUARY, calendar.get(Calendar.MONTH))
        assertEquals(15, calendar.get(Calendar.DAY_OF_MONTH))
        assertEquals(23, calendar.get(Calendar.HOUR_OF_DAY))
        assertEquals(30, calendar.get(Calendar.MINUTE))
        assertEquals(45, calendar.get(Calendar.SECOND))
    }

    @Test
    fun `exif datetime rejects garbage`() {
        assertNull(parseExifDateTime(null))
        assertNull(parseExifDateTime(""))
        assertNull(parseExifDateTime("not a date"))
        assertNull(parseExifDateTime("2026-01-15 23:30:45"))
        assertNull(parseExifDateTime("2026:13:15 23:30:45"))
        assertNull(parseExifDateTime("2026:01:15 23:30:45 trailing"))
    }

    @Test
    fun `retriever date parses ISO8601 UTC basic format`() {
        assertEquals(0L, parseRetrieverDate("19700101T000000.000Z"))
        val parsed = parseRetrieverDate("20260115T233045.123Z")
        assertNotNull(parsed)
        val utc = Calendar.getInstance(java.util.TimeZone.getTimeZone("UTC"))
            .apply { timeInMillis = parsed!! }
        assertEquals(2026, utc.get(Calendar.YEAR))
        assertEquals(Calendar.JANUARY, utc.get(Calendar.MONTH))
        assertEquals(15, utc.get(Calendar.DAY_OF_MONTH))
        assertEquals(23, utc.get(Calendar.HOUR_OF_DAY))
        assertEquals(123, utc.get(Calendar.MILLISECOND))
        assertTrue(parsed!! > 0)
    }

    @Test
    fun `retriever date rejects garbage`() {
        assertNull(parseRetrieverDate(null))
        assertNull(parseRetrieverDate(""))
        assertNull(parseRetrieverDate("garbage"))
        assertNull(parseRetrieverDate("2026-01-15T23:30:45Z"))
    }
}
