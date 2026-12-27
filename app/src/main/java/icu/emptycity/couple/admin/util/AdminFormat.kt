package icu.emptycity.couple.admin.util

import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

object AdminFormat {
    private val beijing: ZoneId = ZoneId.of("Asia/Shanghai")
    private val fullTime = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss", Locale.US)
    private val shortTime = DateTimeFormatter.ofPattern("MM-dd HH:mm", Locale.US)
    private val clock = DateTimeFormatter.ofPattern("HH:mm", Locale.US)
    private val sqlite = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss", Locale.US)
    private val sqliteMillis = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss.SSS", Locale.US)
    private val localIso = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss", Locale.US)

    fun instant(raw: String): Instant? {
        if (raw.isBlank()) return null
        runCatching { Instant.parse(raw) }.getOrNull()?.let { return it }
        runCatching { OffsetDateTime.parse(raw).toInstant() }.getOrNull()?.let { return it }
        runCatching { LocalDateTime.parse(raw, sqlite).toInstant(ZoneOffset.UTC) }.getOrNull()?.let { return it }
        runCatching { LocalDateTime.parse(raw, sqliteMillis).toInstant(ZoneOffset.UTC) }.getOrNull()?.let { return it }
        runCatching { LocalDateTime.parse(raw, localIso).toInstant(ZoneOffset.UTC) }.getOrNull()?.let { return it }
        return null
    }

    fun dateTime(raw: String): String {
        val value = instant(raw) ?: return raw
        return fullTime.format(value.atZone(beijing))
    }

    fun shortDateTime(raw: String): String {
        val value = instant(raw) ?: return raw
        return shortTime.format(value.atZone(beijing))
    }

    fun clock(raw: String): String {
        val value = instant(raw) ?: return ""
        return clock.format(value.atZone(beijing))
    }

    fun relative(raw: String): String {
        val value = instant(raw) ?: return raw
        val now = Instant.now()
        val seconds = Duration.between(value, now).seconds
        if (seconds < 60) return "刚刚"
        if (seconds < 3600) return "${seconds / 60} 分钟前"
        val then = value.atZone(beijing)
        val today = now.atZone(beijing).toLocalDate()
        val days = ChronoUnit.DAYS.between(then.toLocalDate(), today)
        return when {
            days <= 0L -> "今天 ${clock.format(then)}"
            days == 1L -> "昨天 ${clock.format(then)}"
            days < 7L -> "$days 天前"
            else -> "${then.monthValue} 月 ${then.dayOfMonth} 日"
        }
    }

    fun dayLabel(raw: String): String {
        val value = instant(raw) ?: return ""
        val then = value.atZone(beijing)
        val today = Instant.now().atZone(beijing).toLocalDate()
        val days = ChronoUnit.DAYS.between(then.toLocalDate(), today)
        return when {
            days <= 0L -> "今天"
            days == 1L -> "昨天"
            else -> "${then.monthValue} 月 ${then.dayOfMonth} 日"
        }
    }

    fun bytes(value: Long): String {
        if (value < 1024) return "$value B"
        val kb = value / 1024.0
        if (kb < 1024) return String.format(Locale.US, "%.1f KB", kb)
        val mb = kb / 1024.0
        if (mb < 1024) return String.format(Locale.US, "%.2f MB", mb)
        return String.format(Locale.US, "%.2f GB", mb / 1024.0)
    }

    fun bytesCompact(value: Long): String {
        if (value < 1024) return "$value B"
        val kb = value / 1024.0
        if (kb < 1024) return String.format(Locale.US, "%.1fK", kb)
        val mb = kb / 1024.0
        if (mb < 1024) return String.format(Locale.US, "%.1fM", mb)
        return String.format(Locale.US, "%.1fG", mb / 1024.0)
    }

    fun todayLabel(): String {
        val date = LocalDate.now(beijing)
        val weekdays = listOf("周一", "周二", "周三", "周四", "周五", "周六", "周日")
        return "${date.monthValue} 月 ${date.dayOfMonth} 日 · ${weekdays[date.dayOfWeek.value - 1]}"
    }

    fun uptime(seconds: Long): String {
        val days = seconds / 86400
        val hours = (seconds % 86400) / 3600
        val minutes = (seconds % 3600) / 60
        return when {
            days > 0 -> "$days 天 $hours 小时"
            hours > 0 -> "$hours 小时 $minutes 分"
            else -> "$minutes 分钟"
        }
    }

    fun percent(value: Double): String = String.format(Locale.US, "%.1f%%", value)

    fun quotaPercent(storage: icu.emptycity.couple.admin.data.StorageInfo): Float =
        (storage.percent / 100.0).toFloat().coerceIn(0f, 1f)
}
