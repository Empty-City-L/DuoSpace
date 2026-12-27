package icu.emptycity.couple.data

import icu.emptycity.couple.BuildConfig

object Urls {
    val base: String = BuildConfig.API_BASE_URL.trimEnd('/')

    fun api(path: String): String {
        if (path.startsWith("http://") || path.startsWith("https://")) return path
        return base + if (path.startsWith("/")) path else "/$path"
    }

    fun media(path: String): String {
        if (path.isBlank()) return ""
        if (path.startsWith("http://") || path.startsWith("https://")) return path
        return base + if (path.startsWith("/")) path else "/$path"
    }
}
