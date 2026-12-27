package icu.emptycity.couple.admin.ui.theme

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import icu.emptycity.couple.admin.data.AdminThemeStyle

@Immutable
data class AdminGlow(val color: Color, val alpha: Float)

@Immutable
data class AdminShapeSpec(
    val card: RoundedCornerShape,
    val field: RoundedCornerShape,
    val small: RoundedCornerShape,
    val control: RoundedCornerShape,
    val nav: RoundedCornerShape,
    val sheet: RoundedCornerShape,
    val iconButton: RoundedCornerShape,
    val navHeight: Dp,
    val navInset: Dp,
    val navVertical: Dp,
    val navShadow: Dp,
    val cardShadow: Dp,
    val brandCorner: Dp
)

@Immutable
data class AdminPalette(
    val isDark: Boolean,
    val bg: Color,
    val bgGradient: List<Color>,
    val glows: List<AdminGlow>,
    val text: Color,
    val textSoft: Color,
    val muted: Color,
    val muted2: Color,
    val card: Color,
    val cardGradient: List<Color>,
    val cardSolid: Color,
    val line: Color,
    val lineStrong: Color,
    val mutedBg: Color,
    val overlay: Color,
    val accent: Color,
    val accentStrong: Color,
    val accent2: Color,
    val accentBg: Color,
    val green: Color,
    val greenBg: Color,
    val amber: Color,
    val amberBg: Color,
    val red: Color,
    val redBg: Color,
    val primaryGradient: List<Color>,
    val primaryText: Color,
    val disabledBg: Color,
    val disabledText: Color,
    val secondaryBg: Color,
    val secondaryBorder: Color,
    val secondaryText: Color,
    val iconButtonBg: Color,
    val iconButtonBorder: Color,
    val fieldBg: Color,
    val fieldBgFocused: Color,
    val fieldBorder: Color,
    val navGradient: List<Color>,
    val navBorder: Color,
    val navShadowColor: Color,
    val cardShadowColor: Color,
    val cardBorderTop: Color,
    val cardBorderBottom: Color,
    val barGradient: List<Color>,
    val brandGradient: List<Color>,
    val brandStroke: Color,
    val brandDot: Color,
    val headingFont: FontFamily,
    val tagShape: Shape,
    val chipShape: Shape,
    val shape: AdminShapeSpec
)

private val DarkShape = AdminShapeSpec(
    card = RoundedCornerShape(22.dp),
    field = RoundedCornerShape(14.dp),
    small = RoundedCornerShape(12.dp),
    control = RoundedCornerShape(10.dp),
    nav = RoundedCornerShape(24.dp),
    sheet = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
    iconButton = RoundedCornerShape(13.dp),
    navHeight = 68.dp,
    navInset = 14.dp,
    navVertical = 10.dp,
    navShadow = 20.dp,
    cardShadow = 16.dp,
    brandCorner = 20.dp
)

private val MistShape = DarkShape.copy(
    card = RoundedCornerShape(24.dp),
    nav = RoundedCornerShape(26.dp),
    sheet = RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp),
    navShadow = 18.dp,
    cardShadow = 18.dp
)

private val PaperShape = AdminShapeSpec(
    card = RoundedCornerShape(4.dp),
    field = RoundedCornerShape(2.dp),
    small = RoundedCornerShape(2.dp),
    control = RoundedCornerShape(2.dp),
    nav = RoundedCornerShape(0.dp),
    sheet = RoundedCornerShape(0.dp),
    iconButton = RoundedCornerShape(2.dp),
    navHeight = 76.dp,
    navInset = 0.dp,
    navVertical = 0.dp,
    navShadow = 0.dp,
    cardShadow = 0.dp,
    brandCorner = 2.dp
)

private val DarkPalette = AdminPalette(
    isDark = true,
    bg = Color(0xFF07090F),
    bgGradient = listOf(Color(0xFF090B12), Color(0xFF07090F), Color(0xFF0A0C13)),
    glows = listOf(
        AdminGlow(Color(0xFF2563EB), 0.34f),
        AdminGlow(Color(0xFF7C3AED), 0.26f),
        AdminGlow(Color(0xFF0E7490), 0.22f)
    ),
    text = Color(0xFFF2F5FC),
    textSoft = Color(0xFFC7CCDB),
    muted = Color(0xFF858CA2),
    muted2 = Color(0xFF5D6478),
    card = Color(0xB3151A26),
    cardGradient = listOf(Color(0xB31A2030), Color(0xB3121722)),
    cardSolid = Color(0xFF141A26),
    line = Color(0x16FFFFFF),
    lineStrong = Color(0x2EFFFFFF),
    mutedBg = Color(0x0DFFFFFF),
    overlay = Color(0x99000000),
    accent = Color(0xFF6EE7FF),
    accentStrong = Color(0xFF7DEAFF),
    accent2 = Color(0xFFA78BFA),
    accentBg = Color(0x1A6EE7FF),
    green = Color(0xFF4ADE9B),
    greenBg = Color(0x1A4ADE9B),
    amber = Color(0xFFFBBF5E),
    amberBg = Color(0x1AFBBF5E),
    red = Color(0xFFFB7185),
    redBg = Color(0x1AFB7185),
    primaryGradient = listOf(Color(0xFF8CF0FF), Color(0xFFB7A4FF)),
    primaryText = Color(0xFF0A0D14),
    disabledBg = Color(0xFF232A38),
    disabledText = Color(0xFF8A91A6),
    secondaryBg = Color(0x0FFFFFFF),
    secondaryBorder = Color(0x16FFFFFF),
    secondaryText = Color(0xFF7DEAFF),
    iconButtonBg = Color(0x14FFFFFF),
    iconButtonBorder = Color(0x16FFFFFF),
    fieldBg = Color(0x08FFFFFF),
    fieldBgFocused = Color(0x0FFFFFFF),
    fieldBorder = Color(0x16FFFFFF),
    navGradient = listOf(Color(0xB8121723), Color(0xB30E121C)),
    navBorder = Color(0x16FFFFFF),
    navShadowColor = Color(0x8C000000),
    cardShadowColor = Color(0x66000000),
    cardBorderTop = Color(0x2EFFFFFF),
    cardBorderBottom = Color(0x08FFFFFF),
    barGradient = listOf(Color(0xFF6EE7FF), Color(0xFFA78BFA)),
    brandGradient = listOf(Color(0x2E6EE7FF), Color(0x337C3AED)),
    brandStroke = Color(0xFF9FF0FF),
    brandDot = Color(0xFFB7A4FF),
    headingFont = FontFamily.Default,
    tagShape = CircleShape,
    chipShape = CircleShape,
    shape = DarkShape
)

private val MistPalette = AdminPalette(
    isDark = false,
    bg = Color(0xFFF5F2FB),
    bgGradient = listOf(Color(0xFFFBF8FD), Color(0xFFF5F2FB), Color(0xFFF7F4FC)),
    glows = listOf(
        AdminGlow(Color(0xFFFFB7CE), 0.40f),
        AdminGlow(Color(0xFFC3CBFF), 0.36f),
        AdminGlow(Color(0xFFBFE8FF), 0.30f)
    ),
    text = Color(0xFF372B45),
    textSoft = Color(0xFF5A4A68),
    muted = Color(0xFF8D7E9B),
    muted2 = Color(0xFFB0A3BC),
    card = Color(0xC7FFFFFF),
    cardGradient = listOf(Color(0xF2FFFFFF), Color(0xE6FFFFFF)),
    cardSolid = Color(0xFFFFFFFF),
    line = Color(0x1A5A3F6E),
    lineStrong = Color(0x2E5A3F6E),
    mutedBg = Color(0x0F5A3F6E),
    overlay = Color(0x66000000),
    accent = Color(0xFFE8618C),
    accentStrong = Color(0xFFD94E7C),
    accent2 = Color(0xFF7C8CFF),
    accentBg = Color(0x17E8618C),
    green = Color(0xFF2E9E73),
    greenBg = Color(0x172E9E73),
    amber = Color(0xFFB97A1E),
    amberBg = Color(0x17B97A1E),
    red = Color(0xFFD64B5F),
    redBg = Color(0x17D64B5F),
    primaryGradient = listOf(Color(0xFFF0789E), Color(0xFFE8618C)),
    primaryText = Color(0xFFFFFFFF),
    disabledBg = Color(0xE6DDD6E6),
    disabledText = Color(0xFF7C6F88),
    secondaryBg = Color(0xF2FFFFFF),
    secondaryBorder = Color(0x1F5A3F6E),
    secondaryText = Color(0xFFD94E7C),
    iconButtonBg = Color(0xCCFFFFFF),
    iconButtonBorder = Color(0x1A5A3F6E),
    fieldBg = Color(0xB3FFFFFF),
    fieldBgFocused = Color(0xE6FFFFFF),
    fieldBorder = Color(0x1F5A3F6E),
    navGradient = listOf(Color(0xF2FFFFFF), Color(0xE6FFFFFF)),
    navBorder = Color(0x1A5A3F6E),
    navShadowColor = Color(0x1F5F3E78),
    cardShadowColor = Color(0x145F3E78),
    cardBorderTop = Color(0xFFFFFFFF),
    cardBorderBottom = Color(0x66FFFFFF),
    barGradient = listOf(Color(0xFFE8618C), Color(0xFF7C8CFF)),
    brandGradient = listOf(Color(0xFFFFF0F5), Color(0xFFEDEFFF)),
    brandStroke = Color(0xFFD94E7C),
    brandDot = Color(0xFFE8618C),
    headingFont = FontFamily.Default,
    tagShape = CircleShape,
    chipShape = CircleShape,
    shape = MistShape
)

private val PaperPalette = AdminPalette(
    isDark = false,
    bg = Color(0xFFF2EFE7),
    bgGradient = listOf(Color(0xFFF2EFE7), Color(0xFFF2EFE7)),
    glows = emptyList(),
    text = Color(0xFF211E18),
    textSoft = Color(0xFF4A4438),
    muted = Color(0xFF857C6B),
    muted2 = Color(0xFFA79D89),
    card = Color(0xFFFBF9F3),
    cardGradient = listOf(Color(0xFFFBF9F3), Color(0xFFFBF9F3)),
    cardSolid = Color(0xFFFBF9F3),
    line = Color(0xFFDCD5C5),
    lineStrong = Color(0xFFCFC6B2),
    mutedBg = Color(0x0D211E18),
    overlay = Color(0x66000000),
    accent = Color(0xFFA65314),
    accentStrong = Color(0xFF8C430F),
    accent2 = Color(0xFF2F5D50),
    accentBg = Color(0x14A65314),
    green = Color(0xFF3C6B4F),
    greenBg = Color(0x173C6B4F),
    amber = Color(0xFF9A6A12),
    amberBg = Color(0x179A6A12),
    red = Color(0xFFA33B32),
    redBg = Color(0x17A33B32),
    primaryGradient = listOf(Color(0xFF211E18), Color(0xFF211E18)),
    primaryText = Color(0xFFFBF9F3),
    disabledBg = Color(0xFFE5DED2C4),
    disabledText = Color(0xFF8B8070),
    secondaryBg = Color(0x00FFFFFF),
    secondaryBorder = Color(0xFFDCD5C5),
    secondaryText = Color(0xFFA65314),
    iconButtonBg = Color(0xFFFBF9F3),
    iconButtonBorder = Color(0xFFDCD5C5),
    fieldBg = Color(0xFFFFFDF8),
    fieldBgFocused = Color(0xFFFFFDF8),
    fieldBorder = Color(0xFFDCD5C5),
    navGradient = listOf(Color(0xFFFBF9F3), Color(0xFFFBF9F3)),
    navBorder = Color(0xFFDCD5C5),
    navShadowColor = Color(0x00000000),
    cardShadowColor = Color(0x00000000),
    cardBorderTop = Color(0xFFDCD5C5),
    cardBorderBottom = Color(0xFFDCD5C5),
    barGradient = listOf(Color(0xFFA65314), Color(0xFFA65314)),
    brandGradient = listOf(Color(0xFFFBF9F3), Color(0xFFFBF9F3)),
    brandStroke = Color(0xFFA65314),
    brandDot = Color(0xFFA65314),
    headingFont = FontFamily.Serif,
    tagShape = RoundedCornerShape(2.dp),
    chipShape = RoundedCornerShape(2.dp),
    shape = PaperShape
)

private val LocalAdminPalette = staticCompositionLocalOf { DarkPalette }

object AdminTheme {
    val colors: AdminPalette
        @Composable @ReadOnlyComposable get() = LocalAdminPalette.current

    val shape: AdminShapeSpec
        @Composable @ReadOnlyComposable get() = LocalAdminPalette.current.shape
}

private val AdminTypography = Typography(
    titleLarge = TextStyle(
        fontSize = 27.sp,
        lineHeight = 32.sp,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = (-0.4).sp
    ),
    titleMedium = TextStyle(
        fontSize = 16.sp,
        lineHeight = 22.sp,
        fontWeight = FontWeight.SemiBold
    ),
    bodyLarge = TextStyle(fontSize = 14.sp, lineHeight = 22.sp),
    bodyMedium = TextStyle(fontSize = 13.sp, lineHeight = 20.sp),
    bodySmall = TextStyle(fontSize = 11.sp, lineHeight = 17.sp),
    labelSmall = TextStyle(fontSize = 10.sp, lineHeight = 14.sp, letterSpacing = 0.3.sp)
)

private val AdminShapes = Shapes(
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(24.dp)
)

@Composable
fun DuoAdminTheme(style: AdminThemeStyle, content: @Composable () -> Unit) {
    val palette = when (style) {
        AdminThemeStyle.DARK -> DarkPalette
        AdminThemeStyle.MIST -> MistPalette
        AdminThemeStyle.PAPER -> PaperPalette
    }
    val scheme = if (palette.isDark) {
        darkColorScheme(
            primary = palette.accent,
            onPrimary = palette.primaryText,
            secondary = palette.accent2,
            background = palette.bg,
            onBackground = palette.text,
            surface = palette.cardSolid,
            onSurface = palette.text,
            error = palette.red,
            onError = palette.primaryText
        )
    } else {
        lightColorScheme(
            primary = palette.accent,
            onPrimary = palette.primaryText,
            secondary = palette.accent2,
            background = palette.bg,
            onBackground = palette.text,
            surface = palette.cardSolid,
            onSurface = palette.text,
            error = palette.red,
            onError = palette.primaryText
        )
    }

    val view = LocalView.current
    val activity = view.context.findActivity()
    SideEffect {
        if (activity != null) {
            WindowCompat.getInsetsController(activity.window, view).apply {
                isAppearanceLightStatusBars = !palette.isDark
                isAppearanceLightNavigationBars = !palette.isDark
            }
        }
    }

    CompositionLocalProvider(LocalAdminPalette provides palette) {
        MaterialTheme(
            colorScheme = scheme,
            typography = AdminTypography,
            shapes = AdminShapes,
            content = content
        )
    }
}

@Composable
fun AdminBackdrop(content: @Composable BoxScope.() -> Unit) {
    val palette = AdminTheme.colors
    Box(
        Modifier
            .fillMaxSize()
            .background(Brush.linearGradient(palette.bgGradient))
    ) {
        if (palette.glows.isNotEmpty()) {
            Canvas(Modifier.fillMaxSize()) {
                val centers = listOf(
                    Offset(size.width * 0.05f, size.height * -0.02f),
                    Offset(size.width * 1.06f, size.height * 0.18f),
                    Offset(size.width * 0.24f, size.height * 1.06f)
                )
                val radii = listOf(size.width * 0.95f, size.width * 0.82f, size.width * 0.95f)
                palette.glows.take(3).forEachIndexed { index, glow ->
                    val center = centers[index]
                    val radius = radii[index]
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(glow.color.copy(alpha = glow.alpha), Color.Transparent),
                            center = center,
                            radius = radius
                        ),
                        radius = radius,
                        center = center
                    )
                }
            }
        }
        content()
    }
}

private fun Context.findActivity(): Activity? {
    var context: Context = this
    while (context is ContextWrapper) {
        if (context is Activity) return context
        context = context.baseContext
    }
    return null
}
