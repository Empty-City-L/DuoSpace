package icu.emptycity.couple.ui

import android.app.Application
import android.os.Build
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import icu.emptycity.couple.CoupleSpaceApplication
import icu.emptycity.couple.data.AccentPreset
import icu.emptycity.couple.data.Album
import icu.emptycity.couple.data.ApiException
import icu.emptycity.couple.data.AuthConfig
import icu.emptycity.couple.data.BackgroundPreset
import icu.emptycity.couple.data.DateItem
import icu.emptycity.couple.data.DatesPayload
import icu.emptycity.couple.data.Draft
import icu.emptycity.couple.data.HomePayload
import icu.emptycity.couple.data.LetterItem
import icu.emptycity.couple.data.LoginResult
import icu.emptycity.couple.data.Note
import icu.emptycity.couple.data.Photo
import icu.emptycity.couple.data.PublicWelcomePage
import icu.emptycity.couple.data.SecurityInfo
import icu.emptycity.couple.data.SessionData
import icu.emptycity.couple.data.StorageInfo
import icu.emptycity.couple.data.ThemeScheme
import icu.emptycity.couple.data.ThemeSettings
import icu.emptycity.couple.data.Todo
import icu.emptycity.couple.data.TwoFactorSetup
import icu.emptycity.couple.data.WelcomePagePayload
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.io.File

enum class MainTab(val id: String, val label: String) {
    HOME("home", "首页"),
    ALBUM("album", "相册"),
    DATES("dates", "纪念日"),
    HEART("heart", "心语"),
    SETTINGS("settings", "我的")
}

enum class SessionPhase { LOADING, LOGGED_OUT, LOGGED_IN }

data class AppUiState(
    val phase: SessionPhase = SessionPhase.LOADING,
    val session: SessionData? = null,
    val authConfig: AuthConfig? = null,
    val authLoading: Boolean = false,
    val authError: String? = null,
    val challenge: String? = null,
    val tab: MainTab = MainTab.HOME,
    val home: HomePayload? = null,
    val homeLoading: Boolean = false,
    val homeError: String? = null,
    val photos: List<Photo> = emptyList(),
    val albums: List<Album> = emptyList(),
    val photosLoading: Boolean = false,
    val photosError: String? = null,
    val notes: List<Note> = emptyList(),
    val draft: Draft? = null,
    val notesLoading: Boolean = false,
    val notesError: String? = null,
    val todos: List<Todo> = emptyList(),
    val todosLoading: Boolean = false,
    val todosError: String? = null,
    val dates: List<DateItem> = emptyList(),
    val datesLoading: Boolean = false,
    val datesError: String? = null,
    val storage: StorageInfo? = null,
    val security: SecurityInfo? = null,
    val welcome: WelcomePagePayload? = null,
    val publicWelcome: PublicWelcomePage? = null,
    val publicWelcomeLoading: Boolean = false,
    val publicWelcomeError: String? = null,
    val busy: Boolean = false
)

class AppViewModel(application: Application) : AndroidViewModel(application) {
    private val app = application as CoupleSpaceApplication
    private val api = app.api
    private val themeStore = app.themeStore

    private val _state = MutableStateFlow(AppUiState())
    val state: StateFlow<AppUiState> = _state.asStateFlow()

    val themeSettings: StateFlow<ThemeSettings> = themeStore.settings

    private val _events = MutableSharedFlow<String>(extraBufferCapacity = 24)
    val events: SharedFlow<String> = _events.asSharedFlow()

    val lastUsername: String get() = api.sessionStore.lastUsername()

    init {
        bootstrap()
    }

    fun bootstrap() {
        viewModelScope.launch {
            val config = runCatching { api.authConfig() }.getOrNull()
            _state.update { it.copy(authConfig = config) }
            try {
                val me = api.me()
                applyMe(me.user, me.space, me.partner, me.storage, me.security)
                viewModelScope.launch { api.appOpen() }
            } catch (error: Throwable) {
                if (error is ApiException && error.status == 401) {
                    val token = api.sessionStore.rememberToken()
                    if (!token.isNullOrBlank()) {
                        val restored = runCatching { api.rememberLogin(token) }.getOrNull()
                        if (restored != null) {
                            applySession(restored)
                            viewModelScope.launch { api.appOpen() }
                            return@launch
                        }
                    }
                    _state.update { it.copy(phase = SessionPhase.LOGGED_OUT) }
                } else {
                    _state.update { it.copy(phase = SessionPhase.LOGGED_OUT) }
                    emitError(error)
                }
            }
        }
    }

    fun refreshAuthConfig() {
        viewModelScope.launch {
            runCatching { api.authConfig() }
                .onSuccess { config -> _state.update { it.copy(authConfig = config) } }
                .onFailure { emitError(it) }
        }
    }

    fun login(username: String, password: String, remember: Boolean) {
        if (_state.value.authLoading) return
        viewModelScope.launch {
            _state.update { it.copy(authLoading = true, authError = null) }
            try {
                when (val result = api.login(username.trim(), password, remember)) {
                    is LoginResult.NeedsTwoFactor -> {
                        _state.update { it.copy(authLoading = false, challenge = result.challenge) }
                    }
                    is LoginResult.Success -> {
                        _state.update { it.copy(authLoading = false) }
                        applySession(result.session)
                    }
                }
            } catch (error: Throwable) {
                _state.update {
                    it.copy(
                        authLoading = false,
                        authError = authMessage(error)
                    )
                }
            }
        }
    }

    fun loginTwoFactor(code: String, remember: Boolean) {
        val challenge = _state.value.challenge ?: return
        if (_state.value.authLoading) return
        viewModelScope.launch {
            _state.update { it.copy(authLoading = true, authError = null) }
            try {
                val session = api.loginTwoFactor(challenge, code, remember)
                _state.update { it.copy(authLoading = false, challenge = null) }
                applySession(session)
            } catch (error: Throwable) {
                _state.update {
                    it.copy(authLoading = false, authError = authMessage(error))
                }
            }
        }
    }

    fun cancelTwoFactor() {
        _state.update { it.copy(challenge = null, authError = null) }
    }

    fun register(
        username: String,
        password: String,
        nickname: String,
        inviteCode: String?,
        spaceName: String?,
        startDate: String?,
        siteCode: String?,
        remember: Boolean
    ) {
        if (_state.value.authLoading) return
        viewModelScope.launch {
            _state.update { it.copy(authLoading = true, authError = null) }
            try {
                val session = api.register(
                    username = username.trim(),
                    password = password,
                    nickname = nickname.trim(),
                    inviteCode = inviteCode?.trim()?.takeIf { it.isNotBlank() },
                    spaceName = spaceName?.trim()?.takeIf { it.isNotBlank() },
                    startDate = startDate?.takeIf { it.isNotBlank() },
                    siteCode = siteCode?.trim()?.takeIf { it.isNotBlank() },
                    remember = remember
                )
                _state.update { it.copy(authLoading = false) }
                applySession(session)
            } catch (error: Throwable) {
                _state.update {
                    it.copy(authLoading = false, authError = authMessage(error))
                }
            }
        }
    }

    fun logout() {
        if (_state.value.busy) return
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            runCatching { api.logout() }
            app.clearImageCache()
            resetToLoggedOut()
            _state.update { it.copy(busy = false) }
        }
    }

    fun selectTab(tab: MainTab) {
        if (_state.value.tab == tab) {
            refreshTab(tab)
            return
        }
        _state.update { it.copy(tab = tab) }
        refreshTab(tab)
    }

    fun refreshTab(tab: MainTab = _state.value.tab) {
        when (tab) {
            MainTab.HOME -> loadHome()
            MainTab.ALBUM -> loadPhotos()
            MainTab.DATES -> loadDates()
            MainTab.HEART -> loadHeart()
            MainTab.SETTINGS -> loadSettings()
        }
    }

    fun loadHome() {
        if (_state.value.phase != SessionPhase.LOGGED_IN) return
        viewModelScope.launch {
            _state.update { it.copy(homeLoading = true, homeError = null) }
            try {
                val home = api.home()
                _state.update {
                    it.copy(
                        homeLoading = false,
                        home = home,
                        homeError = null,
                        session = it.session?.copy(
                            space = home.space ?: it.session.space,
                            partner = home.partner
                        )
                    )
                }
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                _state.update {
                    it.copy(homeLoading = false, homeError = errorMessage(error))
                }
            }
        }
    }

    fun loadPhotos() {
        if (_state.value.phase != SessionPhase.LOGGED_IN) return
        viewModelScope.launch {
            _state.update { it.copy(photosLoading = true, photosError = null) }
            try {
                val payload = api.photos()
                _state.update {
                    it.copy(
                        photosLoading = false,
                        photos = payload.photos,
                        albums = payload.albums,
                        photosError = null
                    )
                }
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                _state.update {
                    it.copy(photosLoading = false, photosError = errorMessage(error))
                }
            }
        }
    }

    fun loadDates() {
        if (_state.value.phase != SessionPhase.LOGGED_IN) return
        viewModelScope.launch {
            _state.update { it.copy(datesLoading = true, datesError = null) }
            try {
                val payload = api.dates()
                _state.update {
                    it.copy(
                        datesLoading = false,
                        dates = payload.dates,
                        datesError = null
                    )
                }
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                _state.update {
                    it.copy(datesLoading = false, datesError = errorMessage(error))
                }
            }
        }
    }

    fun loadHeart() {
        if (_state.value.phase != SessionPhase.LOGGED_IN) return
        viewModelScope.launch {
            _state.update { it.copy(notesLoading = true, todosLoading = true, notesError = null) }
            try {
                val notes = api.notes()
                val draft = api.draft()
                _state.update {
                    it.copy(
                        notesLoading = false,
                        notes = notes,
                        draft = draft,
                        notesError = null
                    )
                }
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                _state.update {
                    it.copy(notesLoading = false, notesError = errorMessage(error))
                }
            }
            try {
                val todos = api.todos()
                _state.update {
                    it.copy(todosLoading = false, todos = todos)
                }
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                _state.update {
                    it.copy(todosLoading = false)
                }
            }
        }
    }

    fun loadSettings() {
        if (_state.value.phase != SessionPhase.LOGGED_IN) return
        viewModelScope.launch {
            try {
                val me = api.me()
                val welcome = runCatching { api.welcomePage() }.getOrNull()
                _state.update {
                    it.copy(
                        session = it.session?.copy(
                            user = me.user,
                            space = me.space,
                            partner = me.partner
                        ),
                        storage = me.storage,
                        security = me.security,
                        welcome = welcome
                    )
                }
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            }
        }
    }

    fun uploadPhoto(
        imageDataUrl: String,
        caption: String,
        takenOn: String,
        albumId: Long?,
        albumName: String?,
        onSuccess: () -> Unit
    ) {
        if (_state.value.busy) return
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                val result = api.uploadPhoto(imageDataUrl, caption, takenOn, albumId, albumName)
                result.storage?.let { storage -> _state.update { it.copy(storage = storage) } }
                _state.update { it.copy(home = null) }
                loadPhotos()
                onSuccess()
                emitMessage("已经收进相册了")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun deletePhoto(photo: Photo, onSuccess: () -> Unit) {
        if (photo.isVirtualDate) return
        val id = photo.id.toLongOrNull() ?: return
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                api.deletePhoto(id)
                _state.update { it.copy(home = null) }
                loadPhotos()
                onSuccess()
                emitMessage("照片已删除")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun addNote(content: String, mood: String, onSuccess: () -> Unit) {
        if (content.isBlank()) {
            emitMessage("写点什么再说给 TA 听")
            return
        }
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                val note = api.addNote(content, mood)
                _state.update {
                    it.copy(
                        notes = listOf(note) + it.notes,
                        draft = Draft("", mood, System.currentTimeMillis()),
                        home = null
                    )
                }
                runCatching { api.saveDraft("", mood) }
                onSuccess()
                emitMessage("说给 TA 听了")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun saveDraft(content: String, mood: String) {
        viewModelScope.launch {
            runCatching { api.saveDraft(content, mood) }
        }
    }

    fun deleteNote(note: Note) {
        viewModelScope.launch {
            try {
                api.deleteNote(note.id)
                _state.update {
                    it.copy(
                        notes = it.notes.filterNot { item -> item.id == note.id },
                        home = null
                    )
                }
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            }
        }
    }

    suspend fun fetchVoiceFile(audioUrl: String): File? = runCatching {
        val dir = File(app.cacheDir, "voice-cache").apply { mkdirs() }
        val name = audioUrl.substringAfterLast('/').ifBlank { "voice-${audioUrl.hashCode()}" }
        val file = File(dir, name)
        if (file.exists() && file.length() > 0) file else api.downloadMedia(audioUrl, file)
    }.getOrElse { null }

    fun addVoiceNote(audioDataUrl: String, durationMs: Int, onFinished: (Boolean) -> Unit) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            var ok = false
            try {
                val note = api.addVoiceNote(audioDataUrl, durationMs)
                _state.update {
                    it.copy(
                        notes = listOf(note) + it.notes,
                        home = null
                    )
                }
                ok = true
                emitMessage("语音已发送")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            } finally {
                _state.update { it.copy(busy = false) }
                onFinished(ok)
            }
        }
    }

    fun addTodo(content: String, onSuccess: () -> Unit) {
        if (content.isBlank()) {
            emitMessage("先写下想一起做的事")
            return
        }
        viewModelScope.launch {
            try {
                val todo = api.addTodo(content)
                _state.update {
                    it.copy(todos = listOf(todo) + it.todos, home = null)
                }
                onSuccess()
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            }
        }
    }

    fun toggleTodo(todo: Todo) {
        viewModelScope.launch {
            try {
                val updated = api.toggleTodo(todo.id, !todo.done)
                _state.update { state ->
                    state.copy(
                        todos = state.todos.map { if (it.id == updated.id) updated else it },
                        home = null
                    )
                }
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            }
        }
    }

    fun deleteTodo(todo: Todo) {
        viewModelScope.launch {
            try {
                api.deleteTodo(todo.id)
                _state.update {
                    it.copy(todos = it.todos.filterNot { item -> item.id == todo.id }, home = null)
                }
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            }
        }
    }

    suspend fun fetchLetters(): List<LetterItem> = api.letters()

    suspend fun submitLetter(
        style: String,
        toName: String,
        title: String,
        body: String,
        sign: String
    ): LetterItem {
        val created = api.createLetter(style, toName, title, body, sign)
        // 创建接口只回 id/code/url，列表里要显示标题等信息，这里补上
        return created.copy(style = style, title = title, toName = toName, sign = sign)
    }

    suspend fun removeLetter(id: Long) {
        api.deleteLetter(id)
    }

    fun addDate(
        title: String,
        date: String,
        emoji: String,
        repeat: Boolean,
        countMode: String,
        showOnHome: Boolean,
        includeStartDay: Boolean,
        image: String?,
        onSuccess: () -> Unit
    ) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                api.addDate(title, date, emoji, repeat, countMode, showOnHome, includeStartDay, image)
                _state.update { it.copy(home = null, photos = emptyList()) }
                loadDates()
                onSuccess()
                emitMessage("已经放进纪念日了")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun updateDate(
        id: Long,
        title: String,
        date: String,
        emoji: String,
        repeat: Boolean,
        countMode: String,
        showOnHome: Boolean,
        includeStartDay: Boolean,
        image: String?,
        onSuccess: () -> Unit
    ) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                api.updateDate(id, title, date, emoji, repeat, countMode, showOnHome, includeStartDay, image)
                _state.update { it.copy(home = null, photos = emptyList()) }
                loadDates()
                onSuccess()
                emitMessage("纪念日已更新")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun deleteDate(date: DateItem, onSuccess: () -> Unit) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                api.deleteDate(date.id)
                _state.update { it.copy(home = null, photos = emptyList()) }
                loadDates()
                onSuccess()
                emitMessage("纪念日已删除")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun updateProfile(
        nickname: String,
        avatar: String,
        avatarImage: String?,
        onSuccess: () -> Unit
    ) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                val result = api.updateProfile(nickname, avatar, avatarImage)
                _state.update {
                    it.copy(
                        session = it.session?.copy(user = result.user),
                        storage = result.storage ?: it.storage,
                        home = null
                    )
                }
                onSuccess()
                emitMessage("资料已保存")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun updateSpace(name: String, startDate: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                val space = api.updateSpace(name, startDate)
                _state.update {
                    it.copy(
                        session = it.session?.copy(space = space),
                        home = null
                    )
                }
                loadHome()
                onSuccess()
                emitMessage("空间设置已保存")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun changePassword(
        currentPassword: String,
        newPassword: String,
        keepRemember: Boolean,
        onSuccess: () -> Unit
    ) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                api.changePassword(currentPassword, newPassword, keepRemember)
                onSuccess()
                emitMessage("密码已修改，其它设备已下线")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun setupTwoFactor(
        password: String,
        onReady: (TwoFactorSetup) -> Unit,
        onError: (String) -> Unit
    ) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                onReady(api.setupTwoFactor(password))
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                onError(errorMessage(error))
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun enableTwoFactor(code: String, onSuccess: () -> Unit, onError: (String) -> Unit) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                api.enableTwoFactor(code)
                _state.update {
                    it.copy(
                        session = it.session?.copy(
                            user = it.session.user.copy(twoFactorEnabled = true)
                        )
                    )
                }
                onSuccess()
                emitMessage("两步验证已开启，下次登录会多一步确认")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                onError(errorMessage(error))
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun disableTwoFactor(
        password: String,
        code: String,
        onSuccess: () -> Unit,
        onError: (String) -> Unit
    ) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                api.disableTwoFactor(password, code)
                _state.update {
                    it.copy(
                        session = it.session?.copy(
                            user = it.session.user.copy(twoFactorEnabled = false)
                        )
                    )
                }
                onSuccess()
                emitMessage("两步验证已关闭")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                onError(errorMessage(error))
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun saveWelcomePage(
        to: String,
        from: String,
        title: String,
        message: String,
        onSuccess: () -> Unit
    ) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true) }
            try {
                val page = api.saveWelcomePage(to, from, title, message)
                _state.update { it.copy(welcome = page) }
                onSuccess()
                emitMessage("邀请页已保存")
            } catch (error: Throwable) {
                if (handleUnauthorized(error)) return@launch
                emitError(error)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun loadPublicWelcome(code: String) {
        viewModelScope.launch {
            _state.update {
                it.copy(publicWelcomeLoading = true, publicWelcomeError = null)
            }
            try {
                val page = api.publicWelcome(code.trim().uppercase())
                _state.update {
                    it.copy(publicWelcome = page, publicWelcomeLoading = false)
                }
            } catch (error: Throwable) {
                _state.update {
                    it.copy(
                        publicWelcomeLoading = false,
                        publicWelcomeError = errorMessage(error)
                    )
                }
            }
        }
    }

    fun dismissPublicWelcome() {
        _state.update {
            it.copy(publicWelcome = null, publicWelcomeError = null)
        }
    }

    fun dismissAuthError() {
        _state.update { it.copy(authError = null) }
    }

    fun selectScheme(scheme: ThemeScheme) = themeStore.selectScheme(scheme)

    fun selectBackground(preset: BackgroundPreset) = themeStore.selectBackground(preset)

    fun selectAccent(preset: AccentPreset) = themeStore.selectAccent(preset)

    fun updateCustomTheme(
        glassOpacity: Float,
        glassBlur: Float,
        cornerRadius: Float,
        contentOpacity: Float,
        motion: Boolean,
        darkBase: Boolean
    ) = themeStore.updateCustom(
        glassOpacity,
        glassBlur,
        cornerRadius,
        contentOpacity,
        motion,
        darkBase
    )

    fun resetTheme() = themeStore.resetAppearance()

    fun setPhotoDissolve(enabled: Boolean) = themeStore.setPhotoDissolve(enabled)

    fun setDateLayout(value: String) = themeStore.setDateLayout(value)

    fun setHomeLayout(value: String) = themeStore.setHomeLayout(value)

    fun notify(message: String) = emitMessage(message)

    private fun applySession(session: SessionData) {
        _state.update {
            it.copy(
                phase = SessionPhase.LOGGED_IN,
                session = session,
                storage = session.storage ?: it.storage,
                security = session.security ?: it.security,
                authError = null,
                challenge = null,
                tab = MainTab.HOME,
                home = null,
                photos = emptyList(),
                albums = emptyList(),
                notes = emptyList(),
                todos = emptyList(),
                dates = emptyList(),
                welcome = null
            )
        }
        viewModelScope.launch {
            runCatching {
                api.deviceHint(
                    model = Build.MODEL.orEmpty(),
                    platform = "Android",
                    platformVersion = Build.VERSION.RELEASE.orEmpty()
                )
            }
        }
        loadHome()
    }

    private fun applyMe(
        user: icu.emptycity.couple.data.ApiUser,
        space: icu.emptycity.couple.data.ApiSpace?,
        partner: icu.emptycity.couple.data.ApiUser?,
        storage: StorageInfo?,
        security: SecurityInfo?
    ) {
        val session = SessionData(
            user = user,
            space = space,
            partner = partner,
            rememberToken = api.sessionStore.rememberToken().orEmpty(),
            storage = storage,
            security = security
        )
        _state.update {
            it.copy(
                phase = SessionPhase.LOGGED_IN,
                session = session,
                storage = storage,
                security = security
            )
        }
        loadHome()
    }

    private fun resetToLoggedOut() {
        _state.update {
            AppUiState(
                phase = SessionPhase.LOGGED_OUT,
                authConfig = it.authConfig,
                authError = null,
                challenge = null
            )
        }
    }

    private fun refreshHomeQuietly() {
        viewModelScope.launch {
            runCatching { api.home() }.onSuccess { home ->
                _state.update { it.copy(home = home) }
            }
        }
    }

    private fun handleUnauthorized(error: Throwable): Boolean {
        if (error is ApiException && error.status == 401) {
            api.clearLocalSession()
            app.clearImageCache()
            resetToLoggedOut()
            emitMessage("登录已过期，请重新登录")
            return true
        }
        return false
    }

    private fun emitError(error: Throwable) {
        emitMessage(errorMessage(error))
    }

    private fun emitMessage(message: String) {
        viewModelScope.launch { _events.emit(message) }
    }

    private fun errorMessage(error: Throwable): String = when (error) {
        is ApiException -> {
            if (error.status == 429 && error.retryAfterSeconds != null) {
                "${error.message}（${error.retryAfterSeconds} 秒后）"
            } else {
                error.message
            }
        }
        else -> "网络好像走不通：${error.message ?: "未知错误"}"
    }

    private fun authMessage(error: Throwable): String = when (error) {
        is ApiException -> error.message
        else -> "网络好像走不通，稍后再试"
    }
}
