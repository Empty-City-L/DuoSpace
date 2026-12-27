package icu.emptycity.couple.data

import android.content.Context
import android.os.Build
import icu.emptycity.couple.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.File
import java.util.concurrent.TimeUnit

class CoupleApi(context: Context) {
    val cookieJar = PersistentCookieJar(context)
    val sessionStore = SessionStore(context)

    val httpClient: OkHttpClient = OkHttpClient.Builder()
        .cookieJar(cookieJar)
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(35, TimeUnit.SECONDS)
        .writeTimeout(90, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    private val jsonMedia = "application/json; charset=utf-8".toMediaTypeOrNull()

    suspend fun authConfig(): AuthConfig = AuthConfig.from(getJson("/api/auth/config"))

    suspend fun login(username: String, password: String, remember: Boolean): LoginResult {
        val json = postJson(
            "/api/auth/login",
            JSONObject().apply {
                put("username", username)
                put("password", password)
                put("remember", remember)
            }
        )
        if (json.optBoolean("needs2fa", false)) {
            return LoginResult.NeedsTwoFactor(json.optString("challenge"))
        }
        val session = SessionData.from(json)
        saveSession(session, username)
        return LoginResult.Success(session)
    }

    suspend fun loginTwoFactor(challenge: String, code: String, remember: Boolean): SessionData {
        val json = postJson(
            "/api/auth/login-2fa",
            JSONObject().apply {
                put("challenge", challenge)
                put("code", code)
                put("remember", remember)
            }
        )
        val session = SessionData.from(json)
        saveSession(session, session.user.username)
        return session
    }

    suspend fun register(
        username: String,
        password: String,
        nickname: String,
        inviteCode: String?,
        spaceName: String?,
        startDate: String?,
        siteCode: String?,
        remember: Boolean
    ): SessionData {
        val body = JSONObject().apply {
            put("username", username)
            put("password", password)
            put("nickname", nickname)
            put("remember", remember)
            if (!inviteCode.isNullOrBlank()) {
                put("inviteCode", inviteCode.trim())
            } else {
                if (!spaceName.isNullOrBlank()) put("spaceName", spaceName)
                if (!startDate.isNullOrBlank()) put("startDate", startDate)
                if (!siteCode.isNullOrBlank()) put("siteCode", siteCode.trim())
            }
        }
        val json = postJson("/api/auth/register", body)
        val session = SessionData.from(json)
        saveSession(session, username)
        return session
    }

    suspend fun rememberLogin(token: String): SessionData {
        val json = postJson("/api/auth/remember", JSONObject().put("token", token))
        val session = SessionData.from(json)
        saveSession(session, session.user.username)
        return session
    }

    suspend fun logout() {
        val token = sessionStore.rememberToken()
        runCatching {
            postJson(
                "/api/auth/logout",
                JSONObject().apply {
                    if (!token.isNullOrBlank()) put("token", token)
                }
            )
        }
        cookieJar.clear()
        sessionStore.clearRememberToken()
    }

    suspend fun me(): MePayload = MePayload.from(getJson("/api/me"))

    suspend fun deviceHint(model: String, platform: String, platformVersion: String) {
        runCatching {
            postJson(
                "/api/device-hint",
                JSONObject().apply {
                    put("model", model.take(80))
                    put("platform", platform.take(40))
                    put("platformVersion", platformVersion.take(40))
                }
            )
        }
    }

    // 每次冷启动报一次「打开了 App」，后台登录日志里能看到；服务端同设备 30 分钟内去重
    suspend fun appOpen() {
        runCatching { postJson("/api/app-open", JSONObject()) }
    }

    suspend fun home(): HomePayload = HomePayload.from(getJson("/api/home"))

    suspend fun photos(): PhotosPayload = PhotosPayload.from(getJson("/api/photos"))

    suspend fun deletePhoto(id: Long): StorageInfo? {
        val json = deleteJson("/api/photos/$id")
        return StorageInfo.from(json.optJSONObject("storage"))
    }

    suspend fun uploadPhoto(
        imageDataUrl: String,
        caption: String,
        takenOn: String,
        albumId: Long?,
        albumName: String?
    ): PhotoUploadResult {
        val body = JSONObject().apply {
            put("image", imageDataUrl)
            if (caption.isNotBlank()) put("caption", caption.trim())
            if (takenOn.isNotBlank()) put("takenOn", takenOn)
            if (!albumName.isNullOrBlank()) {
                put("albumName", albumName.trim())
            } else if (albumId != null && albumId > 0) {
                put("albumId", albumId)
            }
        }
        return PhotoUploadResult.from(postJson("/api/photos", body))
    }

    suspend fun notes(): List<Note> =
        getJson("/api/notes").optJSONArray("notes").objects().map(Note::from)

    suspend fun addNote(content: String, mood: String): Note {
        val json = postJson(
            "/api/notes",
            JSONObject().apply {
                put("content", content)
                if (mood.isNotBlank()) put("mood", mood)
            }
        )
        return Note.from(json.getJSONObject("note"))
    }

    suspend fun addVoiceNote(audioDataUrl: String, durationMs: Int): Note {
        val json = postJson(
            "/api/notes",
            JSONObject().apply {
                put("audio", audioDataUrl)
                put("audioMs", durationMs)
                put("mood", "🎤")
            }
        )
        return Note.from(json.getJSONObject("note"))
    }

    suspend fun deleteNote(id: Long) {
        deleteJson("/api/notes/$id")
    }

    suspend fun draft(): Draft? =
        getJson("/api/draft").optJSONObject("draft")?.let(Draft::from)

    suspend fun saveDraft(content: String, mood: String): Draft? {
        val json = postJson(
            "/api/draft",
            JSONObject().apply {
                put("content", content)
                if (mood.isNotBlank()) put("mood", mood)
            }
        )
        return json.optJSONObject("draft")?.let(Draft::from)
    }

    suspend fun clearDraft() {
        deleteJson("/api/draft")
    }

    suspend fun todos(): List<Todo> =
        getJson("/api/todos").optJSONArray("todos").objects().map(Todo::from)

    suspend fun addTodo(content: String): Todo {
        val json = postJson("/api/todos", JSONObject().put("content", content))
        return Todo.from(json.getJSONObject("todo"))
    }

    suspend fun toggleTodo(id: Long, done: Boolean): Todo {
        val json = patchJson(
            "/api/todos/$id",
            JSONObject().put("done", done)
        )
        return Todo.from(json.getJSONObject("todo"))
    }

    suspend fun deleteTodo(id: Long) {
        deleteJson("/api/todos/$id")
    }

    suspend fun letters(): List<LetterItem> =
        getJson("/api/letters").optJSONArray("letters").objects().map(LetterItem::from)

    suspend fun createLetter(
        style: String,
        toName: String,
        title: String,
        body: String,
        sign: String
    ): LetterItem {
        val payload = JSONObject().apply {
            put("style", style)
            put("toName", toName)
            put("title", title)
            put("body", body)
            put("sign", sign)
        }
        return LetterItem.from(postJson("/api/letters", payload))
    }

    suspend fun deleteLetter(id: Long) {
        deleteJson("/api/letters/$id")
    }

    suspend fun dates(): DatesPayload = DatesPayload.from(getJson("/api/dates"))

    suspend fun addDate(
        title: String,
        date: String,
        emoji: String,
        repeat: Boolean,
        countMode: String,
        showOnHome: Boolean,
        includeStartDay: Boolean,
        image: String?
    ): DateMutationResult {
        val body = dateBody(title, date, emoji, repeat, countMode, showOnHome, includeStartDay, image)
        return DateMutationResult.from(postJson("/api/dates", body))
    }

    suspend fun updateDate(
        id: Long,
        title: String,
        date: String,
        emoji: String,
        repeat: Boolean,
        countMode: String,
        showOnHome: Boolean,
        includeStartDay: Boolean,
        image: String?
    ): DateMutationResult {
        val body = dateBody(title, date, emoji, repeat, countMode, showOnHome, includeStartDay, image)
        return DateMutationResult.from(patchJson("/api/dates/$id", body))
    }

    suspend fun deleteDate(id: Long): StorageInfo? {
        val json = deleteJson("/api/dates/$id")
        return StorageInfo.from(json.optJSONObject("storage"))
    }

    suspend fun updateProfile(
        nickname: String,
        avatar: String,
        avatarImage: String? = null
    ): ProfileResult {
        val body = JSONObject().apply {
            put("nickname", nickname)
            put("avatar", avatar)
            if (avatarImage != null) put("avatarImage", avatarImage)
        }
        return ProfileResult.from(patchJson("/api/profile", body))
    }

    suspend fun updateSpace(name: String, startDate: String): ApiSpace {
        val json = patchJson(
            "/api/space",
            JSONObject().apply {
                put("name", name)
                put("startDate", startDate)
            }
        )
        return ApiSpace.from(json.getJSONObject("space"))
    }

    suspend fun changePassword(
        currentPassword: String,
        newPassword: String,
        keepRemember: Boolean
    ): PasswordResult {
        val json = postJson(
            "/api/account/password",
            JSONObject().apply {
                put("currentPassword", currentPassword)
                put("newPassword", newPassword)
                put("keepRemember", keepRemember)
            }
        )
        val result = PasswordResult.from(json)
        if (result.rememberToken.isNotBlank()) {
            sessionStore.saveRememberToken(result.rememberToken)
        }
        return result
    }

    suspend fun setupTwoFactor(password: String): TwoFactorSetup =
        TwoFactorSetup.from(
            postJson("/api/account/2fa/setup", JSONObject().put("password", password))
        )

    suspend fun enableTwoFactor(code: String) {
        postJson("/api/account/2fa/enable", JSONObject().put("code", code))
    }

    suspend fun disableTwoFactor(password: String, code: String) {
        postJson(
            "/api/account/2fa/disable",
            JSONObject().apply {
                put("password", password)
                put("code", code)
            }
        )
    }

    suspend fun welcomePage(): WelcomePagePayload =
        WelcomePagePayload.from(getJson("/api/welcome-page"))

    suspend fun saveWelcomePage(
        to: String,
        from: String,
        title: String,
        message: String
    ): WelcomePagePayload {
        val body = JSONObject().apply {
            if (to.isNotBlank()) put("to", to)
            if (from.isNotBlank()) put("from", from)
            if (title.isNotBlank()) put("title", title)
            if (message.isNotBlank()) put("message", message)
        }
        return WelcomePagePayload.from(postJson("/api/welcome-page", body))
    }

    suspend fun publicWelcome(code: String): PublicWelcomePage {
        val url = Urls.api("/api/welcome").toHttpUrl().newBuilder()
            .addQueryParameter("code", code)
            .build()
        return PublicWelcomePage.from(getJsonUrl(url.toString()))
    }

    fun clearLocalSession() {
        cookieJar.clear()
        sessionStore.clearRememberToken()
    }

    private fun dateBody(
        title: String,
        date: String,
        emoji: String,
        repeat: Boolean,
        countMode: String,
        showOnHome: Boolean,
        includeStartDay: Boolean,
        image: String?
    ): JSONObject = JSONObject().apply {
        put("title", title)
        put("date", date)
        put("emoji", emoji)
        put("repeat", repeat)
        put("countMode", countMode)
        put("showOnHome", showOnHome)
        put("includeStartDay", includeStartDay)
        if (image != null) put("image", image)
    }

    private fun saveSession(session: SessionData, username: String) {
        if (session.rememberToken.isNotBlank()) {
            sessionStore.saveRememberToken(session.rememberToken)
        }
        if (username.isNotBlank()) sessionStore.saveLastUsername(username)
    }

    private suspend fun getJson(path: String): JSONObject = execute(
        requestBuilder(path).get().build()
    )

    private suspend fun getJsonUrl(url: String): JSONObject = execute(
        Request.Builder()
            .url(url)
            .header("Accept", "application/json")
            .header("User-Agent", USER_AGENT)
            .get()
            .build()
    )

    private suspend fun postJson(path: String, body: JSONObject): JSONObject = execute(
        requestBuilder(path)
            .post(body.toString().toRequestBody(jsonMedia))
            .build()
    )

    private suspend fun patchJson(path: String, body: JSONObject): JSONObject = execute(
        requestBuilder(path)
            .patch(body.toString().toRequestBody(jsonMedia))
            .build()
    )

    private suspend fun deleteJson(path: String): JSONObject = execute(
        requestBuilder(path).delete().build()
    )

    private fun requestBuilder(path: String): Request.Builder = Request.Builder()
        .url(Urls.api(path))
        .header("Accept", "application/json")
        .header("User-Agent", USER_AGENT)

    private suspend fun execute(request: Request): JSONObject = withContext(Dispatchers.IO) {
        httpClient.newCall(request).execute().use { response ->
            val bodyText = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val message = runCatching {
                    JSONObject(bodyText).optString("error")
                }.getOrNull()?.takeIf { it.isNotBlank() }
                    ?: if (response.code == 401) "请先登录"
                    else "请求失败（${response.code}）"
                val retryAfter = response.header("Retry-After")?.toIntOrNull()
                throw ApiException(response.code, message, retryAfter)
            }
            if (bodyText.isBlank()) JSONObject() else JSONObject(bodyText)
        }
    }

    suspend fun downloadMedia(path: String, dest: File): File = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url(Urls.api(path))
            .header("User-Agent", USER_AGENT)
            .get()
            .build()
        httpClient.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                throw ApiException(response.code, "语音下载失败（${response.code}）")
            }
            val body = response.body ?: throw ApiException(response.code, "语音下载失败")
            dest.outputStream().use { out -> body.byteStream().copyTo(out) }
        }
        dest
    }

    private companion object {
        // 机型与安卓版本直接写进 UA：后台按 (IP + UA) 归并设备，机型靠 device-hint 上报时会因为
        // 手机换网络（IP 变）而落到旧键上，导致后台显示「未知设备」。写进 UA 就跟 IP 无关了。
        val USER_AGENT = "CoupleSpaceApp/${BuildConfig.VERSION_NAME} " +
            "(Android ${Build.VERSION.RELEASE}; ${Build.MODEL})"
    }
}
