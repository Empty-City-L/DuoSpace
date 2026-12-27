package icu.emptycity.couple.admin.ui

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import icu.emptycity.couple.admin.data.AdminApi
import icu.emptycity.couple.admin.data.AdminLetter
import icu.emptycity.couple.admin.data.AdminState
import icu.emptycity.couple.admin.data.AdminThemeStyle
import icu.emptycity.couple.admin.data.ApiException
import icu.emptycity.couple.admin.data.DeviceDetail
import icu.emptycity.couple.admin.data.DeviceInfo
import icu.emptycity.couple.admin.data.DeviceSummary
import icu.emptycity.couple.admin.data.DevicesData
import icu.emptycity.couple.admin.data.LogRow
import icu.emptycity.couple.admin.data.Member
import icu.emptycity.couple.admin.data.OverviewStats
import icu.emptycity.couple.admin.data.SiteInfo
import icu.emptycity.couple.admin.data.SpaceInfo
import icu.emptycity.couple.admin.data.normalizeServer
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.IOException
import java.net.ConnectException
import java.net.SocketTimeoutException
import java.net.UnknownHostException

enum class AdminGate { LOADING, LOGIN, NO_PASSWORD, READY }

enum class AdminTab(val label: String) {
    OVERVIEW("概览"),
    LOGS("日志"),
    DEVICES("设备"),
    LETTERS("信封"),
    SPACE("空间"),
    SETTINGS("设置")
}

class AdminViewModel(app: Application) : AndroidViewModel(app) {
    val api = AdminApi(app)
    private val prefs = api.prefs

    val messages = MutableSharedFlow<String>(extraBufferCapacity = 8)

    var gate by mutableStateOf(AdminGate.LOADING)
        private set
    var tab by mutableStateOf(AdminTab.OVERVIEW)
        private set
    var serverUrl by mutableStateOf(prefs.serverUrl)
        private set
    var loginBusy by mutableStateOf(false)
        private set
    var loginError by mutableStateOf<String?>(null)
        private set
    var canSetup by mutableStateOf(false)
        private set

    var overview by mutableStateOf<OverviewStats?>(null)
        private set
    var overviewBusy by mutableStateOf(false)
        private set

    var spaces by mutableStateOf<List<SpaceInfo>>(emptyList())
        private set
    var site by mutableStateOf<SiteInfo?>(null)
        private set
    var activeUsers by mutableStateOf(0)
        private set
    var deletedUsers by mutableStateOf(0)
        private set
    var spacesBusy by mutableStateOf(false)
        private set
    private var spacesLoaded = false

    var logType by mutableStateOf(prefs.logType)
        private set
    var logRows by mutableStateOf<List<LogRow>>(emptyList())
        private set
    var logPage by mutableStateOf(1)
        private set
    var logSize by mutableStateOf(50)
        private set
    var logTotal by mutableStateOf(0)
        private set
    var logQuery by mutableStateOf("")
        private set
    var logsBusy by mutableStateOf(false)
        private set
    private var logsLoaded = false
    private var logSequence = 0

    var letters by mutableStateOf<List<AdminLetter>>(emptyList())
        private set
    var lettersBusy by mutableStateOf(false)
        private set
    private var lettersLoaded = false

    var devices by mutableStateOf<List<DeviceInfo>>(emptyList())
        private set
    var deviceSummary by mutableStateOf<DeviceSummary?>(null)
        private set
    var deviceQuery by mutableStateOf("")
        private set
    var deviceFilter by mutableStateOf("all")
        private set
    var devicesBusy by mutableStateOf(false)
        private set
    private var devicesLoaded = false

    var detail by mutableStateOf<DeviceDetail?>(null)
        private set
    var detailOpen by mutableStateOf(false)
        private set
    var detailBusy by mutableStateOf(false)
        private set
    var detailError by mutableStateOf<String?>(null)
        private set
    private var detailKey: String? = null

    var autoRefresh by mutableStateOf(prefs.autoRefresh)
        private set
    var themeStyle by mutableStateOf(AdminThemeStyle.fromKey(prefs.themeKey))
        private set
    private var autoJob: Job? = null

    init {
        restartAutoRefresh()
        viewModelScope.launch { boot() }
    }

    private suspend fun boot() {
        gate = AdminGate.LOADING
        try {
            val state = api.state()
            applyState(state)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            gate = AdminGate.LOGIN
            loginError = friendly(e)
        }
    }

    private fun applyState(state: AdminState) {
        canSetup = state.canSetup
        when {
            !state.hasPassword -> gate = AdminGate.NO_PASSWORD
            !state.authenticated -> gate = AdminGate.LOGIN
            else -> {
                gate = AdminGate.READY
                loginError = null
                loadOverview()
                if (tab != AdminTab.OVERVIEW) loadTab(tab)
            }
        }
    }

    fun retryBoot() {
        if (gate == AdminGate.LOADING) return
        viewModelScope.launch {
            gate = AdminGate.LOADING
            loginError = null
            try {
                applyState(api.state())
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                gate = AdminGate.LOGIN
                loginError = friendly(e)
            }
        }
    }

    fun login(password: String) {
        if (loginBusy) return
        viewModelScope.launch {
            loginBusy = true
            loginError = null
            try {
                api.login(password)
                gate = AdminGate.READY
                loadOverview()
                if (tab != AdminTab.OVERVIEW) loadTab(tab)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                loginError = if (e is ApiException && e.status == 401) "后台密码不对" else friendly(e)
            } finally {
                loginBusy = false
            }
        }
    }

    fun logout() {
        viewModelScope.launch {
            api.logout()
            resetCaches()
            gate = AdminGate.LOGIN
            loginError = null
            loginBusy = false
        }
    }

    fun changeServer(raw: String): Boolean {
        val normalized = normalizeServer(raw) ?: return false
        prefs.serverUrl = normalized
        serverUrl = normalized
        api.cookieJar.clear()
        resetCaches()
        gate = AdminGate.LOADING
        loginError = null
        viewModelScope.launch {
            try {
                applyState(api.state())
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                gate = AdminGate.LOGIN
                loginError = friendly(e)
            }
        }
        return true
    }

    fun selectTab(next: AdminTab) {
        if (tab == next) return
        tab = next
        loadTab(next, silent = hasData(next))
    }

    fun refresh() {
        loadOverview(silent = overview != null)
        loadTab(tab, silent = hasData(tab))
        messages.tryEmit("已刷新")
    }

    fun updateAutoRefresh(enabled: Boolean) {
        autoRefresh = enabled
        prefs.autoRefresh = enabled
        restartAutoRefresh()
    }

    fun updateTheme(style: AdminThemeStyle) {
        if (themeStyle == style) return
        themeStyle = style
        prefs.themeKey = style.key
    }

    private fun restartAutoRefresh() {
        autoJob?.cancel()
        autoJob = null
        if (!autoRefresh) return
        autoJob = viewModelScope.launch {
            while (isActive) {
                delay(30_000)
                if (gate == AdminGate.READY && !overviewBusy) {
                    loadOverview(silent = true)
                    // 空间/设置页可能有未保存的输入，自动刷新不去碰它们。
                    if (tab == AdminTab.LOGS || tab == AdminTab.DEVICES || tab == AdminTab.LETTERS) {
                        loadTab(tab, silent = true)
                    }
                }
            }
        }
    }

    private fun hasData(target: AdminTab): Boolean = when (target) {
        AdminTab.OVERVIEW -> overview != null
        AdminTab.LOGS -> logsLoaded
        AdminTab.DEVICES -> devicesLoaded
        AdminTab.LETTERS -> lettersLoaded
        AdminTab.SPACE -> spacesLoaded
        AdminTab.SETTINGS -> true
    }

    private fun loadTab(target: AdminTab, silent: Boolean = false) {
        when (target) {
            AdminTab.OVERVIEW -> {
                if (overview == null) loadOverview(silent = false)
            }
            AdminTab.LOGS -> loadLogs(silent)
            AdminTab.DEVICES -> loadDevices(silent)
            AdminTab.LETTERS -> loadLetters(silent)
            AdminTab.SPACE -> loadSpaces(silent)
            AdminTab.SETTINGS -> Unit
        }
    }

    fun loadOverview(silent: Boolean = false) {
        if (overviewBusy) return
        viewModelScope.launch {
            overviewBusy = true
            try {
                overview = api.overview()
                val users = api.users()
                spaces = users.spaces
                site = users.site
                activeUsers = users.activeUsers
                deletedUsers = users.deletedUsers
                spacesLoaded = true
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, silent)
            } finally {
                overviewBusy = false
            }
        }
    }

    fun loadLogs(silent: Boolean = false) {
        val sequence = ++logSequence
        viewModelScope.launch {
            logsBusy = true
            val requestedType = logType
            val requestedPage = logPage
            val requestedQuery = logQuery
            try {
                val page = api.logs(requestedType, requestedPage, requestedQuery)
                if (requestedType == logType && requestedQuery == logQuery && requestedPage == logPage) {
                    logRows = page.rows
                    logTotal = page.total
                    logSize = page.size
                    logPage = page.page
                }
                logsLoaded = true
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, silent)
            } finally {
                if (sequence == logSequence) logsBusy = false
            }
        }
    }

    fun selectLogType(type: String) {
        if (type == logType) return
        logType = type
        prefs.logType = type
        logQuery = ""
        logPage = 1
        logsLoaded = false
        loadLogs()
    }

    fun searchLogs(query: String) {
        val trimmed = query.trim()
        if (trimmed == logQuery) return
        logQuery = trimmed
        logPage = 1
        loadLogs()
    }

    fun goLogPage(page: Int) {
        if (page < 1 || page == logPage) return
        logPage = page
        loadLogs()
    }

    fun clearLogs(type: String) {
        viewModelScope.launch {
            try {
                api.clearLogs(type)
                messages.tryEmit("日志已清空")
                logPage = 1
                loadLogs(silent = true)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, false)
            }
        }
    }

    fun loadLetters(silent: Boolean = false) {
        if (lettersBusy) return
        viewModelScope.launch {
            lettersBusy = true
            try {
                letters = api.letters()
                lettersLoaded = true
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, silent)
            } finally {
                lettersBusy = false
            }
        }
    }

    fun loadDevices(silent: Boolean = false) {
        if (devicesBusy) return
        viewModelScope.launch {
            devicesBusy = true
            try {
                val data: DevicesData = api.devices()
                devices = data.devices
                deviceSummary = data.summary
                devicesLoaded = true
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, silent)
            } finally {
                devicesBusy = false
            }
        }
    }

    fun updateDeviceQuery(query: String) {
        deviceQuery = query
    }

    fun selectDeviceFilter(filter: String) {
        deviceFilter = filter
    }

    fun openDevice(key: String) {
        detailKey = key
        detail = null
        detailError = null
        detailOpen = true
        loadDetail(key)
    }

    private fun loadDetail(key: String) {
        if (detailBusy) return
        viewModelScope.launch {
            detailBusy = true
            detailError = null
            try {
                val data = api.deviceDetail(key)
                if (detailKey == key) detail = data
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                if (e is ApiException && e.status == 401) {
                    onError(e, false)
                } else {
                    detailError = friendly(e)
                }
            } finally {
                detailBusy = false
            }
        }
    }

    fun closeDevice() {
        detailOpen = false
        detail = null
        detailError = null
        detailKey = null
    }

    fun retryDevice() {
        detailKey?.let { loadDetail(it) }
    }

    fun renameDevice(key: String, name: String) {
        viewModelScope.launch {
            try {
                api.renameDevice(key, name)
                messages.tryEmit(if (name.isBlank()) "已恢复自动识别" else "设备名称已更新")
                loadDevices(silent = true)
                if (detailKey == key) loadDetail(key)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, false)
            }
        }
    }

    fun loadSpaces(silent: Boolean = false) {
        if (spacesBusy) return
        viewModelScope.launch {
            spacesBusy = true
            try {
                val data = api.users()
                spaces = data.spaces
                site = data.site
                activeUsers = data.activeUsers
                deletedUsers = data.deletedUsers
                spacesLoaded = true
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, silent)
            } finally {
                spacesBusy = false
            }
        }
    }

    fun saveSite(mode: String, twoFactorEnabled: Boolean, onDone: () -> Unit = {}) {
        viewModelScope.launch {
            try {
                site = api.updateSite(mode = mode, twoFactorEnabled = twoFactorEnabled)
                messages.tryEmit("站点设置已保存")
                onDone()
                loadSpaces(silent = true)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, false)
            }
        }
    }

    fun rotateSiteCode() {
        viewModelScope.launch {
            try {
                site = api.updateSite(rotateCode = true)
                messages.tryEmit("创建码已换成 ${site?.siteCode.orEmpty()}")
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, false)
            }
        }
    }

    fun updateQuota(space: SpaceInfo, quotaMb: Int) {
        viewModelScope.launch {
            try {
                api.updateQuota(space.id, quotaMb)
                messages.tryEmit("存储配额已改为 $quotaMb MB")
                loadSpaces(silent = true)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, false)
            }
        }
    }

    fun rotateInvite(space: SpaceInfo) {
        viewModelScope.launch {
            try {
                val result = api.rotateInvite(space.id)
                messages.tryEmit("邀请码已换成 ${result.inviteCode}")
                loadSpaces(silent = true)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, false)
            }
        }
    }

    fun resetPassword(member: Member, password: String) {
        viewModelScope.launch {
            try {
                api.resetPassword(member.id, password)
                messages.tryEmit("「${member.nickname}」的密码已重置")
                loadSpaces(silent = true)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, false)
            }
        }
    }

    fun deleteUser(member: Member) {
        viewModelScope.launch {
            try {
                api.deleteUser(member.id)
                messages.tryEmit("「${member.nickname}」已删除，3 天内可恢复")
                loadSpaces(silent = true)
                loadOverview(silent = true)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, false)
            }
        }
    }

    fun restoreUser(member: Member) {
        viewModelScope.launch {
            try {
                api.restoreUser(member.id)
                messages.tryEmit("「${member.nickname}」已恢复")
                loadSpaces(silent = true)
                loadOverview(silent = true)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e, false)
            }
        }
    }

    private fun onError(e: Exception, silent: Boolean) {
        if (e is ApiException && e.status == 401) {
            resetCaches()
            gate = AdminGate.LOGIN
            loginError = "登录已过期，请重新输入后台密码"
            return
        }
        if (!silent) messages.tryEmit(friendly(e))
    }

    private fun resetCaches() {
        overview = null
        spaces = emptyList()
        site = null
        spacesLoaded = false
        logRows = emptyList()
        logTotal = 0
        logPage = 1
        logsLoaded = false
        devices = emptyList()
        deviceSummary = null
        devicesLoaded = false
        letters = emptyList()
        lettersLoaded = false
        detail = null
        detailOpen = false
        detailKey = null
    }

    private fun friendly(e: Exception): String = when (e) {
        is ApiException -> e.message
        is UnknownHostException -> "找不到服务器，检查地址或网络"
        is ConnectException -> "连不上服务器，检查地址或网络"
        is SocketTimeoutException -> "服务器响应超时，稍后再试"
        is IOException -> "网络异常，检查连接后重试"
        else -> e.message?.takeIf { it.isNotBlank() } ?: "操作失败"
    }
}
