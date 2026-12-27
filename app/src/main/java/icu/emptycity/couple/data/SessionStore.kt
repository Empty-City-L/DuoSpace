package icu.emptycity.couple.data

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class PersistentCookieJar(context: Context) : CookieJar {
    private val prefs = context.getSharedPreferences("couple_cookies_v1", Context.MODE_PRIVATE)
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

class SessionStore(context: Context) {
    private val prefs = context.getSharedPreferences("couple_session_v1", Context.MODE_PRIVATE)

    fun saveRememberToken(token: String) {
        if (token.isBlank()) {
            prefs.edit().remove("remember_token").apply()
            return
        }
        runCatching {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, secretKey())
            val encrypted = cipher.doFinal(token.toByteArray(Charsets.UTF_8))
            val payload = ByteArray(cipher.iv.size + encrypted.size)
            cipher.iv.copyInto(payload, 0)
            encrypted.copyInto(payload, cipher.iv.size)
            prefs.edit()
                .putString("remember_token", Base64.encodeToString(payload, Base64.NO_WRAP))
                .apply()
        }.onFailure {
            prefs.edit().remove("remember_token").apply()
        }
    }

    fun rememberToken(): String? {
        val encoded = prefs.getString("remember_token", null) ?: return null
        return runCatching {
            val payload = Base64.decode(encoded, Base64.NO_WRAP)
            if (payload.size <= 12) return null
            val iv = payload.copyOfRange(0, 12)
            val encrypted = payload.copyOfRange(12, payload.size)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, secretKey(), GCMParameterSpec(128, iv))
            String(cipher.doFinal(encrypted), Charsets.UTF_8)
        }.getOrNull()
    }

    fun clearRememberToken() {
        prefs.edit().remove("remember_token").apply()
    }

    fun lastUsername(): String = prefs.getString("last_username", "").orEmpty()

    fun saveLastUsername(username: String) {
        prefs.edit().putString("last_username", username).apply()
    }

    private fun secretKey(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (keyStore.getEntry(KEY_ALIAS, null) as? KeyStore.SecretKeyEntry)?.let {
            return it.secretKey
        }
        val generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            "AndroidKeyStore"
        )
        generator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build()
        )
        return generator.generateKey()
    }

    private companion object {
        const val KEY_ALIAS = "couple_space_remember_key"
    }
}
