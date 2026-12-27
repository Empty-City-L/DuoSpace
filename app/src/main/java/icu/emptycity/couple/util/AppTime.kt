package icu.emptycity.couple.util

import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

object AppTime {
    val zone: ZoneId = ZoneId.of("Asia/Shanghai")
    private val dotFormatter = DateTimeFormatter.ofPattern("yyyy.MM.dd")
    private val dateTimeFormatter = DateTimeFormatter.ofPattern("yyyy.MM.dd HH:mm")
    private val shortDateTimeFormatter = DateTimeFormatter.ofPattern("MM-dd HH:mm")
    private val weekdayNames = listOf("周一", "周二", "周三", "周四", "周五", "周六", "周日")

    fun today(): LocalDate = LocalDate.now(zone)

    fun todayString(): String = today().toString()

    fun daysTogether(startDate: String): Long {
        val start = parseDateOrNull(startDate) ?: return 0
        return ChronoUnit.DAYS.between(start, today())
    }

    fun parseDateOrNull(value: String?): LocalDate? =
        runCatching { LocalDate.parse(value.orEmpty()) }.getOrNull()

    fun nextOccurrence(date: String, repeat: Boolean): LocalDate? {
        val base = parseDateOrNull(date) ?: return null
        if (!repeat) return base
        val today = today()
        var candidate = safeDate(today.year, base.monthValue, base.dayOfMonth)
        if (candidate < today) {
            candidate = safeDate(today.year + 1, base.monthValue, base.dayOfMonth)
        }
        // 纪念日本身还在未来：不要算到它之前的那一次
        if (candidate < base) {
            candidate = safeDate(base.year, base.monthValue, base.dayOfMonth)
        }
        return candidate
    }

    fun daysFromToday(date: LocalDate): Long = ChronoUnit.DAYS.between(today(), date)

    fun daysPast(date: String): Long {
        val parsed = parseDateOrNull(date) ?: return 0
        return ChronoUnit.DAYS.between(parsed, today())
    }

    fun formatDot(date: String): String {
        val parsed = parseDateOrNull(date) ?: return date
        return dotFormatter.format(parsed)
    }

    fun formatWithWeek(date: String): String {
        val parsed = parseDateOrNull(date) ?: return date
        return "${dotFormatter.format(parsed)} · ${weekday(parsed)}"
    }

    fun weekday(date: LocalDate): String =
        weekdayNames.getOrElse(date.dayOfWeek.value - 1) { "" }

    fun formatDateTime(iso: String): String {
        val zoned = parseZoned(iso) ?: return iso
        return dateTimeFormatter.format(zoned)
    }

    fun formatShortDateTime(iso: String): String {
        val zoned = parseZoned(iso) ?: return iso
        return shortDateTimeFormatter.format(zoned)
    }

    fun relativeTime(iso: String): String {
        val zoned = parseZoned(iso) ?: return ""
        val now = ZonedDateTime.now(zone)
        val duration = Duration.between(zoned, now)
        val minutes = duration.toMinutes()
        return when {
            minutes < 1 -> "刚刚"
            minutes < 60 -> "$minutes 分钟前"
            minutes < 60 * 24 -> "${minutes / 60} 小时前"
            minutes < 60 * 48 -> "昨天"
            else -> shortDateTimeFormatter.format(zoned)
        }
    }

    fun elapsedSince(date: String): String {
        val start = parseDateOrNull(date) ?: return ""
        val today = today()
        if (!start.isBefore(today)) return ""
        var years = today.year - start.year
        var months = today.monthValue - start.monthValue
        var days = today.dayOfMonth - start.dayOfMonth
        if (days < 0) {
            months -= 1
            val previousMonth = today.minusMonths(1)
            days += previousMonth.lengthOfMonth()
        }
        if (months < 0) {
            years -= 1
            months += 12
        }
        return buildString {
            if (years > 0) append("$years 年 ")
            if (months > 0) append("$months 个月")
        }.trim()
    }

    fun formatBytes(bytes: Long): String {
        if (bytes < 1024) return "$bytes B"
        val kb = bytes / 1024.0
        if (kb < 1024) return String.format(Locale.CHINA, "%.1f KB", kb)
        val mb = kb / 1024.0
        if (mb < 1024) return String.format(Locale.CHINA, "%.1f MB", mb)
        return String.format(Locale.CHINA, "%.2f GB", mb / 1024.0)
    }

    private fun safeDate(year: Int, month: Int, day: Int): LocalDate {
        val first = LocalDate.of(year, month, 1)
        return first.withDayOfMonth(day.coerceAtMost(first.lengthOfMonth()))
    }

    private fun parseZoned(value: String): ZonedDateTime? {
        if (value.isBlank()) return null
        runCatching { return Instant.parse(value).atZone(zone) }
        runCatching { return OffsetDateTime.parse(value).atZoneSameInstant(zone) }
        runCatching { return LocalDateTime.parse(value).atZone(zone) }
        runCatching { return LocalDate.parse(value).atStartOfDay(zone) }
        return null
    }
}
