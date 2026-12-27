package icu.emptycity.couple.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.net.Uri
import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream

class ImageEncodeException(override val message: String) : Exception(message)

data class EncodedImage(
    val dataUrl: String,
    val byteCount: Int,
    val mime: String,
    val width: Int,
    val height: Int
)

object ImageEncoder {
    private const val MAX_UPLOAD_BYTES = 9 * 1024 * 1024
    private const val RAW_READ_LIMIT = MAX_UPLOAD_BYTES + 16

    suspend fun forPhoto(context: Context, uri: Uri, original: Boolean): EncodedImage =
        withContext(Dispatchers.IO) {
            if (original) encodeOriginal(context, uri) else encodeCompressed(context, uri, 1600, 86)
        }

    suspend fun forAvatar(context: Context, uri: Uri): EncodedImage =
        withContext(Dispatchers.IO) { encodeAvatar(context, uri) }

    private fun encodeOriginal(context: Context, uri: Uri): EncodedImage {
        val mime = context.contentResolver.getType(uri)?.lowercase().orEmpty()
        if (mime == "image/heic" || mime == "image/heif") {
            val bitmap = decodeBitmap(context, uri, 0)
            return encodeBitmap(bitmap, 95, "原图")
        }
        if (mime !in setOf("image/jpeg", "image/jpg", "image/png", "image/webp")) {
            throw ImageEncodeException("只支持 JPG / PNG / WebP（HEIC 会自动转码）")
        }
        val raw = context.contentResolver.openInputStream(uri)?.use {
            readLimited(it, RAW_READ_LIMIT)
        } ?: throw ImageEncodeException("图片读不出来")
        if (raw.size > MAX_UPLOAD_BYTES) {
            throw ImageEncodeException("原图超过 9MB，换小一点或关闭“上传原图”")
        }
        val normalizedMime = if (mime == "image/jpg") "image/jpeg" else mime
        return EncodedImage(
            dataUrl = dataUrl(raw, normalizedMime),
            byteCount = raw.size,
            mime = normalizedMime,
            width = 0,
            height = 0
        )
    }

    private fun encodeCompressed(
        context: Context,
        uri: Uri,
        maxSide: Int,
        quality: Int
    ): EncodedImage {
        val bitmap = decodeBitmap(context, uri, maxSide)
        return encodeBitmap(bitmap, quality, "照片")
    }

    private fun encodeAvatar(context: Context, uri: Uri): EncodedImage {
        val bitmap = decodeBitmap(context, uri, 768)
        val side = minOf(bitmap.width, bitmap.height)
        if (side <= 0) throw ImageEncodeException("图片读不出来")
        val square = Bitmap.createBitmap(
            bitmap,
            (bitmap.width - side) / 2,
            (bitmap.height - side) / 2,
            side,
            side
        )
        val target = 512
        val scaled = if (square.width > target) {
            Bitmap.createScaledBitmap(square, target, target, true)
        } else {
            square
        }
        return encodeBitmap(scaled, 88, "头像")
    }

    private fun decodeBitmap(context: Context, uri: Uri, maxSide: Int): Bitmap {
        return try {
            val source = ImageDecoder.createSource(context.contentResolver, uri)
            ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
                if (maxSide > 0) {
                    val width = info.size.width
                    val height = info.size.height
                    val largest = maxOf(width, height)
                    if (largest > maxSide) {
                        val scale = maxSide.toFloat() / largest
                        decoder.setTargetSize(
                            (width * scale).toInt().coerceAtLeast(1),
                            (height * scale).toInt().coerceAtLeast(1)
                        )
                    }
                }
                decoder.isMutableRequired = false
            }
        } catch (error: Exception) {
            val options = BitmapFactory.Options().apply {
                inJustDecodeBounds = true
            }
            context.contentResolver.openInputStream(uri)?.use {
                BitmapFactory.decodeStream(it, null, options)
            }
            val sample = if (maxSide > 0 && options.outWidth > maxSide) {
                (options.outWidth / maxSide).coerceAtLeast(1)
            } else {
                1
            }
            val decodeOptions = BitmapFactory.Options().apply {
                inSampleSize = sample
            }
            context.contentResolver.openInputStream(uri)?.use {
                BitmapFactory.decodeStream(it, null, decodeOptions)
            } ?: throw ImageEncodeException("图片读不出来")
        }
    }

    private fun encodeBitmap(bitmap: Bitmap, quality: Int, label: String): EncodedImage {
        var working = bitmap
        var currentQuality = quality
        while (currentQuality >= 60) {
            val output = ByteArrayOutputStream()
            working.compress(Bitmap.CompressFormat.JPEG, currentQuality, output)
            val bytes = output.toByteArray()
            if (bytes.size <= MAX_UPLOAD_BYTES) {
                return EncodedImage(
                    dataUrl = dataUrl(bytes, "image/jpeg"),
                    byteCount = bytes.size,
                    mime = "image/jpeg",
                    width = working.width,
                    height = working.height
                )
            }
            currentQuality -= 10
        }
        throw ImageEncodeException("$label 超过 9MB，换小一点或降低画质")
    }

    private fun dataUrl(bytes: ByteArray, mime: String): String =
        "data:$mime;base64,${Base64.encodeToString(bytes, Base64.NO_WRAP)}"

    private fun readLimited(input: java.io.InputStream, limit: Int): ByteArray {
        val output = ByteArrayOutputStream()
        val buffer = ByteArray(64 * 1024)
        var total = 0
        while (true) {
            val read = input.read(buffer)
            if (read <= 0) break
            total += read
            if (total > limit) {
                throw ImageEncodeException("图片超过 9MB")
            }
            output.write(buffer, 0, read)
        }
        return output.toByteArray()
    }
}
