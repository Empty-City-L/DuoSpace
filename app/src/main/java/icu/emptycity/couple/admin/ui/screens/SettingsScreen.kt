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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.admin.BuildConfig
import icu.emptycity.couple.admin.data.AdminThemeStyle
import icu.emptycity.couple.admin.ui.AdminViewModel
import icu.emptycity.couple.admin.ui.components.AdminDialog
import icu.emptycity.couple.admin.ui.components.FieldLabel
import icu.emptycity.couple.admin.ui.components.GlassCard
import icu.emptycity.couple.admin.ui.components.ScreenHeader
import icu.emptycity.couple.admin.ui.components.SecondaryButton
import icu.emptycity.couple.admin.ui.components.ServerDialog
import icu.emptycity.couple.admin.ui.components.UsageNote
import icu.emptycity.couple.admin.ui.theme.AdminTheme

@Composable
fun SettingsScreen(vm: AdminViewModel) {
    var showServer by remember { mutableStateOf(false) }
    var showLogout by remember { mutableStateOf(false) }

    LazyColumn(
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 24.dp)
    ) {
        item {
            ScreenHeader(title = "设置", subtitle = "外观 · 服务器 · 关于")
        }

        item {
            AppearanceCard(
                current = vm.themeStyle,
                onSelect = vm::updateTheme
            )
        }

        item {
            Spacer(Modifier.height(10.dp))
            GlassCard(Modifier.fillMaxWidth()) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        FieldLabel("服务器")
                        Spacer(Modifier.height(5.dp))
                        Text(
                            vm.serverUrl,
                            color = AdminTheme.colors.textSoft,
                            fontSize = 12.sp,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                    SecondaryButton("修改", { showServer = true }, height = 30.dp)
                }
                Spacer(Modifier.height(14.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("30 秒自动刷新", color = AdminTheme.colors.textSoft, fontSize = 12.sp)
                        Spacer(Modifier.height(3.dp))
                        Text(
                            "开启后定时刷新概览、日志、设备、信封页，不打断正在编辑的设置。",
                            color = AdminTheme.colors.muted,
                            fontSize = 9.5.sp
                        )
                    }
                    Switch(
                        checked = vm.autoRefresh,
                        onCheckedChange = vm::updateAutoRefresh,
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
                SecondaryButton(
                    "退出后台",
                    { showLogout = true },
                    modifier = Modifier.fillMaxWidth(),
                    height = 42.dp
                )
            }
        }

        item {
            Spacer(Modifier.height(10.dp))
            GlassCard(Modifier.fillMaxWidth()) {
                Text("关于", color = AdminTheme.colors.text, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(12.dp))
                AboutRow("应用", "小宇宙 · 后台")
                AboutRow("版本", "${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})")
                AboutRow("包名", BuildConfig.APPLICATION_ID)
                AboutRow("接口", "/api/admin/*")
                Spacer(Modifier.height(10.dp))
                UsageNote("后台密码独立于前台账号，App 不保存密码；登录态是 HttpOnly Cookie，只保存在本机。")
            }
        }
    }

    if (showServer) {
        ServerDialog(
            current = vm.serverUrl,
            onDismiss = { showServer = false },
            onSave = {
                vm.changeServer(it)
                showServer = false
            }
        )
    }

    if (showLogout) {
        AdminDialog(
            title = "退出后台？",
            confirmText = "退出",
            destructive = true,
            onDismiss = { showLogout = false },
            onConfirm = {
                vm.logout()
                showLogout = false
            }
        ) {
            Text(
                "只会清除这台设备上的后台登录状态，不影响前台账号和空间数据。",
                color = AdminTheme.colors.textSoft,
                fontSize = 12.sp,
                lineHeight = 19.sp
            )
        }
    }
}

@Composable
private fun AppearanceCard(current: AdminThemeStyle, onSelect: (AdminThemeStyle) -> Unit) {
    GlassCard(Modifier.fillMaxWidth()) {
        Text("外观", color = AdminTheme.colors.text, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(4.dp))
        Text(
            "切换后立即生效，重启后保留。",
            color = AdminTheme.colors.muted,
            fontSize = 10.sp
        )
        Spacer(Modifier.height(13.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AdminThemeStyle.entries.forEach { style ->
                ThemeOption(
                    style = style,
                    selected = style == current,
                    modifier = Modifier.weight(1f),
                    onClick = { onSelect(style) }
                )
            }
        }
        Spacer(Modifier.height(10.dp))
        Text(
            current.description,
            color = AdminTheme.colors.accentStrong,
            fontSize = 10.sp
        )
    }
}

@Composable
private fun ThemeOption(
    style: AdminThemeStyle,
    selected: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val colors = AdminTheme.colors
    val swatch = when (style) {
        AdminThemeStyle.DARK -> listOf(Color(0xFF0B1020), Color(0xFF2563EB), Color(0xFF7C3AED))
        AdminThemeStyle.MIST -> listOf(Color(0xFFFFE8F1), Color(0xFFE6E9FF), Color(0xFFE8618C))
        AdminThemeStyle.PAPER -> listOf(Color(0xFFF2EFE7), Color(0xFFD9D2C3), Color(0xFFA65314))
    }
    Column(
        modifier
            .clip(AdminTheme.shape.small)
            .background(if (selected) colors.accentBg else colors.fieldBg)
            .border(
                1.dp,
                if (selected) colors.accent else colors.fieldBorder,
                AdminTheme.shape.small
            )
            .clickable(role = Role.Button, onClick = onClick)
            .padding(8.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            Modifier
                .fillMaxWidth()
                .height(38.dp)
                .clip(AdminTheme.shape.control)
                .background(Brush.linearGradient(swatch))
        )
        Spacer(Modifier.height(7.dp))
        Text(
            style.label,
            color = if (selected) colors.accentStrong else colors.textSoft,
            fontSize = 10.5.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun AboutRow(label: String, value: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 7.dp)) {
        Text(label, color = AdminTheme.colors.muted, fontSize = 11.sp, modifier = Modifier.width(56.dp))
        Text(
            value,
            color = AdminTheme.colors.textSoft,
            fontSize = 11.sp,
            fontFamily = FontFamily.Monospace
        )
    }
}
