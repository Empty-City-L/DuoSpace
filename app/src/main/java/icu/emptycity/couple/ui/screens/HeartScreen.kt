package icu.emptycity.couple.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.os.SystemClock
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.data.Note
import icu.emptycity.couple.data.Todo
import icu.emptycity.couple.data.Urls
import icu.emptycity.couple.ui.AppUiState
import icu.emptycity.couple.ui.AppViewModel
import icu.emptycity.couple.ui.components.FormError
import icu.emptycity.couple.ui.components.VoicePlayer
import icu.emptycity.couple.ui.components.VoiceRecorder
import icu.emptycity.couple.ui.components.formatVoiceDuration
import icu.emptycity.couple.ui.theme.AppImage
import icu.emptycity.couple.ui.theme.AppTag
import icu.emptycity.couple.ui.theme.AppTextField
import icu.emptycity.couple.ui.theme.CheckDot
import icu.emptycity.couple.ui.theme.EmptyState
import icu.emptycity.couple.ui.theme.GlassCard
import icu.emptycity.couple.ui.theme.GlassDialog
import icu.emptycity.couple.ui.theme.GlassIconButton
import icu.emptycity.couple.ui.theme.LoadingView
import icu.emptycity.couple.ui.theme.LocalAppTheme
import icu.emptycity.couple.ui.theme.PrimaryButton
import icu.emptycity.couple.ui.theme.ProgressRing
import icu.emptycity.couple.ui.theme.SecondaryButton
import icu.emptycity.couple.ui.theme.SolidCard
import icu.emptycity.couple.ui.theme.SolidSurface
import icu.emptycity.couple.util.AppTime
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

private enum class HeartTab { NOTES, VOICE, TODOS }

private val moodEmojis = listOf("🥰", "😊", "🥹", "😴", "😤", "🤔", "🎉", "🌧️")

@Composable
fun HeartScreen(
    viewModel: AppViewModel,
    state: AppUiState
) {
    val spec = LocalAppTheme.current
    var tab by rememberSaveable { mutableStateOf(HeartTab.NOTES) }

    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 10.dp),
            verticalAlignment = Alignment.Bottom
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "今天想说的话",
                    color = spec.ink,
                    style = MaterialTheme.typography.headlineLarge
                )
                Text(
                    text = "好的坏的都可以，反正是说给 TA 听",
                    color = spec.muted,
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(top = 4.dp)
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                AppTag(
                    text = "留言",
                    selected = tab == HeartTab.NOTES,
                    onClick = { tab = HeartTab.NOTES }
                )
                AppTag(
                    text = "语音",
                    selected = tab == HeartTab.VOICE,
                    onClick = { tab = HeartTab.VOICE }
                )
                AppTag(
                    text = "清单",
                    selected = tab == HeartTab.TODOS,
                    onClick = { tab = HeartTab.TODOS }
                )
            }
        }

        when (tab) {
            HeartTab.NOTES -> NotesPane(viewModel = viewModel, state = state)
            HeartTab.VOICE -> VoicePane(viewModel = viewModel, state = state)
            HeartTab.TODOS -> TodosPane(viewModel = viewModel, state = state)
        }
    }
}

@Composable
private fun NotesPane(
    viewModel: AppViewModel,
    state: AppUiState
) {
    val spec = LocalAppTheme.current
    val textNotes = state.notes.filter { it.audioUrl.isBlank() }
    var text by rememberSaveable { mutableStateOf("") }
    var mood by rememberSaveable { mutableStateOf("🥰") }
    var draftInitialized by remember { mutableStateOf(false) }
    var dirty by remember { mutableStateOf(false) }
    var deleteTarget by remember { mutableStateOf<Note?>(null) }

    LaunchedEffect(state.draft, state.notesLoading) {
        if (!draftInitialized && !state.notesLoading) {
            text = state.draft?.content.orEmpty()
            mood = state.draft?.mood?.takeIf { it.isNotBlank() } ?: "🥰"
            draftInitialized = true
        }
    }

    LaunchedEffect(text, mood) {
        if (draftInitialized && dirty) {
            delay(1400)
            viewModel.saveDraft(text, mood)
            dirty = false
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SolidCard(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    moodEmojis.forEach { item ->
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(RoundedCornerShape(11.dp))
                                .background(
                                    if (mood == item) Color.White
                                    else if (spec.isDark) Color.White.copy(alpha = 0.08f)
                                    else Color.White.copy(alpha = 0.68f)
                                )
                                .clickable {
                                    mood = item
                                    dirty = true
                                },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(item, fontSize = 17.sp)
                        }
                    }
                }
                AppTextField(
                    value = text,
                    onValueChange = {
                        text = it.take(500)
                        dirty = true
                    },
                    placeholder = "此刻的心情，想对 TA 说点什么…",
                    singleLine = false,
                    minLines = 4,
                    modifier = Modifier.padding(top = 10.dp)
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${text.length} / 500 · 草稿会自动同步",
                        color = spec.muted2,
                        fontSize = 8.5.sp,
                        modifier = Modifier.weight(1f)
                    )
                    SecondaryButton(
                        text = "存草稿",
                        onClick = {
                            viewModel.saveDraft(text, mood)
                            dirty = false
                            viewModel.notify("草稿已保存")
                        }
                    )
                    Spacer(Modifier.width(7.dp))
                    PrimaryButton(
                        text = "说给 TA 听",
                        onClick = {
                            viewModel.addNote(text, mood) {
                                text = ""
                                dirty = false
                            }
                        },
                        enabled = text.isNotBlank() && !state.busy,
                        loading = state.busy
                    )
                }
            }
        }

        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 4.dp, start = 3.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "留言",
                    color = spec.ink,
                    style = MaterialTheme.typography.titleLarge
                )
                Text(
                    text = " ${textNotes.size}",
                    color = spec.muted,
                    fontSize = 10.sp,
                    modifier = Modifier.padding(start = 4.dp)
                )
            }
        }

        when {
            state.notesLoading && textNotes.isEmpty() -> item {
                GlassCard(modifier = Modifier.fillMaxWidth()) { LoadingView() }
            }
            state.notesError != null && textNotes.isEmpty() -> item {
                EmptyState(
                    title = "留言加载失败",
                    message = state.notesError,
                    actionText = "再试一次",
                    onAction = { viewModel.loadHeart() }
                )
            }
            textNotes.isEmpty() -> item {
                EmptyState(
                    title = "还没有留言",
                    message = "把今天的心情说给 TA 听",
                )
            }
            else -> items(textNotes, key = { it.id }) { note ->
                NoteItem(
                    note = note,
                    mine = note.userId == state.session?.user?.id,
                    canDelete = note.userId == state.session?.user?.id,
                    onDelete = { deleteTarget = note }
                )
            }
        }
    }

    deleteTarget?.let { note ->
        GlassDialog(
            onDismiss = { deleteTarget = null },
            title = "删除这条留言？",
            message = "删除后不可恢复。",
            confirmText = "删除",
            danger = true,
            onConfirm = {
                viewModel.deleteNote(note)
                deleteTarget = null
            }
        )
    }
}

@Composable
private fun VoicePane(
    viewModel: AppViewModel,
    state: AppUiState
) {
    val spec = LocalAppTheme.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val recorder = remember { VoiceRecorder(context) }
    var playingKey by remember { mutableStateOf<String?>(null) }
    val player = remember { VoicePlayer { playingKey = it } }
    var recording by remember { mutableStateOf(false) }
    var elapsed by remember { mutableStateOf(0) }
    var clip by remember { mutableStateOf<File?>(null) }
    var clipMs by remember { mutableStateOf(0) }
    var sending by remember { mutableStateOf(false) }
    var deleteTarget by remember { mutableStateOf<Note?>(null) }
    val voiceNotes = state.notes.filter { it.audioUrl.isNotBlank() }

    DisposableEffect(Unit) {
        onDispose {
            recorder.cancel()
            player.release()
        }
    }

    fun finishRecording() {
        val result = recorder.stop()
        recording = false
        if (result == null) {
            viewModel.notify("录音太短了，再说一次吧")
        } else {
            clip?.delete()
            clip = result.first
            clipMs = result.second
            elapsed = result.second
        }
    }

    fun startRecording() {
        player.stop()
        clip?.delete()
        clip = null
        clipMs = 0
        if (recorder.start() == null) {
            viewModel.notify("录音启动失败，检查一下麦克风权限")
        } else {
            recording = true
            elapsed = 0
        }
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) startRecording() else viewModel.notify("需要麦克风权限才能录语音")
    }

    fun toggleRecording() {
        if (recording) {
            finishRecording()
            return
        }
        if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
        ) {
            startRecording()
        } else {
            permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    fun sendClip() {
        val file = clip ?: return
        if (sending) return
        sending = true
        player.stop()
        scope.launch {
            val dataUrl = withContext(Dispatchers.IO) {
                "data:audio/mp4;base64," +
                    Base64.encodeToString(file.readBytes(), Base64.NO_WRAP)
            }
            viewModel.addVoiceNote(dataUrl, clipMs) { ok ->
                sending = false
                if (ok) {
                    file.delete()
                    clip = null
                    clipMs = 0
                    elapsed = 0
                } else {
                    viewModel.notify("没发出去，语音还在，可以再试一次")
                }
            }
        }
    }

    LaunchedEffect(recording) {
        if (!recording) return@LaunchedEffect
        val startedAt = SystemClock.elapsedRealtime()
        while (recording) {
            delay(100)
            elapsed = (SystemClock.elapsedRealtime() - startedAt).toInt().coerceAtMost(60_000)
            if (elapsed >= 60_000) {
                finishRecording()
                break
            }
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SolidCard(modifier = Modifier.fillMaxWidth()) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(46.dp)
                            .clip(CircleShape)
                            .background(Brush.linearGradient(spec.accent.gradient)),
                        contentAlignment = Alignment.Center
                    ) {
                        Text("🎙️", fontSize = 20.sp)
                    }
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .padding(start = 12.dp)
                    ) {
                        Text(
                            text = when {
                                recording -> "正在录音"
                                clip != null -> "语音已就绪"
                                else -> "说一段语音"
                            },
                            color = spec.ink,
                            style = MaterialTheme.typography.titleLarge
                        )
                        Text(
                            text = when {
                                recording -> "最长 60 秒 · 点下方按钮结束"
                                clip != null -> "已录好 ${formatVoiceDuration(clipMs)}，可以试听或重录"
                                else -> "点下面的按钮开始，最长 60 秒"
                            },
                            color = spec.muted,
                            fontSize = 9.sp,
                            modifier = Modifier.padding(top = 2.dp)
                        )
                    }
                }

                if (recording) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 12.dp)
                            .height(5.dp)
                            .clip(CircleShape)
                            .background(spec.accent.primary.copy(alpha = 0.12f))
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth((elapsed / 60_000f).coerceIn(0f, 1f))
                                .fillMaxHeight()
                                .clip(CircleShape)
                                .background(Brush.horizontalGradient(spec.accent.gradient))
                        )
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    when {
                        recording -> {
                            PrimaryButton(
                                text = "停止录音 · ${formatVoiceDuration(elapsed)}",
                                onClick = ::finishRecording,
                                modifier = Modifier.weight(1f)
                            )
                            Spacer(Modifier.width(7.dp))
                            SecondaryButton(
                                text = "取消",
                                onClick = {
                                    recorder.cancel()
                                    recording = false
                                    elapsed = 0
                                }
                            )
                        }
                        clip != null -> {
                            SecondaryButton(
                                text = if (playingKey == "clip") "暂停试听" else "试听 ${formatVoiceDuration(clipMs)}",
                                onClick = {
                                    clip?.let { player.toggle("clip", it.absolutePath) }
                                }
                            )
                            Spacer(Modifier.width(7.dp))
                            SecondaryButton(
                                text = "重录",
                                onClick = {
                                    player.stop()
                                    clip?.delete()
                                    clip = null
                                    clipMs = 0
                                    elapsed = 0
                                }
                            )
                            Spacer(Modifier.weight(1f))
                            PrimaryButton(
                                text = "发送",
                                onClick = ::sendClip,
                                enabled = !sending && !state.busy,
                                loading = sending
                            )
                        }
                        else -> {
                            PrimaryButton(
                                text = "开始录音",
                                onClick = ::toggleRecording,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    }
                }
            }
        }

        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 4.dp, start = 3.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "语音留言",
                    color = spec.ink,
                    style = MaterialTheme.typography.titleLarge
                )
                Text(
                    text = " ${voiceNotes.size}",
                    color = spec.muted,
                    fontSize = 10.sp,
                    modifier = Modifier.padding(start = 4.dp)
                )
            }
        }

        when {
            state.notesLoading && voiceNotes.isEmpty() -> item {
                GlassCard(modifier = Modifier.fillMaxWidth()) { LoadingView() }
            }
            state.notesError != null && voiceNotes.isEmpty() -> item {
                EmptyState(
                    title = "语音加载失败",
                    message = state.notesError,
                    actionText = "再试一次",
                    onAction = { viewModel.loadHeart() }
                )
            }
            voiceNotes.isEmpty() -> item {
                EmptyState(
                    title = "还没有语音",
                    message = "录一段声音，让 TA 听见你",
                )
            }
            else -> items(voiceNotes, key = { "voice-${it.id}" }) { note ->
                VoiceNoteItem(
                    note = note,
                    mine = note.userId == state.session?.user?.id,
                    playing = playingKey == "note-${note.id}",
                    canDelete = note.userId == state.session?.user?.id,
                    onPlay = {
                        val key = "note-${note.id}"
                        if (playingKey == key) {
                            player.stop()
                        } else {
                            scope.launch {
                                val file = viewModel.fetchVoiceFile(note.audioUrl)
                                if (file == null) {
                                    viewModel.notify("语音加载失败，检查一下网络")
                                } else {
                                    player.toggle(key, file.absolutePath)
                                }
                            }
                        }
                    },
                    onDelete = { deleteTarget = note }
                )
            }
        }
    }

    deleteTarget?.let { note ->
        GlassDialog(
            onDismiss = { deleteTarget = null },
            title = "删除这条语音？",
            message = "删除后不可恢复。",
            confirmText = "删除",
            danger = true,
            onConfirm = {
                viewModel.deleteNote(note)
                deleteTarget = null
            }
        )
    }
}

@Composable
private fun VoiceNoteItem(
    note: Note,
    mine: Boolean,
    playing: Boolean,
    canDelete: Boolean,
    onPlay: () -> Unit,
    onDelete: () -> Unit
) {
    val spec = LocalAppTheme.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp),
        horizontalArrangement = if (mine) Arrangement.End else Arrangement.Start,
        verticalAlignment = Alignment.Top
    ) {
        if (!mine) {
            NoteAvatar(note)
            Spacer(Modifier.width(8.dp))
        }
        Column(modifier = Modifier.fillMaxWidth(0.8f)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = if (mine) Arrangement.End else Arrangement.Start,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = note.nickname,
                    color = spec.inkSoft,
                    fontSize = 9.5.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = "  ${AppTime.relativeTime(note.createdAt)}",
                    color = spec.muted2,
                    fontSize = 8.5.sp
                )
                if (canDelete) {
                    Box(
                        modifier = Modifier
                            .padding(start = 4.dp)
                            .clickable(onClick = onDelete)
                    ) {
                        Text("⋯", color = spec.muted2, fontSize = 13.sp)
                    }
                }
            }
            SolidSurface(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 4.dp),
                shape = RoundedCornerShape(
                    topStart = if (mine) 17.dp else 5.dp,
                    topEnd = if (mine) 5.dp else 17.dp,
                    bottomStart = 17.dp,
                    bottomEnd = 17.dp
                ),
                onClick = onPlay
            ) {
                Row(
                    modifier = Modifier.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(Brush.linearGradient(spec.accent.gradient)),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(if (playing) "⏸" else "▶", color = Color.White, fontSize = 12.sp)
                    }
                    Column(modifier = Modifier.padding(start = 10.dp)) {
                        Text(
                            text = if (playing) "正在播放" else "语音留言",
                            color = spec.inkSoft,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Text(
                            text = formatVoiceDuration(note.audioMs),
                            color = spec.muted2,
                            fontSize = 9.sp,
                            modifier = Modifier.padding(top = 1.dp)
                        )
                    }
                }
            }
        }
        if (mine) {
            Spacer(Modifier.width(8.dp))
            NoteAvatar(note)
        }
    }
}

@Composable
private fun NoteItem(
    note: Note,
    mine: Boolean,
    canDelete: Boolean,
    onDelete: () -> Unit
) {
    val spec = LocalAppTheme.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp),
        horizontalArrangement = if (mine) Arrangement.End else Arrangement.Start,
        verticalAlignment = Alignment.Top
    ) {
        if (!mine) {
            NoteAvatar(note)
            Spacer(Modifier.width(8.dp))
        }
        Column(modifier = Modifier.fillMaxWidth(0.8f)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = if (mine) Arrangement.End else Arrangement.Start,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = note.nickname,
                    color = spec.inkSoft,
                    fontSize = 9.5.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = "  ${AppTime.relativeTime(note.createdAt)}",
                    color = spec.muted2,
                    fontSize = 8.5.sp
                )
                if (canDelete) {
                    Box(
                        modifier = Modifier
                            .padding(start = 4.dp)
                            .clickable(onClick = onDelete)
                    ) {
                        Text("⋯", color = spec.muted2, fontSize = 13.sp)
                    }
                }
            }
            SolidSurface(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 4.dp),
                shape = RoundedCornerShape(
                    topStart = if (mine) 17.dp else 5.dp,
                    topEnd = if (mine) 5.dp else 17.dp,
                    bottomStart = 17.dp,
                    bottomEnd = 17.dp
                ),
                onClick = null
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text(
                        text = "${note.mood.ifBlank { "💌" }} ${note.content}",
                        color = spec.inkSoft,
                        style = MaterialTheme.typography.bodyMedium
                    )
                }
            }
        }
        if (mine) {
            Spacer(Modifier.width(8.dp))
            NoteAvatar(note)
        }
    }
}

@Composable
private fun NoteAvatar(note: Note) {
    val spec = LocalAppTheme.current
    if (note.avatarUrl.isNotBlank()) {
        AppImage(
            model = Urls.media(note.avatarUrl),
            contentDescription = note.nickname,
            modifier = Modifier
                .size(28.dp)
                .clip(CircleShape)
        )
    } else {
        Box(
            modifier = Modifier
                .size(28.dp)
                .clip(CircleShape)
                .background(Brush.linearGradient(listOf(Color.White, spec.accent.soft))),
            contentAlignment = Alignment.Center
        ) {
            Text(note.avatar.ifBlank { "🙂" }, fontSize = 14.sp)
        }
    }
}

@Composable
private fun TodosPane(
    viewModel: AppViewModel,
    state: AppUiState
) {
    val spec = LocalAppTheme.current
    var text by rememberSaveable { mutableStateOf("") }
    var deleteTarget by remember { mutableStateOf<Todo?>(null) }
    val done = state.todos.count { it.done }
    val total = state.todos.size
    val percent = if (total > 0) done * 100 / total else 0

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            SolidCard(modifier = Modifier.fillMaxWidth()) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    ProgressRing(percent = percent, size = 58.dp, strokeWidth = 5.dp)
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .padding(start = 13.dp)
                    ) {
                        Text(
                            text = "恋爱清单",
                            color = spec.ink,
                            style = MaterialTheme.typography.titleLarge
                        )
                        Text(
                            text = "完成 $done / $total 件 · 慢慢来，我们有一辈子的时间",
                            color = spec.muted,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(top = 3.dp)
                        )
                    }
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    AppTextField(
                        value = text,
                        onValueChange = { text = it.take(120) },
                        placeholder = "想一起做点什么？",
                        modifier = Modifier.weight(1f)
                    )
                    Spacer(Modifier.width(8.dp))
                    PrimaryButton(
                        text = "加入",
                        onClick = {
                            viewModel.addTodo(text) { text = "" }
                        },
                        enabled = text.isNotBlank(),
                        loading = state.busy
                    )
                }
            }
        }

        if (state.todosLoading && state.todos.isEmpty()) {
            item { LoadingView() }
        } else if (state.todos.isEmpty()) {
            item {
                EmptyState(
                    title = "清单还是空的",
                    message = "写下第一件想一起做的事吧"
                )
            }
        } else {
            items(state.todos, key = { it.id }) { todo ->
                TodoItem(
                    todo = todo,
                    onToggle = { viewModel.toggleTodo(todo) },
                    onDelete = { deleteTarget = todo }
                )
            }
        }
    }

    deleteTarget?.let { todo ->
        GlassDialog(
            onDismiss = { deleteTarget = null },
            title = "删除这一条？",
            message = "删除后不可恢复。",
            confirmText = "删除",
            danger = true,
            onConfirm = {
                viewModel.deleteTodo(todo)
                deleteTarget = null
            }
        )
    }
}

@Composable
private fun TodoItem(
    todo: Todo,
    onToggle: () -> Unit,
    onDelete: () -> Unit
) {
    val spec = LocalAppTheme.current
    SolidSurface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(onClick = onToggle)
                .padding(horizontal = 13.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            CheckDot(checked = todo.done)
            Text(
                text = todo.content,
                color = if (todo.done) spec.muted2 else spec.inkSoft,
                style = MaterialTheme.typography.bodyMedium,
                textDecoration = if (todo.done) TextDecoration.LineThrough else TextDecoration.None,
                modifier = Modifier
                    .weight(1f)
                    .padding(start = 9.dp)
            )
            Box(
                modifier = Modifier
                    .clickable(onClick = onDelete)
                    .padding(4.dp)
            ) {
                androidx.compose.material3.Icon(
                    imageVector = Icons.Outlined.Delete,
                    contentDescription = "删除清单",
                    tint = spec.muted2,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
    }
}
