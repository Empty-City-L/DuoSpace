package icu.emptycity.couple.ui.screens

import android.content.ClipData
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.BuildConfig
import icu.emptycity.couple.data.AccentPreset
import icu.emptycity.couple.data.ApiUser
import icu.emptycity.couple.data.BackgroundPreset
import icu.emptycity.couple.data.ImageEncoder
import icu.emptycity.couple.data.ThemeScheme
import icu.emptycity.couple.data.ThemeSettings
import icu.emptycity.couple.data.TwoFactorSetup
import icu.emptycity.couple.data.Urls
import icu.emptycity.couple.data.WelcomePage
import icu.emptycity.couple.ui.AppUiState
import icu.emptycity.couple.ui.AppViewModel
import icu.emptycity.couple.ui.components.DateField
import icu.emptycity.couple.ui.components.FormError
import icu.emptycity.couple.ui.components.StorageBar
import icu.emptycity.couple.ui.components.UserAvatar
import icu.emptycity.couple.ui.theme.AppImage
import icu.emptycity.couple.ui.theme.AppSheet
import icu.emptycity.couple.ui.theme.AppSwitchRow
import icu.emptycity.couple.ui.theme.AppTag
import icu.emptycity.couple.ui.theme.AppTextField
import icu.emptycity.couple.ui.theme.GlassCard
import icu.emptycity.couple.ui.theme.GlassDialog
import icu.emptycity.couple.ui.theme.LocalAppTheme
import icu.emptycity.couple.ui.theme.PrimaryButton
import icu.emptycity.couple.ui.theme.SecondaryButton
import icu.emptycity.couple.ui.theme.SectionHeader
import icu.emptycity.couple.ui.theme.SolidCard
import icu.emptycity.couple.util.AppTime
import kotlinx.coroutines.launch
import java.util.Locale

private val emojiChoices = listOf("🐰", "🧸", "🐱", "🐶", "🦊", "🐼", "🐨", "🦄", "🌷", "🍓", "🌙", "⭐")

private enum class SettingsSection {
    HOME_LAYOUT,
    THEME,
    PALETTE,
    GLASS,
    SPACE,
    INVITE,
    ACCOUNT
}

@Composable
fun SettingsScreen(
    viewModel: AppViewModel,
    state: AppUiState
) {
    var showAppSettings by rememberSaveable { mutableStateOf(false) }

    BackHandler(enabled = showAppSettings) { showAppSettings = false }

    if (showAppSettings) {
        AppSettingsPage(
            viewModel = viewModel,
            state = state,
            onBack = { showAppSettings = false }
        )
    } else {
        MyProfilePage(
            viewModel = viewModel,
            state = state,
            onOpenSettings = { showAppSettings = true }
        )
    }
}

@Composable
private fun MyProfilePage(
    viewModel: AppViewModel,
    state: AppUiState,
    onOpenSettings: () -> Unit
) {
    var showLetters by rememberSaveable { mutableStateOf(false) }

    if (showLetters) {
        BackHandler { showLetters = false }
        LettersScreen(viewModel = viewModel, onBack = { showLetters = false })
        return
    }

    val spec = LocalAppTheme.current
    val session = state.session ?: return
    val user = session.user
    val space = session.space
    val clipboard = LocalClipboard.current

    LaunchedEffect(Unit) { viewModel.loadSettings() }

    var showEditor by remember { mutableStateOf(false) }
    var showLogout by remember { mutableStateOf(false) }
    val inviteCode = space?.inviteCode.orEmpty()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Column(modifier = Modifier.padding(horizontal = 2.dp)) {
                Text(
                    text = "我的",
                    color = spec.ink,
                    style = MaterialTheme.typography.headlineLarge
                )
                Text(
                    text = "资料、邀请与设置入口",
                    color = spec.muted,
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(top = 4.dp)
                )
            }
        }

        item {
            ProfileHeroCard(
                user = user,
                partner = session.partner,
                startDate = space?.startDate.orEmpty(),
                onEdit = { showEditor = true }
            )
        }

        item {
            GlassCard(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "邀请 TA",
                            color = spec.ink,
                            style = MaterialTheme.typography.titleLarge
                        )
                        Text(
                            text = "把这串邀请码发给 TA，让 TA 住进来",
                            color = spec.muted,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(top = 3.dp)
                        )
                    }
                    SecondaryButton(
                        text = "复制",
                        onClick = {
                            if (inviteCode.isNotBlank()) {
                                clipboard.nativeClipboard.setPrimaryClip(
                                    ClipData.newPlainText("邀请码", inviteCode)
                                )
                                viewModel.notify("邀请码已复制")
                            }
                        }
                    )
                }
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 12.dp)
                        .clip(RoundedCornerShape(18.dp))
                        .background(Color.White.copy(alpha = if (spec.isDark) 0.06f else 0.5f))
                        .border(
                            1.dp,
                            spec.accent.primary.copy(alpha = 0.3f),
                            RoundedCornerShape(18.dp)
                        )
                        .padding(vertical = 14.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = inviteCode.ifBlank { "······" },
                        color = spec.accent.deep,
                        fontFamily = FontFamily.Serif,
                        fontSize = 28.sp,
                        letterSpacing = 3.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
                if (session.partner == null) {
                    Text(
                        text = "还空着一个位置，等 TA 来。",
                        color = spec.muted,
                        fontSize = 9.sp,
                        modifier = Modifier.padding(top = 8.dp)
                    )
                }
            }
        }

        item {
            val storage = state.storage ?: session.storage
            if (storage != null) {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    StorageBar(
                        usedBytes = storage.usedBytes,
                        quotaBytes = storage.quotaBytes,
                        percent = storage.percent
                    )
                    Text(
                        text = "相册、纪念日照片和头像共用这个额度，额度由站长在后台调整。",
                        color = spec.muted2,
                        fontSize = 8.5.sp,
                        modifier = Modifier.padding(top = 8.dp)
                    )
                }
            }
        }

        item {
            SolidCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
                SettingsRow(
                    icon = "✉️",
                    title = "信封",
                    subtitle = "写一封信，生成链接发给 TA",
                    onClick = { showLetters = true }
                )
                SettingsDivider()
                SettingsRow(
                    icon = "⚙️",
                    title = "设置",
                    subtitle = "外观、空间、邀请页与账号安全",
                    onClick = onOpenSettings
                )
                SettingsRow(
                    icon = "🚪",
                    title = "退出登录",
                    subtitle = "不会删除空间里的任何东西",
                    onClick = { showLogout = true },
                    danger = true
                )
            }
        }

        item {
            VersionFooter()
        }
    }

    if (showEditor) {
        ProfileEditorSheet(
            viewModel = viewModel,
            user = user,
            onDismiss = { showEditor = false }
        )
    }

    if (showLogout) {
        GlassDialog(
            onDismiss = { showLogout = false },
            title = "退出登录？",
            message = "退出不会删除空间数据，下次还可以回来。",
            confirmText = "退出",
            danger = true,
            onConfirm = {
                showLogout = false
                viewModel.logout()
            }
        )
    }
}

@Composable
private fun ProfileHeroCard(
    user: ApiUser,
    partner: ApiUser?,
    startDate: String,
    onEdit: () -> Unit
) {
    val spec = LocalAppTheme.current
    val days = AppTime.daysTogether(startDate)
    val meName = user.nickname.ifBlank { user.username }
    val partnerName = partner?.nickname?.ifBlank { partner.username }
    val ringFill = Color.White.copy(alpha = if (spec.isDark) 0.10f else 0.62f)

    GlassCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(24.dp),
        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .size(56.dp)
                    .clip(CircleShape)
                    .background(ringFill)
                    .border(1.dp, Color.White.copy(alpha = 0.7f), CircleShape)
                    .padding(3.dp),
                contentAlignment = Alignment.Center
            ) {
                UserAvatar(
                    user = user,
                    size = 50.dp,
                    fallback = user.avatar.ifBlank { "💗" }
                )
            }
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(start = 11.dp)
            ) {
                Text(
                    text = meName,
                    color = spec.ink,
                    style = MaterialTheme.typography.headlineMedium.copy(
                        fontSize = 17.sp,
                        lineHeight = 19.sp
                    ),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "@${user.username}",
                    color = spec.muted2,
                    fontSize = 8.sp,
                    lineHeight = 10.sp,
                    letterSpacing = 0.4.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Row(
                    modifier = Modifier.padding(top = 1.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("和", color = spec.muted, fontSize = 9.sp)
                    Text(
                        text = partnerName ?: "TA",
                        color = spec.accent.deep,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(horizontal = 3.dp)
                    )
                    Text("在一起", color = spec.muted, fontSize = 9.sp)
                }
            }
            Box(
                modifier = Modifier
                    .width(50.dp)
                    .height(24.dp)
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = if (spec.isDark) 0.08f else 0.42f))
                    .border(1.dp, spec.accent.primary.copy(alpha = 0.45f), CircleShape)
                    .clickable(onClick = onEdit),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "编辑",
                    color = spec.accent.deep,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 4.dp)
                .height(1.dp)
                .background(
                    Brush.horizontalGradient(
                        listOf(
                            Color.Transparent,
                            spec.contentBorder,
                            Color.Transparent
                        )
                    )
                )
        )

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 3.dp),
            verticalAlignment = Alignment.Bottom
        ) {
            Text(
                text = "$meName and ${partnerName ?: "TA"} · SINCE ${AppTime.formatDot(startDate)}",
                color = spec.inkSoft,
                fontFamily = FontFamily.Serif,
                fontSize = 8.sp,
                letterSpacing = 0.7.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier
                    .weight(1f)
                    .padding(bottom = 4.dp)
            )
            Text(
                text = days.toString(),
                style = TextStyle(
                    fontFamily = FontFamily.Serif,
                    fontSize = 25.sp,
                    lineHeight = 27.sp,
                    fontWeight = FontWeight.SemiBold,
                    letterSpacing = (-0.4).sp,
                    brush = Brush.linearGradient(spec.accent.gradient)
                ),
                modifier = Modifier.padding(start = 8.dp)
            )
            Text(
                text = "天",
                color = spec.muted,
                fontSize = 8.5.sp,
                fontWeight = FontWeight.Medium,
                modifier = Modifier.padding(start = 2.dp, bottom = 4.dp)
            )
        }
    }
}

@Composable
private fun ProfileEditorSheet(
    viewModel: AppViewModel,
    user: ApiUser,
    onDismiss: () -> Unit
) {
    val spec = LocalAppTheme.current
    var nickname by remember(user.id) { mutableStateOf(user.nickname) }
    var avatarEmoji by remember(user.id) { mutableStateOf(user.avatar.ifBlank { "🐰" }) }
    var pickedAvatar by remember { mutableStateOf<Uri?>(null) }
    var clearAvatar by remember { mutableStateOf(false) }
    var avatarBusy by remember { mutableStateOf(false) }
    var profileError by remember { mutableStateOf<String?>(null) }
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val avatarPicker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) {
            pickedAvatar = uri
            clearAvatar = false
            profileError = null
        }
    }

    AppSheet(onDismiss = onDismiss) {
        Text(
            text = "编辑资料",
            color = spec.ink,
            style = MaterialTheme.typography.headlineMedium
        )
        Text(
            text = "头像和昵称保存后全站更新",
            color = spec.muted,
            style = MaterialTheme.typography.bodySmall,
            modifier = Modifier.padding(top = 4.dp)
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            when {
                pickedAvatar != null -> AppImage(
                    model = pickedAvatar,
                    contentDescription = "新头像",
                    modifier = Modifier
                        .size(72.dp)
                        .clip(CircleShape)
                )

                !clearAvatar && user.avatarUrl.isNotBlank() -> UserAvatar(
                    user = user,
                    size = 72.dp
                )

                else -> Box(
                    modifier = Modifier
                        .size(72.dp)
                        .clip(CircleShape)
                        .background(
                            Brush.linearGradient(
                                listOf(Color.White, spec.accent.soft.copy(alpha = 0.9f))
                            )
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Text(avatarEmoji, fontSize = 34.sp)
                }
            }
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(start = 14.dp)
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    PrimaryButton(
                        text = "上传照片",
                        onClick = {
                            avatarPicker.launch(
                                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                            )
                        }
                    )
                    SecondaryButton(
                        text = "用 emoji",
                        onClick = {
                            pickedAvatar = null
                            clearAvatar = true
                        }
                    )
                }
                Text(
                    text = "照片只保存在你们自己的空间里。",
                    color = spec.muted2,
                    fontSize = 8.5.sp,
                    modifier = Modifier.padding(top = 7.dp)
                )
            }
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(top = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            emojiChoices.forEach { emoji ->
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(
                            if (avatarEmoji == emoji) Color.White
                            else if (spec.isDark) Color.White.copy(alpha = 0.08f)
                            else Color.White.copy(alpha = 0.68f)
                        )
                        .border(
                            1.5.dp,
                            if (avatarEmoji == emoji) spec.accent.primary.copy(alpha = 0.65f)
                            else Color.Transparent,
                            RoundedCornerShape(12.dp)
                        )
                        .clickable {
                            avatarEmoji = emoji
                            pickedAvatar = null
                            clearAvatar = true
                        },
                    contentAlignment = Alignment.Center
                ) {
                    Text(emoji, fontSize = 19.sp)
                }
            }
        }
        AppTextField(
            value = nickname,
            onValueChange = { nickname = it.take(16) },
            label = "昵称",
            placeholder = "对方看到的名字",
            modifier = Modifier.padding(top = 12.dp)
        )
        FormError(profileError)
        PrimaryButton(
            text = "保存资料",
            onClick = {
                profileError = null
                avatarBusy = true
                scope.launch {
                    try {
                        val avatarImage = when {
                            pickedAvatar != null -> ImageEncoder.forAvatar(context, pickedAvatar!!).dataUrl
                            clearAvatar -> ""
                            else -> null
                        }
                        viewModel.updateProfile(
                            nickname = nickname,
                            avatar = avatarEmoji,
                            avatarImage = avatarImage
                        ) {
                            pickedAvatar = null
                            clearAvatar = false
                            onDismiss()
                        }
                    } catch (exception: Exception) {
                        profileError = exception.message ?: "头像处理失败"
                    } finally {
                        avatarBusy = false
                    }
                }
            },
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 14.dp),
            loading = avatarBusy,
            enabled = nickname.isNotBlank() && !avatarBusy
        )
    }
}

@Composable
private fun AppSettingsPage(
    viewModel: AppViewModel,
    state: AppUiState,
    onBack: () -> Unit
) {
    val spec = LocalAppTheme.current
    var sectionOrdinal by rememberSaveable { mutableStateOf(-1) }
    val section = SettingsSection.entries.getOrNull(sectionOrdinal)

    LaunchedEffect(Unit) { viewModel.loadSettings() }

    BackHandler(enabled = section != null) { sectionOrdinal = -1 }

    AnimatedContent(
        targetState = section,
        transitionSpec = {
            if (!spec.motion) {
                fadeIn(tween(110)) togetherWith fadeOut(tween(80))
            } else if (targetState != null) {
                (slideInHorizontally(tween(230)) { it / 8 } + fadeIn(tween(210))) togetherWith
                    (slideOutHorizontally(tween(180)) { -it / 14 } + fadeOut(tween(150)))
            } else {
                (slideInHorizontally(tween(230)) { -it / 8 } + fadeIn(tween(210))) togetherWith
                    (slideOutHorizontally(tween(180)) { it / 14 } + fadeOut(tween(150)))
            }
        },
        label = "settings-section"
    ) { target ->
        when (target) {
            null -> SettingsMenuPage(
                state = state,
                onBack = onBack,
                onOpen = { sectionOrdinal = it.ordinal }
            )

            SettingsSection.HOME_LAYOUT -> HomeLayoutPage(
                viewModel = viewModel,
                onBack = { sectionOrdinal = -1 }
            )

            SettingsSection.THEME -> ThemeSettingsPage(
                viewModel = viewModel,
                onBack = { sectionOrdinal = -1 }
            )

            SettingsSection.PALETTE -> PaletteSettingsPage(
                viewModel = viewModel,
                onBack = { sectionOrdinal = -1 }
            )

            SettingsSection.GLASS -> GlassSettingsPage(
                viewModel = viewModel,
                onBack = { sectionOrdinal = -1 }
            )

            SettingsSection.SPACE -> SpaceSettingsPage(
                viewModel = viewModel,
                state = state,
                onBack = { sectionOrdinal = -1 }
            )

            SettingsSection.INVITE -> InviteSettingsPage(
                viewModel = viewModel,
                state = state,
                onBack = { sectionOrdinal = -1 }
            )

            SettingsSection.ACCOUNT -> AccountSecurityPage(
                viewModel = viewModel,
                state = state,
                onBack = { sectionOrdinal = -1 }
            )
        }
    }
}

@Composable
private fun SettingsMenuPage(
    state: AppUiState,
    onBack: () -> Unit,
    onOpen: (SettingsSection) -> Unit
) {
    val spec = LocalAppTheme.current
    val session = state.session ?: return
    val settings = spec.settings
    val twoFactorAvailable = state.security?.twoFactorEnabled == true
    val schemeName = settings.scheme.label.substringAfter("·").trim()
    val homeLayoutName = if (settings.homeLayout == "classic") "经典 1.0" else "紧凑"
    val dateLayoutName = if (settings.dateLayout == "list") "单列" else "两列瀑布"

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SettingsHeader(
                title = "设置",
                subtitle = "每一项都能单独调，改完立即生效",
                onBack = onBack
            )
        }

        item {
            Column {
                GroupLabel("个性")
                SolidCard(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 6.dp),
                    contentPadding = PaddingValues(0.dp)
                ) {
                    SettingsRow(
                        icon = "🧩",
                        title = "界面与布局",
                        subtitle = "首页：$homeLayoutName · 纪念日：$dateLayoutName",
                        onClick = { onOpen(SettingsSection.HOME_LAYOUT) }
                    )
                    SettingsDivider()
                    SettingsRow(
                        icon = "🎨",
                        title = "主题方案",
                        subtitle = "当前：$schemeName",
                        onClick = { onOpen(SettingsSection.THEME) }
                    )
                    SettingsDivider()
                    SettingsRow(
                        icon = "🌈",
                        title = "背景与强调色",
                        subtitle = "当前：${settings.background.label} · ${settings.accent.label}",
                        onClick = { onOpen(SettingsSection.PALETTE) }
                    )
                    SettingsDivider()
                    SettingsRow(
                        icon = "🫧",
                        title = "玻璃与动效",
                        subtitle = "透明度、柔化、圆角、流动高光",
                        onClick = { onOpen(SettingsSection.GLASS) }
                    )
                }
            }
        }

        item {
            Column {
                GroupLabel("空间与邀请")
                SolidCard(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 6.dp),
                    contentPadding = PaddingValues(0.dp)
                ) {
                    SettingsRow(
                        icon = "🏡",
                        title = "空间设置",
                        subtitle = "名字、在一起的日子、共享容量",
                        onClick = { onOpen(SettingsSection.SPACE) }
                    )
                    SettingsDivider()
                    SettingsRow(
                        icon = "💌",
                        title = "专属邀请页",
                        subtitle = "邀请码、给 TA 的信与链接",
                        onClick = { onOpen(SettingsSection.INVITE) }
                    )
                }
            }
        }

        item {
            Column {
                GroupLabel("账号")
                SolidCard(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 6.dp),
                    contentPadding = PaddingValues(0.dp)
                ) {
                    SettingsRow(
                        icon = "🔐",
                        title = "账号安全",
                        subtitle = "登录密码、两步验证",
                        trailing = when {
                            !twoFactorAvailable -> "2FA 未开放"
                            session.user.twoFactorEnabled -> "2FA 已开启"
                            else -> "2FA 未开启"
                        },
                        onClick = { onOpen(SettingsSection.ACCOUNT) }
                    )
                }
            }
        }

        item {
            VersionFooter()
        }
    }
}

@Composable
private fun HomeLayoutPage(
    viewModel: AppViewModel,
    onBack: () -> Unit
) {
    val spec = LocalAppTheme.current
    val settings = spec.settings

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SettingsHeader(
                title = "界面与布局",
                subtitle = "首页和纪念日卡片怎么排",
                onBack = onBack
            )
        }

        item {
            SolidCard(modifier = Modifier.fillMaxWidth()) {
                SectionHeader(
                    title = "首页风格",
                    subtitle = "只影响首页，其它页面不变"
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(9.dp)
                ) {
                    HomeLayoutOption(
                        title = "经典 1.0",
                        tagline = "顶栏 + 天数卡 + 2×2 统计",
                        classic = true,
                        selected = settings.homeLayout == "classic",
                        onClick = { viewModel.setHomeLayout("classic") },
                        modifier = Modifier.weight(1f)
                    )
                    HomeLayoutOption(
                        title = "紧凑现行",
                        tagline = "合并大卡 + 四列统计",
                        classic = false,
                        selected = settings.homeLayout == "compact",
                        onClick = { viewModel.setHomeLayout("compact") },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        item {
            SolidCard(modifier = Modifier.fillMaxWidth()) {
                SectionHeader(
                    title = "纪念日列表",
                    subtitle = "选两列瀑布，短卡下方不再留半列空白"
                )
                Row(
                    modifier = Modifier.padding(top = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(7.dp)
                ) {
                    AppTag(
                        text = "两列瀑布",
                        selected = settings.dateLayout != "list",
                        onClick = { viewModel.setDateLayout("grid") }
                    )
                    AppTag(
                        text = "单列",
                        selected = settings.dateLayout == "list",
                        onClick = { viewModel.setDateLayout("list") }
                    )
                }
            }
        }

        item {
            SolidCard(modifier = Modifier.fillMaxWidth()) {
                SectionHeader(
                    title = "纪念日照片",
                    subtitle = "只影响纪念日卡片，相册和首页不变"
                )
                AppSwitchRow(
                    title = "柔化溶解",
                    subtitle = if (settings.photoDissolve)
                        "开：照片下沿化进卡片，标题压在柔化区"
                    else
                        "关：照片按原样直角截断，标题排在下方",
                    checked = settings.photoDissolve,
                    onCheckedChange = viewModel::setPhotoDissolve,
                    modifier = Modifier.padding(top = 6.dp)
                )
            }
        }
    }
}

@Composable
private fun HomeLayoutOption(
    title: String,
    tagline: String,
    classic: Boolean,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val spec = LocalAppTheme.current
    val soft = if (spec.isDark) Color.White.copy(alpha = 0.14f) else Color.White.copy(alpha = 0.72f)
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(20.dp))
            .background(spec.contentSurface)
            .border(
                if (selected) 2.dp else 1.dp,
                if (selected) spec.accent.primary else spec.contentBorder,
                RoundedCornerShape(20.dp)
            )
            .clickable(onClick = onClick)
            .padding(9.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .height(96.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(spec.contentSurfaceAlt)
                .padding(7.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            if (classic) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(16.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(soft)
                )
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(40.dp)
                        .clip(RoundedCornerShape(9.dp))
                        .background(
                            Brush.linearGradient(
                                listOf(
                                    spec.accent.soft,
                                    spec.accent.primary.copy(alpha = 0.45f)
                                )
                            )
                        )
                )
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    repeat(2) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(13.dp)
                                .clip(RoundedCornerShape(5.dp))
                                .background(soft)
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    repeat(2) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(13.dp)
                                .clip(RoundedCornerShape(5.dp))
                                .background(soft)
                        )
                    }
                }
            } else {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(58.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(
                            Brush.linearGradient(
                                listOf(
                                    spec.accent.soft,
                                    spec.accent.primary.copy(alpha = 0.45f)
                                )
                            )
                        )
                )
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    repeat(4) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(26.dp)
                                .clip(RoundedCornerShape(5.dp))
                                .background(soft)
                        )
                    }
                }
            }
        }
        Text(
            text = title,
            color = spec.ink,
            style = MaterialTheme.typography.labelLarge,
            modifier = Modifier.padding(top = 8.dp)
        )
        Text(
            text = tagline,
            color = spec.muted,
            fontSize = 7.5.sp,
            lineHeight = 11.sp,
            modifier = Modifier.padding(top = 2.dp)
        )
    }
}

@Composable
private fun ThemeSettingsPage(
    viewModel: AppViewModel,
    onBack: () -> Unit
) {
    val spec = LocalAppTheme.current
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SettingsHeader(
                title = "主题方案",
                subtitle = "选一套底子，切换后立即生效",
                onBack = onBack
            )
        }
        item {
            SchemePickerCard(
                settings = spec.settings,
                onScheme = viewModel::selectScheme
            )
        }
    }
}

@Composable
private fun PaletteSettingsPage(
    viewModel: AppViewModel,
    onBack: () -> Unit
) {
    val spec = LocalAppTheme.current
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SettingsHeader(
                title = "背景与强调色",
                subtitle = "背景 5 款、强调色 5 款，随便试",
                onBack = onBack
            )
        }
        item {
            PaletteCard(
                settings = spec.settings,
                onBackground = viewModel::selectBackground,
                onAccent = viewModel::selectAccent
            )
        }
    }
}

@Composable
private fun GlassSettingsPage(
    viewModel: AppViewModel,
    onBack: () -> Unit
) {
    val spec = LocalAppTheme.current
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SettingsHeader(
                title = "玻璃与动效",
                subtitle = "动一下滑杆就会切到「自定义」",
                onBack = onBack
            )
        }
        item {
            CustomTuningCard(
                settings = spec.settings,
                onCustom = viewModel::updateCustomTheme,
                onReset = viewModel::resetTheme
            )
        }
    }
}

@Composable
private fun SpaceSettingsPage(
    viewModel: AppViewModel,
    state: AppUiState,
    onBack: () -> Unit
) {
    val spec = LocalAppTheme.current
    val session = state.session ?: return
    val space = session.space

    var spaceName by rememberSaveable(space?.id) { mutableStateOf(space?.name.orEmpty()) }
    var startDate by rememberSaveable(space?.id) { mutableStateOf(space?.startDate ?: AppTime.todayString()) }

    val storage = state.storage ?: session.storage

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SettingsHeader(
                title = "空间设置",
                subtitle = "这些会同步给 TA 和服务端",
                onBack = onBack
            )
        }

        item {
            SolidCard(modifier = Modifier.fillMaxWidth()) {
                SectionHeader(title = "基本信息", subtitle = "空间名字和开始的日子")
                AppTextField(
                    value = spaceName,
                    onValueChange = { spaceName = it.take(30) },
                    label = "空间名字",
                    modifier = Modifier.padding(top = 12.dp)
                )
                DateField(
                    value = startDate,
                    onChange = { startDate = it },
                    label = "在一起的日子",
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 10.dp)
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "已经一起走过 ${AppTime.daysTogether(startDate)} 天",
                        color = spec.muted,
                        fontSize = 9.sp,
                        modifier = Modifier.weight(1f)
                    )
                    PrimaryButton(
                        text = "保存",
                        onClick = {
                            viewModel.updateSpace(spaceName, startDate) {}
                        },
                        enabled = spaceName.isNotBlank() && !state.busy,
                        loading = state.busy
                    )
                }
            }
        }

        item {
            SolidCard(modifier = Modifier.fillMaxWidth()) {
                SectionHeader(title = "共享容量", subtitle = "相册、纪念日照片和头像共用")
                if (storage != null) {
                    StorageBar(
                        usedBytes = storage.usedBytes,
                        quotaBytes = storage.quotaBytes,
                        percent = storage.percent,
                        modifier = Modifier.padding(top = 12.dp)
                    )
                } else {
                    Text(
                        text = "容量信息还没加载出来，稍后再看看。",
                        color = spec.muted2,
                        fontSize = 9.sp,
                        modifier = Modifier.padding(top = 12.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun InviteSettingsPage(
    viewModel: AppViewModel,
    state: AppUiState,
    onBack: () -> Unit
) {
    val spec = LocalAppTheme.current
    val session = state.session ?: return
    val clipboard = LocalClipboard.current
    var showWelcomeEditor by remember { mutableStateOf(false) }

    val inviteCode = session.space?.inviteCode.orEmpty()
    val welcomeUrl = state.welcome?.url?.takeIf { it.isNotBlank() }
        ?: if (inviteCode.isNotBlank()) "${Urls.base}/for/$inviteCode" else ""

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SettingsHeader(
                title = "专属邀请页",
                subtitle = "把这一页发给 TA，TA 就能住进来",
                onBack = onBack
            )
        }

        item {
            SolidCard(modifier = Modifier.fillMaxWidth()) {
                SectionHeader(title = "邀请码", subtitle = "TA 在注册或加入时需要输入")
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 12.dp)
                        .clip(RoundedCornerShape(18.dp))
                        .background(Color.White.copy(alpha = if (spec.isDark) 0.06f else 0.5f))
                        .border(
                            1.dp,
                            spec.accent.primary.copy(alpha = 0.3f),
                            RoundedCornerShape(18.dp)
                        )
                        .padding(vertical = 14.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = inviteCode.ifBlank { "······" },
                        color = spec.accent.deep,
                        fontFamily = FontFamily.Serif,
                        fontSize = 28.sp,
                        letterSpacing = 3.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
                SecondaryButton(
                    text = "复制邀请码",
                    onClick = {
                        if (inviteCode.isNotBlank()) {
                            clipboard.nativeClipboard.setPrimaryClip(
                                ClipData.newPlainText("邀请码", inviteCode)
                            )
                            viewModel.notify("邀请码已复制")
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 12.dp)
                )
                if (session.partner == null) {
                    Text(
                        text = "还空着一个位置，等 TA 来。",
                        color = spec.muted,
                        fontSize = 9.sp,
                        modifier = Modifier.padding(top = 8.dp)
                    )
                }
            }
        }

        item {
            SolidCard(modifier = Modifier.fillMaxWidth()) {
                SectionHeader(title = "给 TA 的信", subtitle = "邀请页会展示这些内容")
                Text(
                    text = state.welcome?.page?.title?.ifBlank { "写给亲爱的" } ?: "写给亲爱的",
                    color = spec.inkSoft,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(top = 12.dp)
                )
                Text(
                    text = welcomeUrl,
                    color = spec.muted,
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(top = 3.dp),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SecondaryButton(
                        text = "复制链接",
                        onClick = {
                            if (welcomeUrl.isNotBlank()) {
                                clipboard.nativeClipboard.setPrimaryClip(
                                    ClipData.newPlainText("邀请页链接", welcomeUrl)
                                )
                                viewModel.notify("邀请页链接已复制")
                            }
                        },
                        modifier = Modifier.weight(1f)
                    )
                    PrimaryButton(
                        text = "编辑内容",
                        onClick = { showWelcomeEditor = true },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }

    if (showWelcomeEditor) {
        WelcomeEditorSheet(
            viewModel = viewModel,
            page = state.welcome?.page,
            onDismiss = { showWelcomeEditor = false }
        )
    }
}

@Composable
private fun AccountSecurityPage(
    viewModel: AppViewModel,
    state: AppUiState,
    onBack: () -> Unit
) {
    val spec = LocalAppTheme.current
    val session = state.session ?: return
    val user = session.user
    var showPassword by remember { mutableStateOf(false) }
    var showTwoFactorSetup by remember { mutableStateOf(false) }
    var showTwoFactorDisable by remember { mutableStateOf(false) }

    val twoFactorAvailable = state.security?.twoFactorEnabled == true

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SettingsHeader(
                title = "账号安全",
                subtitle = "和网页端用的是同一个账号体系",
                onBack = onBack
            )
        }

        item {
            SolidCard(modifier = Modifier.fillMaxWidth()) {
                SectionHeader(title = "当前登录", subtitle = user.nickname.ifBlank { user.username })
                Text(
                    text = "登录名：${user.username}",
                    color = spec.muted,
                    fontSize = 9.sp,
                    modifier = Modifier.padding(top = 10.dp)
                )
            }
        }

        item {
            SolidCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
                SettingsRow(
                    icon = "🔑",
                    title = "修改密码",
                    subtitle = "改密会让其它设备下线",
                    onClick = { showPassword = true }
                )
                SettingsDivider()
                SettingsRow(
                    icon = "🛡️",
                    title = "两步验证",
                    subtitle = when {
                        !twoFactorAvailable -> "未开放 · 由后台总开关控制"
                        user.twoFactorEnabled -> "已开启 · 登录时需要动态验证码"
                        else -> "未开启 · 用验证器 App 增加一道锁"
                    },
                    trailing = when {
                        !twoFactorAvailable -> "未开放"
                        user.twoFactorEnabled -> "关闭"
                        else -> "开启"
                    },
                    onClick = {
                        when {
                            !twoFactorAvailable -> viewModel.notify("两步验证当前未开放")
                            user.twoFactorEnabled -> showTwoFactorDisable = true
                            else -> showTwoFactorSetup = true
                        }
                    }
                )
            }
        }
    }

    if (showPassword) {
        ChangePasswordDialog(
            viewModel = viewModel,
            onDismiss = { showPassword = false }
        )
    }

    if (showTwoFactorSetup) {
        TwoFactorSetupDialog(
            viewModel = viewModel,
            onDismiss = { showTwoFactorSetup = false }
        )
    }

    if (showTwoFactorDisable) {
        TwoFactorDisableDialog(
            viewModel = viewModel,
            onDismiss = { showTwoFactorDisable = false }
        )
    }
}

@Composable
private fun SettingsHeader(
    title: String,
    subtitle: String,
    onBack: () -> Unit
) {
    val spec = LocalAppTheme.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 2.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(34.dp)
                .clip(CircleShape)
                .background(spec.contentSurface)
                .border(1.dp, spec.contentBorder, CircleShape)
                .clickable(onClick = onBack),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                contentDescription = "返回",
                tint = spec.ink,
                modifier = Modifier.size(17.dp)
            )
        }
        Column(modifier = Modifier.padding(start = 11.dp)) {
            Text(
                text = title,
                color = spec.ink,
                style = MaterialTheme.typography.headlineMedium
            )
            Text(
                text = subtitle,
                color = spec.muted,
                style = MaterialTheme.typography.bodySmall,
                modifier = Modifier.padding(top = 3.dp)
            )
        }
    }
}

@Composable
private fun GroupLabel(text: String) {
    val spec = LocalAppTheme.current
    Text(
        text = text,
        color = spec.muted2,
        fontSize = 8.5.sp,
        letterSpacing = 1.4.sp,
        modifier = Modifier.padding(start = 6.dp)
    )
}

@Composable
private fun VersionFooter() {
    val spec = LocalAppTheme.current
    Text(
        text = "小宇宙 · ${BuildConfig.VERSION_NAME} · 原生 Android",
        color = spec.muted2,
        fontSize = 8.5.sp,
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 4.dp),
        textAlign = androidx.compose.ui.text.style.TextAlign.Center
    )
}

@Composable
private fun SchemePickerCard(
    settings: ThemeSettings,
    onScheme: (ThemeScheme) -> Unit
) {
    SolidCard(modifier = Modifier.fillMaxWidth()) {
        SectionHeader(
            title = "四套方案",
            subtitle = "点一下立即生效"
        )
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                SchemeCard(
                    scheme = ThemeScheme.AURORA,
                    selected = settings.scheme == ThemeScheme.AURORA,
                    onClick = { onScheme(ThemeScheme.AURORA) },
                    modifier = Modifier.weight(1f)
                )
                SchemeCard(
                    scheme = ThemeScheme.FROST,
                    selected = settings.scheme == ThemeScheme.FROST,
                    onClick = { onScheme(ThemeScheme.FROST) },
                    modifier = Modifier.weight(1f)
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                SchemeCard(
                    scheme = ThemeScheme.MIDNIGHT,
                    selected = settings.scheme == ThemeScheme.MIDNIGHT,
                    onClick = { onScheme(ThemeScheme.MIDNIGHT) },
                    modifier = Modifier.weight(1f)
                )
                SchemeCard(
                    scheme = ThemeScheme.CUSTOM,
                    selected = settings.scheme == ThemeScheme.CUSTOM,
                    onClick = { onScheme(ThemeScheme.CUSTOM) },
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
private fun PaletteCard(
    settings: ThemeSettings,
    onBackground: (BackgroundPreset) -> Unit,
    onAccent: (AccentPreset) -> Unit
) {
    val spec = LocalAppTheme.current
    SolidCard(modifier = Modifier.fillMaxWidth()) {
        SectionHeader(
            title = "预设",
            subtitle = "背景和强调色各 5 款"
        )
        Text(
            text = "背景风格",
            color = spec.muted,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(top = 14.dp, start = 3.dp)
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(top = 7.dp),
            horizontalArrangement = Arrangement.spacedBy(7.dp)
        ) {
            BackgroundPreset.entries.forEach { preset ->
                AppTag(
                    text = preset.label,
                    selected = settings.background == preset,
                    onClick = { onBackground(preset) }
                )
            }
        }

        Text(
            text = "强调色",
            color = spec.muted,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(top = 14.dp, start = 3.dp)
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(top = 7.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            AccentPreset.entries.forEach { preset ->
                Column(
                    modifier = Modifier
                        .clip(RoundedCornerShape(14.dp))
                        .clickable { onAccent(preset) }
                        .padding(4.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(CircleShape)
                            .background(accentSwatch(preset))
                            .border(
                                if (settings.accent == preset) 2.dp else 0.dp,
                                if (settings.accent == preset) spec.ink else Color.Transparent,
                                CircleShape
                            )
                    )
                    Text(
                        text = preset.label,
                        color = if (settings.accent == preset) spec.ink else spec.muted,
                        fontSize = 8.sp,
                        modifier = Modifier.padding(top = 4.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun CustomTuningCard(
    settings: ThemeSettings,
    onCustom: (Float, Float, Float, Float, Boolean, Boolean) -> Unit,
    onReset: () -> Unit
) {
    SolidCard(modifier = Modifier.fillMaxWidth()) {
        SectionHeader(
            title = "手感微调",
            subtitle = "拖动滑杆即切到「自定义」"
        )
        Column(modifier = Modifier.padding(top = 6.dp)) {
            ThemeSlider(
                label = "玻璃透明度",
                valueText = String.format(Locale.CHINA, "%.2f", settings.glassOpacity),
                value = settings.glassOpacity,
                range = 0.12f..0.82f,
                onChange = {
                    onCustom(
                        it,
                        settings.glassBlur,
                        settings.cornerRadius,
                        settings.contentOpacity,
                        settings.motion,
                        settings.darkBase
                    )
                }
            )
            ThemeSlider(
                label = "背景柔化",
                valueText = "${settings.glassBlur.toInt()} dp",
                value = settings.glassBlur,
                range = 0f..60f,
                onChange = {
                    onCustom(
                        settings.glassOpacity,
                        it,
                        settings.cornerRadius,
                        settings.contentOpacity,
                        settings.motion,
                        settings.darkBase
                    )
                }
            )
            ThemeSlider(
                label = "圆角",
                valueText = "${settings.cornerRadius.toInt()} dp",
                value = settings.cornerRadius,
                range = 18f..40f,
                onChange = {
                    onCustom(
                        settings.glassOpacity,
                        settings.glassBlur,
                        it,
                        settings.contentOpacity,
                        settings.motion,
                        settings.darkBase
                    )
                }
            )
            ThemeSlider(
                label = "内容层不透明度",
                valueText = String.format(Locale.CHINA, "%.2f", settings.contentOpacity),
                value = settings.contentOpacity,
                range = 0.82f..0.99f,
                onChange = {
                    onCustom(
                        settings.glassOpacity,
                        settings.glassBlur,
                        settings.cornerRadius,
                        it,
                        settings.motion,
                        settings.darkBase
                    )
                }
            )
            AppSwitchRow(
                title = "流动高光",
                subtitle = "关闭后更省电、更安静",
                checked = settings.motion,
                onCheckedChange = {
                    onCustom(
                        settings.glassOpacity,
                        settings.glassBlur,
                        settings.cornerRadius,
                        settings.contentOpacity,
                        it,
                        settings.darkBase
                    )
                },
                modifier = Modifier.padding(top = 8.dp)
            )
            AppSwitchRow(
                title = "深色底",
                subtitle = "自定义也可以切换成夜阑风格",
                checked = settings.darkBase,
                onCheckedChange = {
                    onCustom(
                        settings.glassOpacity,
                        settings.glassBlur,
                        settings.cornerRadius,
                        settings.contentOpacity,
                        settings.motion,
                        it
                    )
                },
                modifier = Modifier.padding(top = 8.dp)
            )
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 8.dp),
            horizontalArrangement = Arrangement.End
        ) {
            SecondaryButton(text = "恢复默认", onClick = onReset)
        }
    }
}

@Composable
private fun ThemeSlider(
    label: String,
    valueText: String,
    value: Float,
    range: ClosedFloatingPointRange<Float>,
    onChange: (Float) -> Unit
) {
    val spec = LocalAppTheme.current
    Column(modifier = Modifier.padding(top = 10.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(label, color = spec.muted, fontSize = 9.5.sp)
            Text(valueText, color = spec.inkSoft, fontSize = 9.5.sp)
        }
        Slider(
            value = value.coerceIn(range.start, range.endInclusive),
            onValueChange = onChange,
            valueRange = range,
            colors = SliderDefaults.colors(
                thumbColor = spec.accent.primary,
                activeTrackColor = spec.accent.primary,
                inactiveTrackColor = spec.muted2.copy(alpha = 0.2f)
            )
        )
    }
}

@Composable
private fun SchemeCard(
    scheme: ThemeScheme,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val spec = LocalAppTheme.current
    val preview = when (scheme) {
        ThemeScheme.AURORA -> Brush.linearGradient(
            listOf(Color(0xFFFFD9E8), Color(0xFFE4D2FF), Color(0xFFD7E9FF))
        )
        ThemeScheme.FROST -> Brush.linearGradient(
            listOf(Color.White, Color(0xFFFFEFF6), Color(0xFFF2ECFF))
        )
        ThemeScheme.MIDNIGHT -> Brush.linearGradient(
            listOf(Color(0xFF1B111C), Color(0xFF2A1624), Color(0xFF171328))
        )
        ThemeScheme.CUSTOM -> Brush.linearGradient(
            listOf(spec.accent.soft, spec.accent.primary.copy(alpha = 0.5f))
        )
    }
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(20.dp))
            .background(spec.contentSurface)
            .border(
                if (selected) 2.dp else 1.dp,
                if (selected) spec.accent.primary else spec.contentBorder,
                RoundedCornerShape(20.dp)
            )
            .clickable(onClick = onClick)
            .padding(10.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .clip(RoundedCornerShape(13.dp))
                .background(preview)
        )
        Text(
            text = scheme.label,
            color = spec.ink,
            style = MaterialTheme.typography.labelLarge,
            modifier = Modifier.padding(top = 8.dp)
        )
        Text(
            text = scheme.tagline,
            color = spec.muted,
            fontSize = 7.5.sp,
            lineHeight = 11.sp,
            modifier = Modifier.padding(top = 2.dp)
        )
    }
}

@Composable
private fun SettingsDivider() {
    val spec = LocalAppTheme.current
    Box(
        modifier = Modifier
            .padding(start = 59.dp)
            .fillMaxWidth()
            .height(1.dp)
            .background(spec.contentBorder)
    )
}

@Composable
private fun SettingsRow(
    icon: String,
    title: String,
    subtitle: String,
    onClick: () -> Unit,
    trailing: String? = null,
    danger: Boolean = false
) {
    val spec = LocalAppTheme.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(32.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(spec.accent.primary.copy(alpha = 0.08f)),
            contentAlignment = Alignment.Center
        ) {
            Text(icon, fontSize = 15.sp)
        }
        Column(
            modifier = Modifier
                .weight(1f)
                .padding(start = 11.dp)
        ) {
            Text(
                text = title,
                color = if (danger) spec.danger else spec.ink,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Medium
            )
            Text(
                text = subtitle,
                color = spec.muted2,
                fontSize = 8.5.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(top = 2.dp)
            )
        }
        if (trailing != null) {
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(spec.muted2.copy(alpha = 0.12f))
                    .padding(horizontal = 7.dp, vertical = 3.dp)
            ) {
                Text(trailing, color = spec.muted, fontSize = 7.5.sp)
            }
        } else {
            Icon(
                imageVector = Icons.AutoMirrored.Outlined.ArrowForward,
                contentDescription = null,
                tint = spec.muted2,
                modifier = Modifier.size(15.dp)
            )
        }
    }
}

@Composable
private fun ChangePasswordDialog(
    viewModel: AppViewModel,
    onDismiss: () -> Unit
) {
    var current by remember { mutableStateOf("") }
    var next by remember { mutableStateOf("") }
    var keep by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    GlassDialog(
        onDismiss = onDismiss,
        title = "修改密码",
        message = "修改后其它设备会下线，当前设备保持登录。",
        confirmText = "保存",
        onConfirm = {
            if (current.isBlank() || next.length < 8) {
                error = "当前密码不能为空，新密码至少 8 位"
            } else {
                viewModel.changePassword(current, next, keep) { onDismiss() }
            }
        }
    ) {
        AppTextField(
            value = current,
            onValueChange = { current = it },
            label = "当前密码",
            password = true,
            modifier = Modifier.fillMaxWidth()
        )
        AppTextField(
            value = next,
            onValueChange = { next = it },
            label = "新密码",
            password = true,
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 10.dp)
        )
        AppSwitchRow(
            title = "保持当前设备登录",
            checked = keep,
            onCheckedChange = { keep = it },
            modifier = Modifier.padding(top = 10.dp)
        )
        FormError(error)
    }
}

@Composable
private fun TwoFactorSetupDialog(
    viewModel: AppViewModel,
    onDismiss: () -> Unit
) {
    val spec = LocalAppTheme.current
    val clipboard = LocalClipboard.current
    var step by remember { mutableStateOf(1) }
    var password by remember { mutableStateOf("") }
    var setup by remember { mutableStateOf<TwoFactorSetup?>(null) }
    var code by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var working by remember { mutableStateOf(false) }

    GlassDialog(
        onDismiss = { if (!working) onDismiss() },
        title = if (step == 1) "开启两步验证" else "绑定验证器",
        message = if (step == 1) {
            "开启后，登录时除了密码，还需要输入验证器 App 里每 30 秒刷新的 6 位动态码。先确认一下当前密码。"
        } else {
            "在验证器 App 里手动输入下面这串密钥，再输入它显示的 6 位动态码。"
        },
        confirmText = when {
            working -> "请稍候…"
            step == 1 -> "下一步"
            else -> "开启两步验证"
        },
        onConfirm = {
            if (working) return@GlassDialog
            error = null
            if (step == 1) {
                if (password.isBlank()) {
                    error = "请输入当前密码"
                } else {
                    working = true
                    viewModel.setupTwoFactor(
                        password = password,
                        onReady = {
                            setup = it
                            step = 2
                            working = false
                        },
                        onError = {
                            error = it
                            working = false
                        }
                    )
                }
            } else {
                if (code.length != 6) {
                    error = "请输入 6 位动态验证码"
                } else {
                    working = true
                    viewModel.enableTwoFactor(
                        code = code,
                        onSuccess = {
                            working = false
                            onDismiss()
                        },
                        onError = {
                            error = it
                            working = false
                        }
                    )
                }
            }
        }
    ) {
        if (step == 1) {
            AppTextField(
                value = password,
                onValueChange = { password = it },
                label = "当前密码",
                password = true,
                modifier = Modifier.fillMaxWidth()
            )
        } else {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(15.dp))
                    .background(spec.contentSurfaceAlt)
                    .border(1.dp, spec.contentBorder, RoundedCornerShape(15.dp))
                    .padding(horizontal = 13.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = setup?.secretPretty.orEmpty(),
                    color = spec.ink,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 13.sp,
                    letterSpacing = 1.sp,
                    modifier = Modifier.weight(1f)
                )
                SecondaryButton(
                    text = "复制",
                    onClick = {
                        val secret = setup?.secret.orEmpty()
                        if (secret.isNotBlank()) {
                            clipboard.nativeClipboard.setPrimaryClip(
                                ClipData.newPlainText("验证密钥", secret)
                            )
                            viewModel.notify("验证密钥已复制")
                        }
                    }
                )
            }
            AppTextField(
                value = code,
                onValueChange = { code = it.filter(Char::isDigit).take(6) },
                label = "动态验证码",
                placeholder = "000000",
                keyboardType = KeyboardType.Number,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 10.dp)
            )
        }
        FormError(error)
    }
}

@Composable
private fun TwoFactorDisableDialog(
    viewModel: AppViewModel,
    onDismiss: () -> Unit
) {
    var password by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var working by remember { mutableStateOf(false) }

    GlassDialog(
        onDismiss = { if (!working) onDismiss() },
        title = "关闭两步验证",
        message = "关闭后，登录只需要密码。确认是本人操作再继续。",
        confirmText = if (working) "关闭中…" else "关闭两步验证",
        danger = true,
        onConfirm = {
            if (working) return@GlassDialog
            error = null
            when {
                password.isBlank() -> error = "请输入当前密码"
                code.length != 6 -> error = "请输入 6 位动态验证码"
                else -> {
                    working = true
                    viewModel.disableTwoFactor(
                        password = password,
                        code = code,
                        onSuccess = {
                            working = false
                            onDismiss()
                        },
                        onError = {
                            error = it
                            working = false
                        }
                    )
                }
            }
        }
    ) {
        AppTextField(
            value = password,
            onValueChange = { password = it },
            label = "当前密码",
            password = true,
            modifier = Modifier.fillMaxWidth()
        )
        AppTextField(
            value = code,
            onValueChange = { code = it.filter(Char::isDigit).take(6) },
            label = "验证器动态码",
            placeholder = "000000",
            keyboardType = KeyboardType.Number,
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 10.dp)
        )
        FormError(error)
    }
}

@Composable
private fun WelcomeEditorSheet(
    viewModel: AppViewModel,
    page: WelcomePage?,
    onDismiss: () -> Unit
) {
    var to by rememberSaveable(page?.to) { mutableStateOf(page?.to.orEmpty()) }
    var from by rememberSaveable(page?.from) { mutableStateOf(page?.from.orEmpty()) }
    var title by rememberSaveable(page?.title) { mutableStateOf(page?.title.orEmpty()) }
    var message by rememberSaveable(page?.message) { mutableStateOf(page?.message.orEmpty()) }
    val spec = LocalAppTheme.current

    AppSheet(onDismiss = onDismiss) {
        Text(
            text = "编辑专属邀请页",
            color = spec.ink,
            style = MaterialTheme.typography.headlineMedium
        )
        Text(
            text = "给 TA 一封带着邀请码的信",
            color = spec.muted,
            style = MaterialTheme.typography.bodySmall,
            modifier = Modifier.padding(top = 4.dp)
        )
        AppTextField(
            value = to,
            onValueChange = { to = it.take(24) },
            label = "称呼",
            placeholder = "亲爱的",
            modifier = Modifier.padding(top = 16.dp)
        )
        AppTextField(
            value = from,
            onValueChange = { from = it.take(24) },
            label = "落款",
            placeholder = "你的名字",
            modifier = Modifier.padding(top = 10.dp)
        )
        AppTextField(
            value = title,
            onValueChange = { title = it.take(40) },
            label = "标题",
            placeholder = "写给我们的小宇宙",
            modifier = Modifier.padding(top = 10.dp)
        )
        AppTextField(
            value = message,
            onValueChange = { message = it.take(600) },
            label = "信的内容",
            placeholder = "想对 TA 说的话…",
            singleLine = false,
            minLines = 5,
            modifier = Modifier.padding(top = 10.dp)
        )
        PrimaryButton(
            text = "保存邀请页",
            onClick = {
                viewModel.saveWelcomePage(to, from, title, message, onDismiss)
            },
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 16.dp),
            loading = false
        )
    }
}

private fun accentSwatch(preset: AccentPreset): Color = when (preset) {
    AccentPreset.ROSE -> Color(0xFFFF5F8F)
    AccentPreset.LAVENDER -> Color(0xFF9B7BFF)
    AccentPreset.PEACH -> Color(0xFFFF8F86)
    AccentPreset.SKY -> Color(0xFF64B5FF)
    AccentPreset.MINT -> Color(0xFF38C9A5)
}
