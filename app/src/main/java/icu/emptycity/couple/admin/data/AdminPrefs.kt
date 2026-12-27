package icu.emptycity.couple.admin.data

import android.content.Context
import icu.emptycity.couple.admin.BuildConfig
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull

class AdminPrefs(context: Context) {
    private val prefs = context.getSharedPreferences("duosuite_admin_v1", Context.MODE_PRIVATE)

    var serverUrl: String
        get() = prefs.getString("server_url", null)?.takeIf { it.isNotBlank() }
            ?: BuildConfig.API_BASE_URL.trimEnd('/')
        set(value) {
            val normalized = normalizeServer(value) ?: return
            prefs.edit().putString("server_url", normalized).apply()
        }

    var autoRefresh: Boolean
        get() = prefs.getBoolean("auto_refresh", false)
        set(value) {
            prefs.edit().putBoolean("auto_refresh", value).apply()
        }

    var logType: String
        get() = prefs.getString("log_type", "access").orEmpty().ifBlank { "access" }
        set(value) {
            prefs.edit().putString("log_type", value).apply()
        }

    var themeKey: String
        get() = prefs.getString("theme", "dark").orEmpty().ifBlank { "dark" }
        set(value) {
            prefs.edit().putString("theme", value).apply()
        }

    fun api(path: String): String {
        if (path.startsWith("http://") || path.startsWith("https://")) return path
        return serverUrl + if (path.startsWith("/")) path else "/$path"
    }
}

fun normalizeServer(input: String): String? {
    var raw = input.trim()
    if (raw.isEmpty()) return null
    if (!raw.startsWith("http://", true) && !raw.startsWith("https://", true)) {
        raw = "https://$raw"
    }
    val url = raw.toHttpUrlOrNull() ?: return null
    if (url.scheme != "http" && url.scheme != "https") return null
    if (url.query != null || url.fragment != null) return null
    var path = url.encodedPath.trimEnd('/')
    if (path.endsWith("/admin")) path = path.removeSuffix("/admin").trimEnd('/')
    val defaultPort = (url.scheme == "http" && url.port == 80) || (url.scheme == "https" && url.port == 443)
    val port = if (defaultPort) "" else ":${url.port}"
    return "${url.scheme}://${url.host}$port$path"
}
