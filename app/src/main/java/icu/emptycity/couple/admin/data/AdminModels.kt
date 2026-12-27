package icu.emptycity.couple.admin.data

import org.json.JSONObject

data class AdminState(
    val hasPassword: Boolean,
    val authenticated: Boolean,
    val canSetup: Boolean
)

data class OverviewStats(
    val users: Int,
    val deletedUsers: Int,
    val spaces: Int,
    val photos: Int,
    val notes: Int,
    val todos: Int,
    val dates: Int,
    val uploads: Int,
    val uploadBytes: Long,
    val dbBytes: Long,
    val uptime: Long,
    val memory: Int,
    val node: String
)

data class LogRow(
    val at: String,
    val ip: String,
    val method: String,
    val path: String,
    val status: Int,
    val ms: Int,
    val userId: Int?,
    val ua: String,
    val kind: String,
    val bytes: Long,
    val url: String,
    val action: String,
    val username: String,
    val success: Boolean
)

data class LogPage(
    val type: String,
    val page: Int,
    val size: Int,
    val total: Int,
    val rows: List<LogRow>
)

data class SiteInfo(
    val mode: String,
    val siteCode: String,
    val envLocked: Boolean,
    val twoFactorEnabled: Boolean
)

data class StorageInfo(
    val usedBytes: Long,
    val quotaBytes: Long,
    val quotaMb: Int,
    val percent: Double
)

data class Member(
    val id: Int,
    val username: String,
    val nickname: String,
    val avatar: String,
    val avatarUrl: String,
    val isAdmin: Boolean,
    val twoFactorEnabled: Boolean,
    val deletedAt: String,
    val recoverDays: Int,
    val createdAt: String
) {
    val deleted: Boolean get() = deletedAt.isNotBlank()
}

data class SpaceStats(
    val photos: Int,
    val notes: Int,
    val dates: Int,
    val todos: Int
)

data class SpaceInfo(
    val id: Int,
    val name: String,
    val startDate: String,
    val inviteCode: String,
    val createdAt: String,
    val storage: StorageInfo,
    val members: List<Member>,
    val stats: SpaceStats
)

data class UsersData(
    val spaces: List<SpaceInfo>,
    val site: SiteInfo,
    val activeUsers: Int,
    val deletedUsers: Int
)

data class DeviceUser(
    val id: Int,
    val username: String,
    val nickname: String,
    val avatar: String,
    val avatarUrl: String
)

data class DeviceLocation(
    val country: String,
    val region: String,
    val city: String,
    val isp: String,
    val org: String,
    val label: String
)

data class AdminLetter(
    val id: Int,
    val code: String,
    val style: String,
    val title: String,
    val toName: String,
    val sign: String = "",
    val body: String = "",
    val spaceName: String = "",
    val sender: String,
    val createdAt: String,
    val openedAt: String,
    val openedCount: Int,
    val url: String
)

data class AdminLetterOpen(
    val at: String,
    val ip: String,
    val type: String,
    val model: String,
    val os: String,
    val browser: String,
    val ua: String
)

fun parseLetterOpen(json: JSONObject): AdminLetterOpen = AdminLetterOpen(
    at = json.optString("at"),
    ip = json.optString("ip"),
    type = json.optString("type"),
    model = json.optString("model"),
    os = json.optString("os"),
    browser = json.optString("browser"),
    ua = json.optString("ua")
)

data class AdminLetterDetail(
    val letter: AdminLetter,
    val opens: List<AdminLetterOpen>
)

fun parseLetter(json: JSONObject): AdminLetter = AdminLetter(
    id = json.optInt("id"),
    code = json.optString("code"),
    style = json.optString("style", "paper"),
    title = json.optString("title"),
    toName = json.optString("toName"),
    sign = json.optString("sign"),
    body = json.optString("body"),
    spaceName = json.optString("spaceName"),
    sender = json.optString("sender"),
    createdAt = json.optString("createdAt"),
    openedAt = json.optString("openedAt"),
    openedCount = json.optInt("openedCount"),
    url = json.optString("url")
)

data class DeviceInfo(
    val key: String,
    val ip: String,
    val type: String,
    val model: String,
    val os: String,
    val browser: String,
    val firstAt: String,
    val lastAt: String,
    val requests: Int,
    val alias: String,
    val user: DeviceUser?,
    val online: Boolean,
    val location: DeviceLocation?
) {
    val displayName: String get() = alias.ifBlank { model }
}

data class DeviceSummary(
    val devices: Int,
    val online: Int,
    val requests24h: Int,
    val logins24h: Int
)

data class DevicesData(
    val devices: List<DeviceInfo>,
    val summary: DeviceSummary
)

data class DeviceOp(
    val title: String,
    val detail: String,
    val icon: String,
    val tone: String,
    val kind: String,
    val at: String,
    val method: String,
    val path: String,
    val status: Int
)

data class DeviceDetail(
    val device: DeviceInfo,
    val ops: List<DeviceOp>
)

data class RotateResult(
    val spaceId: Int,
    val spaceName: String,
    val inviteCode: String,
    val url: String
)
