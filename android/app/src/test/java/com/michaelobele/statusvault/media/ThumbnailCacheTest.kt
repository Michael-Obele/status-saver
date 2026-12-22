package com.michaelobele.statusvault.media

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class ThumbnailCacheTest {
    @get:Rule
    val folder = TemporaryFolder()

    private fun file(path: String, text: String): File =
        File(folder.root, path).apply {
            parentFile?.mkdirs()
            writeText(text)
        }

    @Test
    fun `clearing keeps saved thumbnails and counts removed bytes`() {
        val preview = file("preview.jpg", "preview")
        val frame = file("frames/a.jpg", "frame")
        val keep = file("saved/keep.jpg", "keep")
        val expected = preview.length() + frame.length()

        val freed = clearThumbnailDirectory(folder.root)

        assertEquals(expected, freed)
        assertFalse(preview.exists())
        assertFalse(File(folder.root, "frames").exists())
        assertTrue(keep.exists())
        assertEquals("keep", keep.readText())
    }

    @Test
    fun `missing directory removes nothing`() {
        assertEquals(0L, clearThumbnailDirectory(File(folder.root, "absent")))
    }

    @Test
    fun `empty directory removes nothing`() {
        assertEquals(0L, clearThumbnailDirectory(folder.root))
    }

    @Test
    fun `only the exact saved child is kept`() {
        val keep = file("saved/keep.jpg", "keep")
        val nested = file("saved/nested/deep.jpg", "deep")
        val similar = file("saved-extra.jpg", "extra")
        val similarDir = file("savedness/inner.jpg", "inner")
        val expected = similar.length() + similarDir.length()

        val freed = clearThumbnailDirectory(folder.root)

        assertEquals(expected, freed)
        assertTrue(keep.exists())
        assertTrue(nested.exists())
        assertFalse(similar.exists())
        assertFalse(File(folder.root, "savedness").exists())
    }
}
