package icu.emptycity.couple.admin.data

import android.content.Context
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import org.json.JSONArray
import org.json.JSONObject

class PersistentCookieJar(context: Context) : CookieJar {
    private val prefs = context.getSharedPreferences("duosuite_admin_cookies_v1", Context.MODE_PRIVATE)
    private val cookies = linkedMapOf<String, Cookie>()

    init {
        load()
    }

    @Synchronized
    override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
        if (cookies.isEmpty()) return
        cookies.forEach { cookie ->
            val key = keyOf(cookie)
            if (cookie.expiresAt <= System.currentTimeMillis()) {
                this.cookies.remove(key)
            } else {
                this.cookies[key] = cookie
            }
        }
        persist()
    }

    @Synchronized
    override fun loadForRequest(url: HttpUrl): List<Cookie> {
        val now = System.currentTimeMillis()
        val expired = mutableListOf<String>()
        val result = cookies.values.filter { cookie ->
            if (cookie.expiresAt <= now) {
                expired += keyOf(cookie)
                false
            } else {
                cookie.matches(url)
            }
        }
        if (expired.isNotEmpty()) {
            expired.forEach(cookies::remove)
            persist()
        }
        return result
    }

    @Synchronized
    fun clear() {
        cookies.clear()
        prefs.edit().clear().apply()
    }

    private fun keyOf(cookie: Cookie): String =
        "${cookie.domain}|${cookie.path}|${cookie.name}"

    private fun persist() {
        val array = JSONArray()
        cookies.values.forEach { cookie ->
            array.put(
                JSONObject().apply {
                    put("name", cookie.name)
                    put("value", cookie.value)
                    put("expiresAt", cookie.expiresAt)
                    put("domain", cookie.domain)
                    put("path", cookie.path)
                    put("secure", cookie.secure)
                    put("httpOnly", cookie.httpOnly)
                    put("hostOnly", cookie.hostOnly)
                }
            )
        }
        prefs.edit().putString("cookies", array.toString()).apply()
    }

    private fun load() {
        val raw = prefs.getString("cookies", null) ?: return
        runCatching {
            val array = JSONArray(raw)
            for (index in 0 until array.length()) {
                val json = array.optJSONObject(index) ?: continue
                val domain = json.optString("domain")
                if (domain.isBlank()) continue
                val builder = Cookie.Builder()
                    .name(json.optString("name"))
                    .value(json.optString("value"))
                    .path(json.optString("path", "/"))
                    .expiresAt(json.optLong("expiresAt", Long.MAX_VALUE))
                if (json.optBoolean("hostOnly", false)) {
                    builder.hostOnlyDomain(domain)
                } else {
                    builder.domain(domain)
                }
                if (json.optBoolean("secure", true)) builder.secure()
                if (json.optBoolean("httpOnly", true)) builder.httpOnly()
                val cookie = builder.build()
                cookies[keyOf(cookie)] = cookie
            }
        }
    }
}
