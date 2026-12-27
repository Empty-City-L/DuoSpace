package icu.emptycity.couple.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.data.AccentPreset
import icu.emptycity.couple.data.BackgroundPreset
import icu.emptycity.couple.data.ThemeScheme
import icu.emptycity.couple.data.ThemeSettings

@Immutable
data class PaletteColors(
    val gradient: List<Color>,
    val blobs: List<Color>
)

@Immutable
data class AccentColors(
    val primary: Color,
    val deep: Color,
    val soft: Color,
    val gradient: List<Color>
)

@Immutable
data class AppThemeSpec(
    val settings: ThemeSettings,
    val isDark: Boolean,
    val accent: AccentColors,
    val ink: Color,
    val inkSoft: Color,
    val muted: Color,
    val muted2: Color,
    val backgroundGradient: List<Color>,
    val blobs: List<Color>,
    val glassFill: Brush,
    val glassBorder: Brush,
    val navFill: Brush,
    val glassHighlight: Color,
    val contentSurface: Color,
    val contentSurfaceAlt: Color,
    val contentBorder: Color,
    val danger: Color,
    val success: Color,
    val corner: Dp,
    val glassBlur: Dp,
    val glassOpacity: Float,
    val contentOpacity: Float,
    val motion: Boolean
)

val LocalAppTheme = staticCompositionLocalOf<AppThemeSpec> {
    error("AppThemeSpec 未提供；请用 CoupleSpaceTheme 包裹内容")
}

private val LightInk = Color(0xFF3F2337)
private val LightInkSoft = Color(0xFF6D4359)
private val LightMuted = Color(0xFF9A7489)
private val LightMuted2 = Color(0xFFBD95A8)
private val DarkInk = Color(0xFFFFF3F8)
private val DarkInkSoft = Color(0xFFE6CBDC)
private val DarkMuted = Color(0xFFBFA3B4)
private val DarkMuted2 = Color(0xFF8F7587)

private val lightPalettes: Map<BackgroundPreset, PaletteColors> = mapOf(
    BackgroundPreset.ROSE to PaletteColors(
        gradient = listOf(Color(0xFFFFF1F6), Color(0xFFFFE3EF), Color(0xFFF3E8FF), Color(0xFFEAF1FF)),
        blobs = listOf(Color(0xFFFF9CC4), Color(0xFFC9A8FF), Color(0xFFFFC2A8), Color(0xFFA9D4FF))
    ),
    BackgroundPreset.LILAC to PaletteColors(
        gradient = listOf(Color(0xFFFCF5FF), Color(0xFFF2E6FF), Color(0xFFE8E9FF), Color(0xFFF9F1FF)),
        blobs = listOf(Color(0xFFC9A8FF), Color(0xFFB9C8FF), Color(0xFFFFB8D9), Color(0xFFFFD3B8))
    ),
    BackgroundPreset.OCEAN to PaletteColors(
        gradient = listOf(Color(0xFFF3FBFF), Color(0xFFE2F4FF), Color(0xFFE7EAFF), Color(0xFFF6FBFF)),
        blobs = listOf(Color(0xFF8FD3FF), Color(0xFFA9B8FF), Color(0xFF9FE7D8), Color(0xFFFFC9E2))
    ),
    BackgroundPreset.PEACH to PaletteColors(
        gradient = listOf(Color(0xFFFFF8F2), Color(0xFFFFE9DD), Color(0xFFFFE2EE), Color(0xFFF2E9FF)),
        blobs = listOf(Color(0xFFFFB59B), Color(0xFFFF9CC4), Color(0xFFFFD29B), Color(0xFFD7B8FF))
    ),
    BackgroundPreset.MOON to PaletteColors(
        gradient = listOf(Color(0xFFFBFAFF), Color(0xFFF3F0FF), Color(0xFFEDF1FF), Color(0xFFFFF8FB)),
        blobs = listOf(Color(0xFFD9D0FF), Color(0xFFC6D8FF), Color(0xFFFFD9EA), Color(0xFFE8F0FF))
    )
)

private val darkPalettes: Map<BackgroundPreset, PaletteColors> = mapOf(
    BackgroundPreset.ROSE to PaletteColors(
        gradient = listOf(Color(0xFF1B111C), Color(0xFF2A1624), Color(0xFF1B1728), Color(0xFF120F18)),
        blobs = listOf(Color(0xFFFF6F9D), Color(0xFF8E6BFF), Color(0xFFFF9A7A), Color(0xFF4C8EFF))
    ),
    BackgroundPreset.LILAC to PaletteColors(
        gradient = listOf(Color(0xFF16121F), Color(0xFF221631), Color(0xFF1A1530), Color(0xFF0F0D18)),
        blobs = listOf(Color(0xFFA78BFA), Color(0xFF7C6BFF), Color(0xFFFF7FB0), Color(0xFF5E9BFF))
    ),
    BackgroundPreset.OCEAN to PaletteColors(
        gradient = listOf(Color(0xFF0D151C), Color(0xFF10222C), Color(0xFF121B2C), Color(0xFF0C1118)),
        blobs = listOf(Color(0xFF4CC9F0), Color(0xFF5D7BFF), Color(0xFF57E0C0), Color(0xFFFF86B8))
    ),
    BackgroundPreset.PEACH to PaletteColors(
        gradient = listOf(Color(0xFF1B1213), Color(0xFF2A1918), Color(0xFF20151F), Color(0xFF121014)),
        blobs = listOf(Color(0xFFFF9A7A), Color(0xFFFF7FA8), Color(0xFFFFC46B), Color(0xFFB58CFF))
    ),
    BackgroundPreset.MOON to PaletteColors(
        gradient = listOf(Color(0xFF101018), Color(0xFF181628), Color(0xFF141626), Color(0xFF0C0C12)),
        blobs = listOf(Color(0xFFA9A0FF), Color(0xFF8FB8FF), Color(0xFFFFC0D8), Color(0xFF8FE8D5))
    )
)

private fun accentColors(preset: AccentPreset): AccentColors = when (preset) {
    AccentPreset.ROSE -> AccentColors(
        primary = Color(0xFFFF5F8F),
        deep = Color(0xFFEF3D74),
        soft = Color(0xFFFFD3E2),
        gradient = listOf(Color(0xFFFF7FA8), Color(0xFFEF3D74), Color(0xFFB85CFF))
    )
    AccentPreset.LAVENDER -> AccentColors(
        primary = Color(0xFF9B7BFF),
        deep = Color(0xFF7A58E8),
        soft = Color(0xFFE5DAFF),
        gradient = listOf(Color(0xFFB79CFF), Color(0xFF8E6BFF), Color(0xFF6D7BFF))
    )
    AccentPreset.PEACH -> AccentColors(
        primary = Color(0xFFFF8F86),
        deep = Color(0xFFF2646F),
        soft = Color(0xFFFFDAD2),
        gradient = listOf(Color(0xFFFFB59B), Color(0xFFFF7F8F), Color(0xFFD96BFF))
    )
    AccentPreset.SKY -> AccentColors(
        primary = Color(0xFF64B5FF),
        deep = Color(0xFF3D86E8),
        soft = Color(0xFFD6EAFF),
        gradient = listOf(Color(0xFF8FD3FF), Color(0xFF5D9BFF), Color(0xFF8E6BFF))
    )
    AccentPreset.MINT -> AccentColors(
        primary = Color(0xFF38C9A5),
        deep = Color(0xFF1FA786),
        soft = Color(0xFFD2F7ED),
        gradient = listOf(Color(0xFF8FE8D5), Color(0xFF38C9A5), Color(0xFF5D9BFF))
    )
}

private fun buildSpec(settings: ThemeSettings): AppThemeSpec {
    val isDark = settings.darkBase
    val palette = (if (isDark) darkPalettes else lightPalettes)[settings.background]
        ?: if (isDark) darkPalettes.getValue(BackgroundPreset.ROSE) else lightPalettes.getValue(BackgroundPreset.ROSE)
    val accent = accentColors(settings.accent)
    val ink = if (isDark) DarkInk else LightInk
    val inkSoft = if (isDark) DarkInkSoft else LightInkSoft
    val muted = if (isDark) DarkMuted else LightMuted
    val muted2 = if (isDark) DarkMuted2 else LightMuted2

    val glassT = ((settings.glassOpacity - 0.12f) / 0.70f).coerceIn(0f, 1f)
    val contentAlpha = 0.62f + 0.38f * ((settings.contentOpacity - 0.82f) / 0.17f).coerceIn(0f, 1f)

    val glassTop = if (isDark) {
        Color(0xFF3B2C43).copy(alpha = 0.14f + 0.80f * glassT)
    } else {
        Color.White.copy(alpha = 0.10f + 0.86f * glassT)
    }
    val glassBottom = if (isDark) {
        Color(0xFF231B2B).copy(alpha = 0.10f + 0.76f * glassT)
    } else {
        Color.White.copy(alpha = 0.04f + 0.76f * glassT)
    }
    val borderFade = 0.40f + 0.60f * glassT
    val border = if (isDark) {
        Brush.linearGradient(
            listOf(
                Color.White.copy(alpha = 0.34f * borderFade),
                Color.White.copy(alpha = 0.06f * borderFade),
                accent.primary.copy(alpha = 0.24f * borderFade)
            )
        )
    } else {
        Brush.linearGradient(
            listOf(
                Color.White.copy(alpha = 0.95f * borderFade),
                Color.White.copy(alpha = 0.2f * borderFade),
                Color.White.copy(alpha = 0.7f * borderFade)
            )
        )
    }
    val navTop = if (isDark) Color(0xFF302638).copy(alpha = 0.98f) else Color.White.copy(alpha = 0.95f)
    val navBottom = if (isDark) Color(0xFF211A28).copy(alpha = 0.97f) else Color.White.copy(alpha = 0.88f)
    val content = if (isDark) Color(0xFF2B2231) else Color.White
    val contentAlt = if (isDark) Color(0xFF33283A) else Color(0xFFFFF8FB)

    return AppThemeSpec(
        settings = settings,
        isDark = isDark,
        accent = accent,
        ink = ink,
        inkSoft = inkSoft,
        muted = muted,
        muted2 = muted2,
        backgroundGradient = palette.gradient,
        blobs = palette.blobs,
        glassFill = Brush.linearGradient(listOf(glassTop, glassBottom)),
        glassBorder = border,
        navFill = Brush.linearGradient(listOf(navTop, navBottom)),
        glassHighlight = Color.White.copy(alpha = if (isDark) 0.3f else 0.8f),
        contentSurface = content.copy(alpha = contentAlpha),
        contentSurfaceAlt = contentAlt.copy(alpha = contentAlpha),
        contentBorder = if (isDark) Color.White.copy(alpha = 0.09f) else Color.White.copy(alpha = 0.9f),
        danger = if (isDark) Color(0xFFFF7096) else Color(0xFFD33A63),
        success = if (isDark) Color(0xFF7FE0C3) else Color(0xFF2FAE8B),
        corner = settings.cornerRadius.dp,
        glassBlur = settings.glassBlur.dp,
        glassOpacity = settings.glassOpacity,
        contentOpacity = settings.contentOpacity,
        motion = settings.motion
    )
}

private val AppTypography = Typography(
    displayLarge = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Medium,
        fontSize = 61.sp,
        lineHeight = 66.sp,
        letterSpacing = (-1.2).sp
    ),
    displayMedium = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 40.sp,
        lineHeight = 44.sp
    ),
    headlineLarge = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 30.sp,
        lineHeight = 38.sp
    ),
    headlineMedium = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 24.sp,
        lineHeight = 32.sp
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 19.sp,
        lineHeight = 26.sp
    ),
    titleMedium = TextStyle(
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp,
        lineHeight = 22.sp
    ),
    bodyLarge = TextStyle(fontSize = 14.sp, lineHeight = 23.sp),
    bodyMedium = TextStyle(fontSize = 13.sp, lineHeight = 21.sp),
    bodySmall = TextStyle(fontSize = 11.sp, lineHeight = 17.sp),
    labelLarge = TextStyle(fontWeight = FontWeight.SemiBold, fontSize = 13.sp, lineHeight = 18.sp),
    labelMedium = TextStyle(fontWeight = FontWeight.Medium, fontSize = 11.sp, lineHeight = 16.sp),
    labelSmall = TextStyle(fontWeight = FontWeight.Medium, fontSize = 9.sp, lineHeight = 13.sp)
)

private val AppShapes = Shapes(
    extraSmall = androidx.compose.foundation.shape.RoundedCornerShape(10.dp),
    small = androidx.compose.foundation.shape.RoundedCornerShape(14.dp),
    medium = androidx.compose.foundation.shape.RoundedCornerShape(22.dp),
    large = androidx.compose.foundation.shape.RoundedCornerShape(28.dp),
    extraLarge = androidx.compose.foundation.shape.RoundedCornerShape(34.dp)
)

@Composable
fun CoupleSpaceTheme(settings: ThemeSettings, content: @Composable () -> Unit) {
    val spec = remember(settings) { buildSpec(settings) }
    val colorScheme = if (spec.isDark) {
        darkColorScheme(
            primary = spec.accent.primary,
            onPrimary = Color.White,
            secondary = spec.accent.deep,
            onSecondary = Color.White,
            tertiary = spec.accent.soft,
            background = spec.backgroundGradient.first(),
            onBackground = spec.ink,
            surface = spec.contentSurface,
            onSurface = spec.ink,
            surfaceVariant = spec.contentSurfaceAlt,
            onSurfaceVariant = spec.inkSoft,
            outline = spec.muted,
            error = spec.danger,
            onError = Color.White
        )
    } else {
        lightColorScheme(
            primary = spec.accent.primary,
            onPrimary = Color.White,
            secondary = spec.accent.deep,
            onSecondary = Color.White,
            tertiary = spec.accent.soft,
            background = spec.backgroundGradient.first(),
            onBackground = spec.ink,
            surface = spec.contentSurface,
            onSurface = spec.ink,
            surfaceVariant = spec.contentSurfaceAlt,
            onSurfaceVariant = spec.inkSoft,
            outline = spec.muted,
            error = spec.danger,
            onError = Color.White
        )
    }

    CompositionLocalProvider(LocalAppTheme provides spec) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = AppTypography,
            shapes = AppShapes,
            content = content
        )
    }
}
