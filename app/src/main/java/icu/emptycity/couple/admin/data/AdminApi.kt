package icu.emptycity.couple.admin.data

import android.content.Context
import icu.emptycity.couple.admin.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class ApiException(val status: Int, override val message: String) : Exception(message)

class AdminApi(context: Context) {
    val prefs = AdminPrefs(context)
    val cookieJar = PersistentCookieJar(context)

    private val jsonMedia = "application/json; charset=utf-8".toMediaType()

    private val client = OkHttpClient.Builder()
        .cookieJar(cookieJar)
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(40, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    private val userAgent = "DuoSpaceAdmin/${BuildConfig.VERSION_NAME} (Android)"

    suspend fun state(): AdminState {
        val json = request("GET", "/api/admin/state")
        return AdminState(
            hasPassword = json.optBoolean("hasPassword"),
            authenticated = json.optBoolean("authenticated"),
            canSetup = json.optBoolean("canSetup")
        )
    }

    suspend fun login(password: String) {
        request("POST", "/api/admin/login", JSONObject().put("password", password))
    }

    suspend fun logout() {
        runCatching { request("POST", "/api/admin/logout", JSONObject()) }
        cookieJar.clear()
    }

    suspend fun overview(): OverviewStats {
        val stats = request("GET", "/api/admin/overview").optJSONObject("stats") ?: JSONObject()
        return OverviewStats(
            users = stats.optInt("users"),
            deletedUsers = stats.optInt("deletedUsers"),
            spaces = stats.optInt("spaces"),
            photos = stats.optInt("photos"),
            notes = stats.optInt("notes"),
            todos = stats.optInt("todos"),
            dates = stats.optInt("dates"),
            uploads = stats.optInt("uploads"),
            uploadBytes = stats.optLong("uploadBytes"),
            dbBytes = stats.optLong("dbBytes"),
            uptime = stats.optLong("uptime"),
            memory = stats.optInt("memory"),
            node = stats.optString("node")
        )
    }

    suspend fun logs(type: String, page: Int, query: String): LogPage {
        val url = prefs.api("/api/admin/logs").toHttpUrl().newBuilder()
            .addQueryParameter("type", type)
            .addQueryParameter("page", page.toString())
            .addQueryParameter("q", query)
            .build()
        val json = request("GET", url.toString())
        return LogPage(
            type = json.optString("type", type),
            page = json.optInt("page", page),
            size = json.optInt("size", 50),
            total = json.optInt("total"),
            rows = json.optJSONArray("rows").objects().map(::parseLogRow)
        )
    }

    suspend fun users(): UsersData {
        val json = request("GET", "/api/admin/users")
        val spaces = json.optJSONArray("spaces").objects().map(::parseSpace)
        val activeFallback = spaces.sumOf { space -> space.members.count { !it.deleted } }
        val deletedFallback = spaces.sumOf { space -> space.members.count { it.deleted } }
        return UsersData(
            spaces = spaces,
            site = parseSite(json.optJSONObject("site") ?: JSONObject()),
            activeUsers = json.optInt("activeUsers", activeFallback),
            deletedUsers = json.optInt("deletedUsers", deletedFallback)
        )
    }

    suspend fun deleteUser(userId: Int) {
        request("DELETE", "/api/admin/users/$userId")
    }

    suspend fun restoreUser(userId: Int) {
        request("POST", "/api/admin/users/$userId/restore", JSONObject())
    }

    suspend fun letters(): List<AdminLetter> {
        val json = request("GET", "/api/admin/letters")
        return json.optJSONArray("letters").objects().map(::parseLetter)
    }

    suspend fun letterDetail(id: Int): AdminLetterDetail {
        val json = request("GET", "/api/admin/letters/$id")
        return AdminLetterDetail(
            letter = parseLetter(json.optJSONObject("letter") ?: JSONObject()),
            opens = json.optJSONArray("opens")?.objects()?.map(::parseLetterOpen) ?: emptyList()
        )
    }

    suspend fun devices(): DevicesData {
        val json = request("GET", "/api/admin/devices")
        val summary = json.optJSONObject("summary") ?: JSONObject()
        return DevicesData(
            devices = json.optJSONArray("devices").objects().map(::parseDevice),
            summary = DeviceSummary(
                devices = summary.optInt("devices"),
                online = summary.optInt("online"),
                requests24h = summary.optInt("requests24h"),
                logins24h = summary.optInt("logins24h")
            )
        )
    }

    suspend fun deviceDetail(key: String): DeviceDetail {
        val json = request("GET", "/api/admin/devices/$key")
        return DeviceDetail(
            device = parseDevice(json.optJSONObject("device") ?: JSONObject()),
            ops = json.optJSONArray("ops").objects().map(::parseDeviceOp)
        )
    }

    suspend fun renameDevice(key: String, name: String) {
        request("POST", "/api/admin/devices/$key/name", JSONObject().put("name", name))
    }

    suspend fun resetPassword(userId: Int, password: String) {
        request(
            "POST",
            "/api/admin/reset-password",
            JSONObject().put("userId", userId).put("password", password)
        )
    }

    suspend fun rotateInvite(spaceId: Int): RotateResult {
        val json = request("POST", "/api/admin/rotate-invite", JSONObject().put("spaceId", spaceId))
        return RotateResult(
            spaceId = json.optInt("spaceId"),
            spaceName = json.optString("spaceName"),
            inviteCode = json.optString("inviteCode"),
            url = json.optString("url")
        )
    }

    suspend fun updateSite(
        mode: String? = null,
        twoFactorEnabled: Boolean? = null,
        rotateCode: Boolean = false
    ): SiteInfo {
        val body = JSONObject()
        if (mode != null) body.put("mode", mode)
        if (twoFactorEnabled != null) body.put("twoFactorEnabled", twoFactorEnabled)
        if (rotateCode) body.put("rotateCode", true)
        val json = request("POST", "/api/admin/site", body)
        return parseSite(json.optJSONObject("site") ?: JSONObject())
    }

    suspend fun updateQuota(spaceId: Int, quotaMb: Int): StorageInfo {
        val json = request(
            "POST",
            "/api/admin/quota",
            JSONObject().put("spaceId", spaceId).put("quotaMb", quotaMb)
        )
        return parseStorage(json.optJSONObject("storage") ?: JSONObject())
    }

    suspend fun clearLogs(type: String) {
        request("POST", "/api/admin/clear", JSONObject().put("type", type))
    }

    private suspend fun request(method: String, path: String, body: JSONObject? = null): JSONObject =
        withContext(Dispatchers.IO) {
            val builder = Request.Builder()
                .url(prefs.api(path))
                .header("Accept", "application/json")
                .header("User-Agent", userAgent)
            when {
                body != null -> builder.method(method, body.toString().toRequestBody(jsonMedia))
                method == "GET" -> builder.get()
                else -> builder.method(method, "{}".toRequestBody(jsonMedia))
            }
            client.newCall(builder.build()).execute().use { response ->
                val text = response.body?.string().orEmpty()
                val json = runCatching { JSONObject(text) }.getOrNull()
                if (!response.isSuccessful) {
                    val message = json?.optString("error").orEmpty().ifBlank {
                        defaultMessage(response.code)
                    }
                    throw ApiException(response.code, message)
                }
                json ?: JSONObject()
            }
        }

    private fun defaultMessage(code: Int): String = when (code) {
        401 -> "需要管理员密码"
        403 -> "没有权限"
        404 -> "接口或记录不存在"
        413 -> "内容超出限制"
        429 -> "操作太频繁，请稍后再试"
        else -> "请求失败（HTTP $code）"
    }
}

private fun JSONArray?.objects(): List<JSONObject> {
    if (this == null) return emptyList()
    val list = ArrayList<JSONObject>(length())
    for (index in 0 until length()) {
        optJSONObject(index)?.let(list::add)
    }
    return list
}

private fun parseSite(json: JSONObject): SiteInfo = SiteInfo(
    mode = json.optString("mode", "code"),
    siteCode = json.optString("siteCode"),
    envLocked = json.optBoolean("envLocked"),
    twoFactorEnabled = json.optBoolean("twoFactorEnabled")
)

private fun parseStorage(json: JSONObject): StorageInfo = StorageInfo(
    usedBytes = json.optLong("usedBytes"),
    quotaBytes = json.optLong("quotaBytes"),
    quotaMb = json.optInt("quotaMb", 512),
    percent = json.optDouble("percent", 0.0)
)

private fun parseMember(json: JSONObject): Member = Member(
    id = json.optInt("id"),
    username = json.optString("username"),
    nickname = json.optString("nickname"),
    avatar = json.optString("avatar"),
    avatarUrl = json.optString("avatarUrl"),
    isAdmin = json.optBoolean("isAdmin"),
    twoFactorEnabled = json.optBoolean("twoFactorEnabled"),
    deletedAt = json.optString("deletedAt"),
    recoverDays = json.optInt("recoverDays"),
    createdAt = json.optString("createdAt")
)

private fun parseSpace(json: JSONObject): SpaceInfo {
    val stats = json.optJSONObject("stats") ?: JSONObject()
    return SpaceInfo(
        id = json.optInt("id"),
        name = json.optString("name"),
        startDate = json.optString("startDate"),
        inviteCode = json.optString("inviteCode"),
        createdAt = json.optString("createdAt"),
        storage = parseStorage(json.optJSONObject("storage") ?: JSONObject()),
        members = json.optJSONArray("members").objects().map(::parseMember),
        stats = SpaceStats(
            photos = stats.optInt("photos"),
            notes = stats.optInt("notes"),
            dates = stats.optInt("dates"),
            todos = stats.optInt("todos")
        )
    )
}

private fun parseLogRow(json: JSONObject): LogRow = LogRow(
    at = json.optString("at"),
    ip = json.optString("ip"),
    method = json.optString("method"),
    path = json.optString("path"),
    status = json.optInt("status"),
    ms = json.optInt("ms"),
    userId = if (json.has("user_id") && !json.isNull("user_id")) json.optInt("user_id") else null,
    ua = json.optString("ua"),
    kind = json.optString("kind"),
    bytes = json.optLong("bytes"),
    url = json.optString("url"),
    action = json.optString("action"),
    username = json.optString("username"),
    success = json.boolValue("success")
)

// Android 的 org.json 不会把 SQLite 的 0/1 当布尔，这里显式兼容。
private fun JSONObject.boolValue(name: String): Boolean = when (val value = opt(name)) {
    is Boolean -> value
    is Number -> value.toInt() != 0
    is String -> value == "1" || value.equals("true", ignoreCase = true)
    else -> false
}

private fun parseDevice(json: JSONObject): DeviceInfo = DeviceInfo(
    key = json.optString("key"),
    ip = json.optString("ip"),
    type = json.optString("type"),
    model = json.optString("model", "未知设备"),
    os = json.optString("os"),
    browser = json.optString("browser"),
    firstAt = json.optString("firstAt"),
    lastAt = json.optString("lastAt"),
    requests = json.optInt("requests"),
    alias = json.optString("alias"),
    user = json.optJSONObject("user")?.let { user ->
        DeviceUser(
            id = user.optInt("id"),
            username = user.optString("username"),
            nickname = user.optString("nickname"),
            avatar = user.optString("avatar"),
            avatarUrl = user.optString("avatarUrl")
        )
    },
    online = json.optBoolean("online"),
    location = json.optJSONObject("location")?.let { location ->
        DeviceLocation(
            country = location.optString("country"),
            region = location.optString("region"),
            city = location.optString("city"),
            isp = location.optString("isp"),
            org = location.optString("org"),
            label = location.optString("label")
        )
    }
)

private fun parseDeviceOp(json: JSONObject): DeviceOp = DeviceOp(
    title = json.optString("title"),
    detail = json.optString("detail"),
    icon = json.optString("icon"),
    tone = json.optString("tone"),
    kind = json.optString("kind"),
    at = json.optString("at"),
    method = json.optString("method"),
    path = json.optString("path"),
    status = json.optInt("status")
)