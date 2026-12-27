package icu.emptycity.couple.admin.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.admin.data.Member
import icu.emptycity.couple.admin.data.SiteInfo
import icu.emptycity.couple.admin.data.SpaceInfo
import icu.emptycity.couple.admin.ui.AdminViewModel
import icu.emptycity.couple.admin.ui.components.AdminDialog
import icu.emptycity.couple.admin.ui.components.AdminIconButton
import icu.emptycity.couple.admin.ui.components.AdminTextField
import icu.emptycity.couple.admin.ui.components.AvatarBadge
import icu.emptycity.couple.admin.ui.components.Chip
import icu.emptycity.couple.admin.ui.components.EmptyState
import icu.emptycity.couple.admin.ui.components.FieldLabel
import icu.emptycity.couple.admin.ui.components.GlassCard
import icu.emptycity.couple.admin.ui.components.LoadingRow
import icu.emptycity.couple.admin.ui.components.PrimaryButton
import icu.emptycity.couple.admin.ui.components.ScreenHeader
import icu.emptycity.couple.admin.ui.components.SecondaryButton
import icu.emptycity.couple.admin.ui.components.SectionTitle
import icu.emptycity.couple.admin.ui.components.StorageLine
import icu.emptycity.couple.admin.ui.components.Tag
import icu.emptycity.couple.admin.ui.components.UsageNote
import icu.emptycity.couple.admin.ui.theme.AdminTheme
import icu.emptycity.couple.admin.util.AdminFormat
import icu.emptycity.couple.admin.util.copyText

private val MODE_LABELS = mapOf(
    "code" to "需要创建码",
    "closed" to "关闭创建",
    "open" to "完全开放"
)

@Composable
fun SpaceScreen(vm: AdminViewModel) {
    val site = vm.site
    var mode by remember { mutableStateOf("code") }
    var twoFactor by remember { mutableStateOf(false) }
    var quotaTarget by remember { mutableStateOf<SpaceInfo?>(null) }
    var quotaValue by remember { mutableStateOf("") }
    var quotaError by remember { mutableStateOf<String?>(null) }
    var resetTarget by remember { mutableStateOf<Member?>(null) }
    var resetValue by remember { mutableStateOf("") }
    var resetError by remember { mutableStateOf<String?>(null) }
    var rotateTarget by remember { mutableStateOf<SpaceInfo?>(null) }
    var deleteTarget by remember { mutableStateOf<Member?>(null) }
    var restoreTarget by remember { mutableStateOf<Member?>(null) }
    val context = LocalContext.current

    LaunchedEffect(site) {
        if (site != null) {
            mode = site.mode
            twoFactor = site.twoFactorEnabled
        }
    }

    LazyColumn(
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 24.dp)
    ) {
        item {
            ScreenHeader(
                title = "空间",
                subtitle = "注册门槛 · 配额 · 邀请码",
                actions = {
                    AdminIconButton(Icons.Outlined.Refresh, "刷新", { vm.loadSpaces() })
                }
            )
        }

        item {
            if (site == null) {
                GlassCard(Modifier.fillMaxWidth()) {
                    if (vm.spacesBusy) LoadingRow("正在读取空间…") else EmptyState("还没读到空间信息")
                }
            } else {
                SiteCard(
                    site = site,
                    mode = mode,
                    twoFactor = twoFactor,
                    dirty = mode != site.mode || twoFactor != site.twoFactorEnabled,
                    onModeChange = { mode = it },
                    onTwoFactorChange = { twoFactor = it },
                    onSave = { vm.saveSite(mode, twoFactor) },
                    onCopyCode = { copyText(context, "站点创建码", site.siteCode) },
                    onRotateCode = { vm.rotateSiteCode() }
                )
            }
        }

        if (vm.spaces.isNotEmpty()) {
            item {
                val people = buildString {
                    append("${vm.activeUsers} 人")
                    if (vm.deletedUsers > 0) append(" · ${vm.deletedUsers} 待恢复")
                }
                SectionTitle("空间与成员", "${vm.spaces.size} 个空间 · $people")
            }
            items(vm.spaces, key = { it.id }) { space ->
                SpaceCard(
                    space = space,
                    onQuota = {
                        quotaTarget = space
                        quotaValue = space.storage.quotaMb.toString()
                        quotaError = null
                    },
                    onRotate = { rotateTarget = space },
                    onCopyInvite = { copyText(context, "邀请码", space.inviteCode) },
                    onReset = { member ->
                        resetTarget = member
                        resetValue = ""
                        resetError = null
                    },
                    onDelete = { member -> deleteTarget = member },
                    onRestore = { member -> restoreTarget = member }
                )
            }
        } else if (vm.spacesBusy) {
            item {
                GlassCard(Modifier.fillMaxWidth()) { LoadingRow("正在读取空间…") }
            }
        }

        item {
            Text(
                "删除用户后对方立即无法登录，3 天内可恢复；到期会永久删除账号及其内容。重置密码会关闭两步验证并让所有会话下线；换邀请码后旧码和旧专属链接立即失效。",
                color = AdminTheme.colors.muted2,
                fontSize = 9.5.sp,
                lineHeight = 16.sp,
                modifier = Modifier.padding(top = 16.dp)
            )
        }
    }

    val target = quotaTarget
    if (target != null) {
        AdminDialog(
            title = "调整「${target.name}」配额",
            confirmText = "保存",
            onDismiss = { quotaTarget = null },
            onConfirm = {
                val value = quotaValue.trim().toIntOrNull()
                if (value == null || value !in 1..10240) {
                    quotaError = "配额需要在 1–10240 MB 之间"
                } else {
                    vm.updateQuota(target, value)
                    quotaTarget = null
                }
            }
        ) {
            FieldLabel("存储配额（MB）")
            AdminTextField(
                value = quotaValue,
                onValueChange = {
                    quotaValue = it
                    quotaError = null
                },
                placeholder = "512",
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
            )
            if (quotaError != null) {
                Text(quotaError.orEmpty(), color = AdminTheme.colors.red, fontSize = 11.sp)
            }
            UsageNote("当前已用 ${AdminFormat.bytes(target.storage.usedBytes)} / ${AdminFormat.bytes(target.storage.quotaBytes)}。")
        }
    }

    val member = resetTarget
    if (member != null) {
        AdminDialog(
            title = "重置「${member.nickname}」的密码",
            confirmText = "重置",
            destructive = true,
            onDismiss = { resetTarget = null },
            onConfirm = {
                if (resetValue.length < 6) {
                    resetError = "新密码至少 6 位"
                } else {
                    vm.resetPassword(member, resetValue)
                    resetTarget = null
                }
            }
        ) {
            FieldLabel("新密码")
            AdminTextField(
                value = resetValue,
                onValueChange = {
                    resetValue = it
                    resetError = null
                },
                placeholder = "至少 6 位",
                visualTransformation = PasswordVisualTransformation()
            )
            if (resetError != null) {
                Text(resetError.orEmpty(), color = AdminTheme.colors.red, fontSize = 11.sp)
            }
            UsageNote("重置后会关闭该账号的两步验证，所有会话和自动登录 token 立即失效。")
        }
    }

    val rotate = rotateTarget
    if (rotate != null) {
        AdminDialog(
            title = "换一个新的邀请码？",
            confirmText = "换码",
            destructive = true,
            onDismiss = { rotateTarget = null },
            onConfirm = {
                vm.rotateInvite(rotate)
                rotateTarget = null
            }
        ) {
            Text(
                "「${rotate.name}」当前的邀请码会立即失效，已经发出去的专属页链接也会打不开。照片、留言、纪念日不受影响。",
                color = AdminTheme.colors.textSoft,
                fontSize = 12.sp,
                lineHeight = 19.sp
            )
        }
    }

    val deleteMember = deleteTarget
    if (deleteMember != null) {
        AdminDialog(
            title = "删除「${deleteMember.nickname}」？",
            confirmText = "删除",
            destructive = true,
            onDismiss = { deleteTarget = null },
            onConfirm = {
                vm.deleteUser(deleteMember)
                deleteTarget = null
            }
        ) {
            Text(
                "对方会立即退出登录，无法再登录；3 天内可以在后台恢复。到期后会永久删除账号及其相册、留言、清单和纪念日，原空间届时才能加入新成员。",
                color = AdminTheme.colors.textSoft,
                fontSize = 12.sp,
                lineHeight = 19.sp
            )
        }
    }

    val restoreMember = restoreTarget
    if (restoreMember != null) {
        AdminDialog(
            title = "恢复「${restoreMember.nickname}」的账号？",
            confirmText = "恢复",
            onDismiss = { restoreTarget = null },
            onConfirm = {
                vm.restoreUser(restoreMember)
                restoreTarget = null
            }
        ) {
            Text(
                "恢复后对方可以重新登录，原来的照片、留言、清单和纪念日都还在。",
                color = AdminTheme.colors.textSoft,
                fontSize = 12.sp,
                lineHeight = 19.sp
            )
        }
    }
}

@Composable
private fun SiteCard(
    site: SiteInfo,
    mode: String,
    twoFactor: Boolean,
    dirty: Boolean,
    onModeChange: (String) -> Unit,
    onTwoFactorChange: (Boolean) -> Unit,
    onSave: () -> Unit,
    onCopyCode: () -> Unit,
    onRotateCode: () -> Unit
) {
    GlassCard(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f)) {
                Text("注册与安全", color = AdminTheme.colors.text, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(4.dp))
                Text("新空间注册门槛与两步验证总开关", color = AdminTheme.colors.muted, fontSize = 10.sp)
            }
            ModeTag(mode)
        }
        Spacer(Modifier.height(14.dp))
        FieldLabel("新空间注册")
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            MODE_LABELS.forEach { (value, label) ->
                Chip(label, mode == value) { onModeChange(value) }
            }
        }
        Spacer(Modifier.height(14.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                FieldLabel("站点创建码")
                Spacer(Modifier.height(5.dp))
                Text(
                    site.siteCode,
                    color = AdminTheme.colors.text,
                    fontSize = 13.sp,
                    fontFamily = FontFamily.Monospace,
                    letterSpacing = 1.6.sp
                )
            }
            SecondaryButton("复制", onCopyCode, height = 30.dp)
            Spacer(Modifier.width(6.dp))
            SecondaryButton("换一个", onRotateCode, enabled = !site.envLocked, height = 30.dp)
        }
        if (site.envLocked) {
            Spacer(Modifier.height(6.dp))
            UsageNote("创建码由环境变量 SITE_CREATE_CODE 指定，后台不能轮换。")
        }
        Spacer(Modifier.height(14.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("两步验证总开关", color = AdminTheme.colors.textSoft, fontSize = 12.sp)
                Spacer(Modifier.height(3.dp))
                Text(
                    "关闭时所有账号只用密码登录；已绑定的密钥保留。",
                    color = AdminTheme.colors.muted,
                    fontSize = 9.5.sp,
                    lineHeight = 15.sp
                )
            }
            Switch(
                checked = twoFactor,
                onCheckedChange = onTwoFactorChange,
                colors = SwitchDefaults.colors(
                    checkedThumbColor = AdminTheme.colors.primaryText,
                    checkedTrackColor = AdminTheme.colors.accent,
                    checkedBorderColor = Color.Transparent,
                    uncheckedThumbColor = AdminTheme.colors.muted,
                    uncheckedTrackColor = AdminTheme.colors.mutedBg,
                    uncheckedBorderColor = AdminTheme.colors.line
                )
            )
        }
        Spacer(Modifier.height(14.dp))
        PrimaryButton("保存设置", onSave, enabled = dirty, height = 42.dp)
    }
}

@Composable
private fun ModeTag(mode: String) {
    val (color, background) = when (mode) {
        "closed" -> AdminTheme.colors.red to AdminTheme.colors.redBg
        "open" -> AdminTheme.colors.green to AdminTheme.colors.greenBg
        else -> AdminTheme.colors.amber to AdminTheme.colors.amberBg
    }
    Tag(MODE_LABELS[mode] ?: mode, color, background)
}

@Composable
private fun SpaceCard(
    space: SpaceInfo,
    onQuota: () -> Unit,
    onRotate: () -> Unit,
    onCopyInvite: () -> Unit,
    onReset: (Member) -> Unit,
    onDelete: (Member) -> Unit,
    onRestore: (Member) -> Unit
) {
    GlassCard(
        Modifier
            .fillMaxWidth()
            .padding(bottom = 10.dp)
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f)) {
                Text(
                    space.name,
                    color = AdminTheme.colors.text,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    "${space.startDate} 开始 · 空间 #${space.id}",
                    color = AdminTheme.colors.muted,
                    fontSize = 10.sp
                )
            }
            Tag("${space.members.size} 人", AdminTheme.colors.accent, AdminTheme.colors.accentBg)
        }
        Spacer(Modifier.height(12.dp))
        space.members.forEach { member ->
            MemberRow(member, onReset, onDelete, onRestore)
            Spacer(Modifier.height(10.dp))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            ContentChip("📷 ${space.stats.photos}")
            ContentChip("💌 ${space.stats.notes}")
            ContentChip("📅 ${space.stats.dates}")
            if (space.stats.todos > 0) ContentChip("🌷 ${space.stats.todos}")
        }
        Spacer(Modifier.height(14.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("存储", color = AdminTheme.colors.muted, fontSize = 11.sp, modifier = Modifier.weight(1f))
            SecondaryButton("调整配额", onQuota, height = 30.dp)
        }
        Spacer(Modifier.height(8.dp))
        StorageLine(space.storage)
        Spacer(Modifier.height(14.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                FieldLabel("邀请码")
                Spacer(Modifier.height(5.dp))
                Text(
                    space.inviteCode,
                    color = AdminTheme.colors.text,
                    fontSize = 12.sp,
                    fontFamily = FontFamily.Monospace,
                    letterSpacing = 1.5.sp
                )
            }
            SecondaryButton("复制", onCopyInvite, height = 30.dp)
            Spacer(Modifier.width(6.dp))
            SecondaryButton("换邀请码", onRotate, height = 30.dp)
        }
    }
}

@Composable
private fun MemberRow(
    member: Member,
    onReset: (Member) -> Unit,
    onDelete: (Member) -> Unit,
    onRestore: (Member) -> Unit
) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.alpha(if (member.deleted) 0.45f else 1f)) {
            AvatarBadge(member.nickname, 30.dp)
        }
        Spacer(Modifier.width(9.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    member.nickname,
                    color = if (member.deleted) AdminTheme.colors.muted else AdminTheme.colors.text,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                if (member.deleted) {
                    Spacer(Modifier.width(6.dp))
                    Tag(
                        "已删除 · ${member.recoverDays} 天",
                        AdminTheme.colors.red,
                        AdminTheme.colors.redBg
                    )
                }
                if (member.isAdmin) {
                    Spacer(Modifier.width(6.dp))
                    Tag("创建者", AdminTheme.colors.accent, AdminTheme.colors.accentBg)
                }
                if (!member.deleted && member.twoFactorEnabled) {
                    Spacer(Modifier.width(6.dp))
                    Tag("2FA", AdminTheme.colors.green, AdminTheme.colors.greenBg)
                }
            }
            Spacer(Modifier.height(2.dp))
            Text("@${member.username}", color = AdminTheme.colors.muted, fontSize = 9.5.sp)
        }
        Column(horizontalAlignment = Alignment.End) {
            if (member.deleted) {
                SecondaryButton("恢复", { onRestore(member) }, height = 30.dp)
            } else {
                SecondaryButton("重置密码", { onReset(member) }, height = 30.dp)
                Spacer(Modifier.height(3.dp))
                Text(
                    "删除账号",
                    color = AdminTheme.colors.red,
                    fontSize = 9.5.sp,
                    modifier = Modifier
                        .clickable(role = Role.Button) { onDelete(member) }
                        .padding(horizontal = 4.dp, vertical = 2.dp)
                )
            }
        }
    }
}

@Composable
private fun ContentChip(text: String) {
    Tag(text, AdminTheme.colors.muted, AdminTheme.colors.mutedBg)
}
