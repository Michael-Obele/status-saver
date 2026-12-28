package com.michaelobele.statusvault.media

import android.content.Context
import android.graphics.BitmapFactory
import android.media.ExifInterface
import android.media.MediaMetadataRetriever
import android.net.Uri
import java.io.InputStream
import java.text.ParsePosition
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

/** Header-only poster metadata; every field is null when not extractable. */
data class PosterMetadata(
    val durationMs: Long? = null,
    val width: Int? = null,
    val height: Int? = null,
    val postedAt: Long? = null
)

/**
 * Best-effort extraction for list-time display. Only duration, dimensions and
 * creation-date keys are read — status files carry no poster identity in any
 * header we (or the platform APIs) can see, and none is attempted here.
 * Never throws: failures degrade to nulls so listing cannot fail on metadata.
 */
object PosterMetadataExtractor {
    fun extract(context: Context, item: StatusItem, open: (Uri) -> InputStream): PosterMetadata =
        try {
            when (item.kind) {
                StatusKind.VIDEO -> fromRetriever(context, item, video = true)
                StatusKind.AUDIO -> fromRetriever(context, item, video = false)
                StatusKind.IMAGE -> fromImage(item, open)
                StatusKind.OTHER -> PosterMetadata()
            }
        } catch (_: Exception) {
            PosterMetadata()
        }

    private fun fromRetriever(context: Context, item: StatusItem, video: Boolean): PosterMetadata {
        val retriever = MediaMetadataRetriever()
        try {
            retriever.setDataSource(context, item.uri)
            val duration = retriever.meta(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()
            var width: Int? = null
            var height: Int? = null
            if (video) {
                width = retriever.meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull()
                height = retriever.meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull()
                val rotation = retriever.meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
                if (rotation == 90 || rotation == 270) {
                    val swap = width
                    width = height
                    height = swap
                }
            }
            val postedAt = parseRetrieverDate(retriever.meta(MediaMetadataRetriever.METADATA_KEY_DATE))
            return PosterMetadata(durationMs = duration, width = width, height = height, postedAt = postedAt)
        } catch (_: Exception) {
            return PosterMetadata()
        } finally {
            runCatching { retriever.release() }
        }
    }

    private fun fromImage(item: StatusItem, open: (Uri) -> InputStream): PosterMetadata {
        val bounds = runCatching {
            val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            open(item.uri).use { BitmapFactory.decodeStream(it, null, options) }
            options
        }.getOrNull()
        val width = bounds?.outWidth?.takeIf { it > 0 }
        val height = bounds?.outHeight?.takeIf { it > 0 }
        // Date tags only; EXIF identity/description tags are deliberately not read.
        val postedAt = runCatching {
            open(item.uri).use { stream ->
                val exif = ExifInterface(stream)
                parseExifDateTime(exif.getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL))
                    ?: parseExifDateTime(exif.getAttribute(ExifInterface.TAG_DATETIME))
            }
        }.getOrNull()
        return PosterMetadata(width = width, height = height, postedAt = postedAt)
    }

    private fun MediaMetadataRetriever.meta(key: Int): String? =
        runCatching { extractMetadata(key) }.getOrNull()
}

/** EXIF "yyyy:MM:dd HH:mm:ss" (local time) to epoch ms, strictly parsed; null on garbage. */
internal fun parseExifDateTime(value: String?): Long? {
    val text = value?.trim() ?: return null
    if (text.isEmpty()) return null
    val format = SimpleDateFormat("yyyy:MM:dd HH:mm:ss", Locale.US).apply { isLenient = false }
    return parseStrict(format, text)
}

/** Retriever DATE (ISO-8601 UTC basic format) to epoch ms, strictly parsed; null on garbage. */
internal fun parseRetrieverDate(value: String?): Long? {
    val text = value?.trim() ?: return null
    if (text.isEmpty()) return null
    for (pattern in listOf("yyyyMMdd'T'HHmmss.SSS'Z'", "yyyyMMdd'T'HHmmss'Z'")) {
        val format = SimpleDateFormat(pattern, Locale.US).apply {
            isLenient = false
            timeZone = TimeZone.getTimeZone("UTC")
        }
        parseStrict(format, text)?.let { return it }
    }
    return null
}

private fun parseStrict(format: SimpleDateFormat, text: String): Long? {
    val position = ParsePosition(0)
    val date = format.parse(text, position) ?: return null
    return if (position.index == text.length) date.time else null
}
