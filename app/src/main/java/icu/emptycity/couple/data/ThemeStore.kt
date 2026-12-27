package icu.emptycity.couple.data

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

enum class ThemeScheme(val label: String, val tagline: String) {
    AURORA("A · 极光液态", "高透、强模糊、流动高光"),
    FROST("B · 柔雾玻璃", "低透、柔焦、内容优先"),
    MIDNIGHT("C · 夜阑玻璃", "深色底、月光玻璃、安静"),
    CUSTOM("自定义", "自己调透明度、柔化和圆角")
}

enum class BackgroundPreset(val label: String) {
    ROSE("樱粉"),
    LILAC("紫雾"),
    OCEAN("海盐"),
    PEACH("蜜桃"),
    MOON("月白")
}

enum class AccentPreset(val label: String) {
    ROSE("玫瑰"),
    LAVENDER("薰衣草"),
    PEACH("蜜桃"),
    SKY("晴空"),
    MINT("薄荷")
}

data class ThemeSettings(
    val scheme: ThemeScheme = ThemeScheme.AURORA,
    val background: BackgroundPreset = BackgroundPreset.ROSE,
    val accent: AccentPreset = AccentPreset.ROSE,
    val glassOpacity: Float = 0.30f,
    val glassBlur: Float = 42f,
    val cornerRadius: Float = 32f,
    val contentOpacity: Float = 0.92f,
    val motion: Boolean = true,
    val darkBase: Boolean = false,
    val photoDissolve: Boolean = true,
    val dateLayout: String = "grid",
    val homeLayout: String = "compact"
)

class ThemeStore(context: Context) {
    private val prefs: SharedPreferences =
        context.getSharedPreferences("couple_theme_v1", Context.MODE_PRIVATE)

    private val _settings = MutableStateFlow(load())
    val settings: StateFlow<ThemeSettings> = _settings.asStateFlow()

    fun selectScheme(scheme: ThemeScheme) {
        if (scheme == ThemeScheme.CUSTOM) {
            update { it.copy(scheme = ThemeScheme.CUSTOM) }
            return
        }
        update { current ->
            when (scheme) {
                ThemeScheme.AURORA -> current.copy(
                    scheme = scheme,
                    glassOpacity = 0.30f,
                    glassBlur = 42f,
                    cornerRadius = 32f,
                    contentOpacity = 0.92f,
                    motion = true,
                    darkBase = false
                )
                ThemeScheme.FROST -> current.copy(
                    scheme = scheme,
                    glassOpacity = 0.72f,
                    glassBlur = 22f,
                    cornerRadius = 28f,
                    contentOpacity = 0.97f,
                    motion = false,
                    darkBase = false
                )
                ThemeScheme.MIDNIGHT -> current.copy(
                    scheme = scheme,
                    glassOpacity = 0.34f,
                    glassBlur = 38f,
                    cornerRadius = 32f,
                    contentOpacity = 0.92f,
                    motion = true,
                    darkBase = true
                )
                ThemeScheme.CUSTOM -> current.copy(scheme = ThemeScheme.CUSTOM)
            }
        }
    }

    fun selectBackground(preset: BackgroundPreset) {
        update { it.copy(background = preset) }
    }

    fun selectAccent(preset: AccentPreset) {
        update { it.copy(accent = preset) }
    }

    fun updateCustom(
        glassOpacity: Float = _settings.value.glassOpacity,
        glassBlur: Float = _settings.value.glassBlur,
        cornerRadius: Float = _settings.value.cornerRadius,
        contentOpacity: Float = _settings.value.contentOpacity,
        motion: Boolean = _settings.value.motion,
        darkBase: Boolean = _settings.value.darkBase
    ) {
        update {
            it.copy(
                scheme = ThemeScheme.CUSTOM,
                glassOpacity = glassOpacity.coerceIn(0.12f, 0.82f),
                glassBlur = glassBlur.coerceIn(0f, 60f),
                cornerRadius = cornerRadius.coerceIn(18f, 40f),
                contentOpacity = contentOpacity.coerceIn(0.82f, 0.99f),
                motion = motion,
                darkBase = darkBase
            )
        }
    }

    fun setPhotoDissolve(enabled: Boolean) {
        update { it.copy(photoDissolve = enabled) }
    }

    fun setDateLayout(value: String) {
        update { it.copy(dateLayout = if (value == "list") "list" else "grid") }
    }

    fun setHomeLayout(value: String) {
        update { it.copy(homeLayout = if (value == "classic") "classic" else "compact") }
    }

    fun resetAppearance() {
        update {
            ThemeSettings(
                background = it.background,
                accent = it.accent
            )
        }
    }

    private fun update(transform: (ThemeSettings) -> ThemeSettings) {
        val next = transform(_settings.value)
        _settings.value = next
        prefs.edit()
            .putString("scheme", next.scheme.name)
            .putString("background", next.background.name)
            .putString("accent", next.accent.name)
            .putFloat("glass_opacity", next.glassOpacity)
            .putFloat("glass_blur", next.glassBlur)
            .putFloat("corner_radius", next.cornerRadius)
            .putFloat("content_opacity", next.contentOpacity)
            .putBoolean("motion", next.motion)
            .putBoolean("dark_base", next.darkBase)
            .putBoolean("photo_dissolve", next.photoDissolve)
            .putString("date_layout", next.dateLayout)
            .putString("home_layout", next.homeLayout)
            .apply()
    }

    private fun load(): ThemeSettings {
        val defaults = ThemeSettings()
        fun enumOf(name: String?, fallback: ThemeScheme) =
            runCatching { ThemeScheme.valueOf(name ?: "") }.getOrDefault(fallback)

        return ThemeSettings(
            scheme = runCatching {
                ThemeScheme.valueOf(prefs.getString("scheme", defaults.scheme.name) ?: defaults.scheme.name)
            }.getOrDefault(defaults.scheme),
            background = runCatching {
                BackgroundPreset.valueOf(
                    prefs.getString("background", defaults.background.name) ?: defaults.background.name
                )
            }.getOrDefault(defaults.background),
            accent = runCatching {
                AccentPreset.valueOf(
                    prefs.getString("accent", defaults.accent.name) ?: defaults.accent.name
                )
            }.getOrDefault(defaults.accent),
            glassOpacity = prefs.getFloat("glass_opacity", defaults.glassOpacity),
            glassBlur = prefs.getFloat("glass_blur", defaults.glassBlur),
            cornerRadius = prefs.getFloat("corner_radius", defaults.cornerRadius),
            contentOpacity = prefs.getFloat("content_opacity", defaults.contentOpacity),
            motion = prefs.getBoolean("motion", defaults.motion),
            darkBase = prefs.getBoolean("dark_base", defaults.darkBase),
            photoDissolve = prefs.getBoolean("photo_dissolve", defaults.photoDissolve),
            dateLayout = if (prefs.getString("date_layout", "grid") == "list") "list" else "grid",
            homeLayout = if (prefs.getString("home_layout", "compact") == "classic") "classic" else "compact"
        )
    }
}
