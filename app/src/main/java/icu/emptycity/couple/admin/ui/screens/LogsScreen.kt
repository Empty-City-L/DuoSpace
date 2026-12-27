package icu.emptycity.couple.admin.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.admin.data.LogRow
import icu.emptycity.couple.admin.ui.AdminViewModel
import icu.emptycity.couple.admin.ui.components.AdminDialog
import icu.emptycity.couple.admin.ui.components.AdminIconButton
import icu.emptycity.couple.admin.ui.components.Chip
import icu.emptycity.couple.admin.ui.components.EmptyState
import icu.emptycity.couple.admin.ui.components.GlassCard
import icu.emptycity.couple.admin.ui.components.LoadingRow
import icu.emptycity.couple.admin.ui.components.ScreenHeader
import icu.emptycity.couple.admin.ui.components.SearchField
import icu.emptycity.couple.admin.ui.components.Tag
import icu.emptycity.couple.admin.ui.theme.AdminTheme
import icu.emptycity.couple.admin.util.AdminFormat
import kotlinx.coroutines.delay

private val LOG_TABS = listOf("access" to "访问", "uploads" to "上传", "auth" to "登录")

private val AUTH_ACTIONS = mapOf(
    "login" to "登录",
    "register" to "注册",
    "logout" to "退出",
    "remember" to "自动登录",
    "login_2fa" to "两步验证登录",
    "password_change" to "修改密码",
    "2fa_enable" to "开启两步验证",
    "2fa_disable" to "关闭两步验证",
    "admin_login" to "后台登录",
    "admin_setup" to "设置后台密码",
    "reset_password" to "重置密码",
    "rotate_invite" to "更换邀请码",
    "device_rename" to "命名设备",
    "letter_create" to "写信",
    "welcome_save" to "保存专属页",
    "welcome_update" to "保存专属页",
    "site_update" to "站点设置",
    "quota_update" to "调整配额",
    "admin_delete_user" to "删除用户",
    "admin_restore_user" to "恢复用户",
    "purge_deleted_user" to "清理用户",
    "app_open" to "打开 App"
)

private val UPLOAD_KINDS = mapOf("photo" to "相册", "avatar" to "头像", "date" to "纪念日")

@Composable
fun LogsScreen(vm: AdminViewModel) {
    var query by remember { mutableStateOf(vm.logQuery) }
    var showClear by remember { mutableStateOf(false) }

    LaunchedEffect(vm.logType) {
        query = vm.logQuery
    }
    LaunchedEffect(query) {
        delay(350)
        vm.searchLogs(query)
    }

    Column(
        Modifier
            .fillMaxSize()
            .padding(horizontal = 18.dp)
    ) {
        ScreenHeader(
            title = "日志",
            subtitle = "访问 · 上传 · 登录",
            actions = {
                AdminIconButton(Icons.Outlined.Refresh, "刷新", { vm.loadLogs() })
                AdminIconButton(Icons.Outlined.Delete, "清空当前日志", { showClear = true })
            }
        )

        Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            LOG_TABS.forEach { (type, label) ->
                Chip(label, selected = vm.logType == type) { vm.selectLogType(type) }
            }
        }
        Spacer(Modifier.height(12.dp))
        SearchField(
            value = query,
            onValueChange = { query = it },
            placeholder = when (vm.logType) {
                "uploads" -> "搜索文件路径 / 类型"
                "auth" -> "搜索用户名 / IP / 动作"
                else -> "搜索 IP / 路径 / UA"
            }
        )
        Spacer(Modifier.height(10.dp))

        Box(Modifier.weight(1f)) {
            LazyColumn(
                contentPadding = PaddingValues(bottom = 12.dp),
                verticalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                when {
                    vm.logsBusy && vm.logRows.isEmpty() -> item { LoadingRow("正在读取日志…") }
                    vm.logRows.isEmpty() -> item {
                        EmptyState(
                            title = when (vm.logType) {
                                "uploads" -> "还没有上传记录"
                                "auth" -> "还没有登录记录"
                                else -> "还没有访问记录"
                            },
                            subtitle = if (vm.logQuery.isBlank()) null else "换个关键词试试",
                            emoji = "🗒"
                        )
                    }
                    else -> items(vm.logRows) { row ->
                        when (vm.logType) {
                            "uploads" -> UploadLogCard(row)
                            "auth" -> AuthLogCard(row)
                            else -> AccessLogCard(row)
                        }
                    }
                }
            }
        }

        if (vm.logTotal > 0) {
            val pages = ((vm.logTotal + vm.logSize - 1) / vm.logSize).coerceAtLeast(1)
            Box(
                Modifier
                    .fillMaxWidth()
                    .background(
                        Brush.verticalGradient(
                            listOf(Color.Transparent, AdminTheme.colors.bg.copy(alpha = 0.96f))
                        )
                    )
                    .padding(top = 12.dp, bottom = 10.dp)
            ) {
                Row(
                    Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    PagerButton("上一页", enabled = vm.logPage > 1) { vm.goLogPage(vm.logPage - 1) }
                    Text(
                        "第 ${vm.logPage} / $pages 页 · 共 ${vm.logTotal} 条",
                        color = AdminTheme.colors.muted,
                        fontSize = 10.sp,
                        modifier = Modifier.weight(1f),
                        textAlign = TextAlign.Center
                    )
                    PagerButton("下一页", enabled = vm.logPage < pages) { vm.goLogPage(vm.logPage + 1) }
                }
            }
        }
    }

    if (showClear) {
        AdminDialog(
            title = "清空当前日志？",
            confirmText = "清空",
            destructive = true,
            onDismiss = { showClear = false },
            onConfirm = {
                vm.clearLogs(vm.logType)
                showClear = false
            }
        ) {
            Text(
                "会删除当前类型（${
                    LOG_TABS.firstOrNull { it.first == vm.logType }?.second.orEmpty()
                }）的全部记录，此操作不可恢复。",
                color = AdminTheme.colors.textSoft,
                fontSize = 12.sp,
                lineHeight = 19.sp
            )
        }
    }
}

@Composable
private fun PagerButton(text: String, enabled: Boolean, onClick: () -> Unit) {
    val shape = AdminTheme.shape.control
    Box(
        Modifier
            .clip(shape)
            .background(AdminTheme.colors.secondaryBg)
            .border(1.dp, AdminTheme.colors.secondaryBorder, shape)
            .then(if (enabled) Modifier.clickable(enabled = true, onClick = onClick) else Modifier)
            .padding(horizontal = 12.dp, vertical = 7.dp)
    ) {
        Text(
            text,
            color = if (enabled) AdminTheme.colors.secondaryText else AdminTheme.colors.disabledText,
            fontSize = 11.sp
        )
    }
}

@Composable
private fun AccessLogCard(row: LogRow) {
    GlassCard(Modifier.fillMaxWidth(), padding = PaddingValues(13.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                AdminFormat.shortDateTime(row.at),
                color = AdminTheme.colors.muted,
                fontSize = 10.sp,
                fontFamily = FontFamily.Monospace
            )
            MethodBadge(row.method)
            Text(
                row.path,
                color = AdminTheme.colors.textSoft,
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            StatusBadge(row.status)
        }
        Spacer(Modifier.height(7.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                "${row.ip} · ${uaLabel(row.ua)}",
                color = AdminTheme.colors.muted2,
                fontSize = 9.5.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            Text(
                "${row.ms} ms",
                color = AdminTheme.colors.muted2,
                fontSize = 9.5.sp,
                fontFamily = FontFamily.Monospace
            )
        }
    }
}

@Composable
private fun UploadLogCard(row: LogRow) {
    GlassCard(Modifier.fillMaxWidth(), padding = PaddingValues(13.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                AdminFormat.shortDateTime(row.at),
                color = AdminTheme.colors.muted,
                fontSize = 10.sp,
                fontFamily = FontFamily.Monospace
            )
            Tag(
                UPLOAD_KINDS[row.kind] ?: row.kind.ifBlank { "文件" },
                AdminTheme.colors.accent,
                AdminTheme.colors.accentBg
            )
            Text(
                row.url.substringAfterLast('/'),
                color = AdminTheme.colors.textSoft,
                fontSize = 10.5.sp,
                fontFamily = FontFamily.Monospace,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            Text(
                AdminFormat.bytes(row.bytes),
                color = AdminTheme.colors.textSoft,
                fontSize = 10.sp,
                fontFamily = FontFamily.Monospace
            )
        }
        Spacer(Modifier.height(7.dp))
        Text(
            "用户 #${row.userId ?: "—"} · ${row.url}",
            color = AdminTheme.colors.muted2,
            fontSize = 9.5.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun AuthLogCard(row: LogRow) {
    GlassCard(Modifier.fillMaxWidth(), padding = PaddingValues(13.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                AdminFormat.shortDateTime(row.at),
                color = AdminTheme.colors.muted,
                fontSize = 10.sp,
                fontFamily = FontFamily.Monospace
            )
            Tag(
                AUTH_ACTIONS[row.action] ?: row.action,
                if (row.success) AdminTheme.colors.accent else AdminTheme.colors.muted,
                if (row.success) AdminTheme.colors.accentBg else AdminTheme.colors.mutedBg
            )
            Text(
                row.username.ifBlank { "—" },
                color = AdminTheme.colors.textSoft,
                fontSize = 11.5.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            Tag(
                if (row.success) "成功" else "失败",
                if (row.success) AdminTheme.colors.green else AdminTheme.colors.red,
                if (row.success) AdminTheme.colors.greenBg else AdminTheme.colors.redBg
            )
        }
        Spacer(Modifier.height(7.dp))
        Text(row.ip, color = AdminTheme.colors.muted2, fontSize = 9.5.sp)
    }
}

@Composable
private fun MethodBadge(method: String) {
    Box(
        Modifier
            .clip(RoundedCornerShape(4.dp))
            .background(AdminTheme.colors.mutedBg)
            .padding(horizontal = 5.dp, vertical = 2.dp)
    ) {
        Text(
            method.ifBlank { "—" },
            color = AdminTheme.colors.muted,
            fontSize = 9.sp,
            fontWeight = FontWeight.Bold
        )
    }
}

@Composable
private fun StatusBadge(status: Int) {
    val group = status / 100
    val (color, background) = when (group) {
        2 -> AdminTheme.colors.green to AdminTheme.colors.greenBg
        3 -> AdminTheme.colors.accent to AdminTheme.colors.accentBg
        4 -> AdminTheme.colors.amber to AdminTheme.colors.amberBg
        5 -> AdminTheme.colors.red to AdminTheme.colors.redBg
        else -> AdminTheme.colors.muted to AdminTheme.colors.mutedBg
    }
    Box(
        Modifier
            .clip(RoundedCornerShape(4.dp))
            .background(background)
            .padding(horizontal = 6.dp, vertical = 2.dp)
    ) {
        Text(status.toString(), color = color, fontSize = 9.5.sp, fontWeight = FontWeight.Bold)
    }
}

private fun uaLabel(ua: String): String = when {
    ua.contains("DuoSpaceAdmin/") -> "后台 App"
    ua.contains("CoupleSpaceApp/") -> "小宇宙 App"
    ua.contains("Chrome/") -> "Chrome"
    ua.contains("Safari/") -> "Safari"
    ua.contains("Edg/") -> "Edge"
    ua.isBlank() -> "未知 UA"
    else -> ua.take(34)
}
