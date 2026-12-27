package icu.emptycity.couple.data

import org.json.JSONArray
import org.json.JSONObject

class ApiException(
    val status: Int,
    override val message: String,
    val retryAfterSeconds: Int? = null
) : Exception(message)

data class AuthConfig(
    val hasUsers: Boolean,
    val registrationMode: String,
    val requiresSiteCode: Boolean,
    val twoFactorEnabled: Boolean
) {
    val createAllowed: Boolean get() = registrationMode != "closed"
    val createNeedsCode: Boolean get() = registrationMode == "code" || requiresSiteCode

    companion object {
        fun from(json: JSONObject): AuthConfig = AuthConfig(
            hasUsers = json.optBoolean("hasUsers", false),
            registrationMode = json.optString("registrationMode", "open"),
            requiresSiteCode = json.optBoolean("requiresSiteCode", false),
            twoFactorEnabled = json.optBoolean("twoFactorEnabled", false)
        )
    }
}

data class ApiUser(
    val id: Long,
    val username: String,
    val nickname: String,
    val avatar: String,
    val avatarUrl: String,
    val isAdmin: Boolean,
    val twoFactorEnabled: Boolean
) {
    companion object {
        fun from(json: JSONObject): ApiUser = ApiUser(
            id = json.optLong("id"),
            username = json.optString("username"),
            nickname = json.optString("nickname"),
            avatar = json.optString("avatar", "🐰"),
            avatarUrl = json.optString("avatarUrl"),
            isAdmin = json.optBoolean("isAdmin", false),
            twoFactorEnabled = json.optBoolean("twoFactorEnabled", false)
        )
    }
}

data class ApiSpace(
    val id: Long,
    val name: String,
    val startDate: String,
    val inviteCode: String,
    val createdAt: String
) {
    companion object {
        fun from(json: JSONObject): ApiSpace = ApiSpace(
            id = json.optLong("id"),
            name = json.optString("name"),
            startDate = json.optString("startDate"),
            inviteCode = json.optString("inviteCode"),
            createdAt = json.optString("createdAt")
        )
    }
}

data class StorageInfo(
    val usedBytes: Long,
    val quotaBytes: Long,
    val quotaMb: Int,
    val percent: Double
) {
    companion object {
        fun from(json: JSONObject?): StorageInfo? {
            if (json == null) return null
            return StorageInfo(
                usedBytes = json.optLong("usedBytes"),
                quotaBytes = json.optLong("quotaBytes"),
                quotaMb = json.optInt("quotaMb"),
                percent = json.optDouble("percent", 0.0)
            )
        }
    }
}

data class SecurityInfo(val twoFactorEnabled: Boolean) {
    companion object {
        fun from(json: JSONObject?): SecurityInfo? =
            json?.let { SecurityInfo(it.optBoolean("twoFactorEnabled", false)) }
    }
}

data class SessionData(
    val user: ApiUser,
    val space: ApiSpace?,
    val partner: ApiUser?,
    val rememberToken: String,
    val storage: StorageInfo?,
    val security: SecurityInfo?
) {
    companion object {
        fun from(json: JSONObject): SessionData = SessionData(
            user = ApiUser.from(json.getJSONObject("user")),
            space = json.optJSONObject("space")?.let(ApiSpace::from),
            partner = json.optJSONObject("partner")?.let(ApiUser::from),
            rememberToken = json.optString("rememberToken"),
            storage = StorageInfo.from(json.optJSONObject("storage")),
            security = SecurityInfo.from(json.optJSONObject("security"))
        )
    }
}

sealed class LoginResult {
    data class Success(val session: SessionData) : LoginResult()
    data class NeedsTwoFactor(val challenge: String) : LoginResult()
}

data class HomeStats(
    val photos: Int,
    val notes: Int,
    val todos: Int,
    val todosDone: Int,
    val dates: Int
) {
    companion object {
        fun from(json: JSONObject?): HomeStats = HomeStats(
            photos = json?.optInt("photos") ?: 0,
            notes = json?.optInt("notes") ?: 0,
            todos = json?.optInt("todos") ?: 0,
            todosDone = json?.optInt("todosDone") ?: 0,
            dates = json?.optInt("dates") ?: 0
        )
    }
}

data class HomePayload(
    val space: ApiSpace?,
    val partner: ApiUser?,
    val stats: HomeStats,
    val photos: List<Photo>,
    val notes: List<Note>,
    val dates: List<DateItem>,
    val todos: List<Todo>
) {
    companion object {
        fun from(json: JSONObject): HomePayload = HomePayload(
            space = json.optJSONObject("space")?.let(ApiSpace::from),
            partner = json.optJSONObject("partner")?.let(ApiUser::from),
            stats = HomeStats.from(json.optJSONObject("stats")),
            photos = json.optJSONArray("photos").objects().map(Photo::from),
            notes = json.optJSONArray("notes").objects().map(Note::from),
            dates = json.optJSONArray("dates").objects().map(DateItem::from),
            todos = json.optJSONArray("todos").objects().map(Todo::from)
        )
    }
}

data class Photo(
    val id: String,
    val dateId: Long?,
    val source: String?,
    val url: String,
    val caption: String,
    val takenOn: String,
    val albumId: Long?,
    val userId: Long?,
    val createdAt: String
) {
    val isVirtualDate: Boolean
        get() = source == "date" || id.startsWith("date-")

    companion object {
        fun from(json: JSONObject): Photo = Photo(
            id = json.opt("id")?.toString() ?: "",
            dateId = if (json.has("dateId") && !json.isNull("dateId")) json.optLong("dateId") else null,
            source = json.stringOrNull("source"),
            url = json.optString("url"),
            caption = json.optString("caption"),
            takenOn = json.optString("takenOn"),
            albumId = if (json.has("albumId") && !json.isNull("albumId")) json.optLong("albumId") else null,
            userId = if (json.has("userId") && !json.isNull("userId")) json.optLong("userId") else null,
            createdAt = json.optString("createdAt")
        )
    }
}

data class Album(
    val id: Long,
    val name: String,
    val kind: String,
    val createdAt: String,
    val count: Int
) {
    val isDates: Boolean get() = kind == "dates"
    val isDaily: Boolean get() = kind == "daily"

    companion object {
        fun from(json: JSONObject): Album = Album(
            id = json.optLong("id"),
            name = json.optString("name"),
            kind = json.optString("kind"),
            createdAt = json.optString("createdAt"),
            count = json.optInt("count")
        )
    }
}

data class PhotosPayload(val photos: List<Photo>, val albums: List<Album>) {
    companion object {
        fun from(json: JSONObject): PhotosPayload = PhotosPayload(
            photos = json.optJSONArray("photos").objects().map(Photo::from),
            albums = json.optJSONArray("albums").objects().map(Album::from)
        )
    }
}

data class Note(
    val id: Long,
    val mood: String,
    val content: String,
    val userId: Long,
    val nickname: String,
    val avatar: String,
    val avatarUrl: String,
    val createdAt: String,
    val audioUrl: String = "",
    val audioMs: Int = 0
) {
    companion object {
        fun from(json: JSONObject): Note = Note(
            id = json.optLong("id"),
            mood = json.optString("mood"),
            content = json.optString("content"),
            userId = json.optLong("userId"),
            nickname = json.optString("nickname"),
            avatar = json.optString("avatar", "🐰"),
            avatarUrl = json.optString("avatarUrl"),
            createdAt = json.optString("createdAt"),
            audioUrl = json.optString("audioUrl"),
            audioMs = json.optInt("audioMs")
        )
    }
}

data class Draft(val content: String, val mood: String, val updatedAt: Long) {
    companion object {
        fun from(json: JSONObject): Draft = Draft(
            content = json.optString("content"),
            mood = json.optString("mood"),
            updatedAt = json.optLong("updatedAt")
        )
    }
}

data class Todo(
    val id: Long,
    val content: String,
    val done: Boolean,
    val userId: Long,
    val doneBy: Long?,
    val doneAt: String,
    val createdAt: String
) {
    companion object {
        fun from(json: JSONObject): Todo = Todo(
            id = json.optLong("id"),
            content = json.optString("content"),
            done = json.optBoolean("done"),
            userId = json.optLong("userId"),
            doneBy = if (json.has("doneBy") && !json.isNull("doneBy")) json.optLong("doneBy") else null,
            doneAt = json.optString("doneAt"),
            createdAt = json.optString("createdAt")
        )
    }
}

data class DateItem(
    val id: Long,
    val title: String,
    val date: String,
    val emoji: String,
    val repeat: Boolean,
    val photoUrl: String,
    val countMode: String,
    val includeStartDay: Boolean,
    val showOnHome: Boolean,
    val createdAt: String
) {
    val isElapsed: Boolean get() = countMode == "elapsed"

    companion object {
        fun from(json: JSONObject): DateItem = DateItem(
            id = json.optLong("id"),
            title = json.optString("title"),
            date = json.optString("date"),
            emoji = json.optString("emoji", "💗"),
            repeat = json.optBoolean("repeat", true),
            photoUrl = json.optString("photoUrl"),
            countMode = json.optString("countMode", "countdown"),
            includeStartDay = json.optBoolean("includeStartDay", false),
            showOnHome = json.optBoolean("showOnHome", true),
            createdAt = json.optString("createdAt")
        )
    }
}

data class DatesPayload(
    val dates: List<DateItem>,
    val startDate: String,
    val spaceName: String
) {
    companion object {
        fun from(json: JSONObject): DatesPayload = DatesPayload(
            dates = json.optJSONArray("dates").objects().map(DateItem::from),
            startDate = json.optString("startDate"),
            spaceName = json.optString("spaceName")
        )
    }
}

data class MePayload(
    val user: ApiUser,
    val space: ApiSpace?,
    val partner: ApiUser?,
    val storage: StorageInfo?,
    val security: SecurityInfo?
) {
    companion object {
        fun from(json: JSONObject): MePayload = MePayload(
            user = ApiUser.from(json.getJSONObject("user")),
            space = json.optJSONObject("space")?.let(ApiSpace::from),
            partner = json.optJSONObject("partner")?.let(ApiUser::from),
            storage = StorageInfo.from(json.optJSONObject("storage")),
            security = SecurityInfo.from(json.optJSONObject("security"))
        )
    }
}

data class ProfileResult(val user: ApiUser, val storage: StorageInfo?) {
    companion object {
        fun from(json: JSONObject): ProfileResult = ProfileResult(
            user = ApiUser.from(json.getJSONObject("user")),
            storage = StorageInfo.from(json.optJSONObject("storage"))
        )
    }
}

data class PhotoUploadResult(
    val photo: Photo,
    val albumId: Long?,
    val albumName: String,
    val storage: StorageInfo?
) {
    companion object {
        fun from(json: JSONObject): PhotoUploadResult {
            val album = json.optJSONObject("album")
            return PhotoUploadResult(
                photo = Photo.from(json.getJSONObject("photo")),
                albumId = album?.optLong("id"),
                albumName = album?.optString("name").orEmpty(),
                storage = StorageInfo.from(json.optJSONObject("storage"))
            )
        }
    }
}

data class DateMutationResult(val date: DateItem, val storage: StorageInfo?) {
    companion object {
        fun from(json: JSONObject): DateMutationResult = DateMutationResult(
            date = DateItem.from(json.getJSONObject("date")),
            storage = StorageInfo.from(json.optJSONObject("storage"))
        )
    }
}

data class WelcomePage(val to: String, val from: String, val title: String, val message: String) {
    companion object {
        fun from(json: JSONObject): WelcomePage = WelcomePage(
            to = json.optString("to"),
            from = json.optString("from"),
            title = json.optString("title"),
            message = json.optString("message")
        )
    }
}

data class WelcomePagePayload(
    val page: WelcomePage,
    val url: String,
    val spaceName: String,
    val inviteCode: String
) {
    companion object {
        fun from(json: JSONObject): WelcomePagePayload = WelcomePagePayload(
            page = WelcomePage.from(json.getJSONObject("page")),
            url = json.optString("url"),
            spaceName = json.optString("spaceName"),
            inviteCode = json.optString("inviteCode")
        )
    }
}

data class PublicWelcomePage(
    val to: String,
    val from: String,
    val title: String,
    val message: String,
    val spaceName: String,
    val startDate: String,
    val days: Long,
    val inviteCode: String
) {
    companion object {
        fun from(json: JSONObject): PublicWelcomePage = PublicWelcomePage(
            to = json.optString("to"),
            from = json.optString("from"),
            title = json.optString("title"),
            message = json.optString("message"),
            spaceName = json.optString("spaceName"),
            startDate = json.optString("startDate"),
            days = json.optLong("days"),
            inviteCode = json.optString("inviteCode")
        )
    }
}

data class TwoFactorSetup(val secret: String, val secretPretty: String, val otpauth: String) {
    companion object {
        fun from(json: JSONObject): TwoFactorSetup = TwoFactorSetup(
            secret = json.optString("secret"),
            secretPretty = json.optString("secretPretty"),
            otpauth = json.optString("otpauth")
        )
    }
}

data class PasswordResult(val rememberToken: String) {
    companion object {
        fun from(json: JSONObject): PasswordResult =
            PasswordResult(json.optString("rememberToken"))
    }
}

data class LetterItem(
    val id: Long,
    val code: String,
    val style: String,
    val title: String,
    val toName: String,
    val sign: String,
    val openedAt: String,
    val openedCount: Int,
    val createdAt: String,
    val url: String
) {
    companion object {
        fun from(json: JSONObject): LetterItem = LetterItem(
            id = json.optLong("id"),
            code = json.optString("code"),
            style = json.optString("style", "paper"),
            title = json.optString("title"),
            toName = json.optString("toName"),
            sign = json.optString("sign"),
            openedAt = json.optString("openedAt"),
            openedCount = json.optInt("openedCount"),
            createdAt = json.optString("createdAt"),
            url = json.optString("url")
        )
    }
}

// ------------------------------------------------------------------ JSON helpers

internal fun JSONObject.stringOrNull(key: String): String? =
    if (has(key) && !isNull(key)) optString(key) else null

internal fun JSONArray?.objects(): List<JSONObject> {
    if (this == null) return emptyList()
    return buildList {
        for (index in 0 until length()) {
            optJSONObject(index)?.let(::add)
        }
    }
}
