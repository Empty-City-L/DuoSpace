package icu.emptycity.couple.admin.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.admin.data.DeviceInfo
import icu.emptycity.couple.admin.data.DeviceOp
import icu.emptycity.couple.admin.data.DeviceUser
import icu.emptycity.couple.admin.ui.AdminViewModel
import icu.emptycity.couple.admin.ui.components.AdminDialog
import icu.emptycity.couple.admin.ui.components.AdminIconButton
import icu.emptycity.couple.admin.ui.components.AdminTextField
import icu.emptycity.couple.admin.ui.components.Chip
import icu.emptycity.couple.admin.ui.components.EmptyState
import icu.emptycity.couple.admin.ui.components.GlassCard
import icu.emptycity.couple.admin.ui.components.LoadingRow
import icu.emptycity.couple.admin.ui.components.ScreenHeader
import icu.emptycity.couple.admin.ui.components.SearchField
import icu.emptycity.couple.admin.ui.components.SecondaryButton
import icu.emptycity.couple.admin.ui.components.SectionTitle
import icu.emptycity.couple.admin.ui.components.Tag
import icu.emptycity.couple.admin.ui.components.UsageNote
import icu.emptycity.couple.admin.ui.theme.AdminTheme
import icu.emptycity.couple.admin.util.AdminFormat

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DevicesScreen(vm: AdminViewModel) {
    val users = vm.devices.mapNotNull { it.user }.distinctBy { it.id }
    val hasGuest = vm.devices.any { it.user == null }
    val filtered = remember(vm.devices, vm.deviceQuery, vm.deviceFilter) {
        filterDevices(vm.devices, vm.deviceQuery, vm.deviceFilter)
    }
    var renameOpen by remember { mutableStateOf(false) }
    var renameValue by remember { mutableStateOf("") }

    LaunchedEffect(users, vm.deviceFilter) {
        val filter = vm.deviceFilter
        if (filter != "all" && filter != "guest" && users.none { it.id.toString() == filter }) {
            vm.selectDeviceFilter("all")
        }
    }

    Column(
        Modifier
            .fillMaxSize()
            .padding(horizontal = 18.dp)
    ) {
        ScreenHeader(
            title = "设备",
            subtitle = "IP + UA 聚合 · 近 24 小时",
            actions = {
                AdminIconButton(Icons.Outlined.Refresh, "刷新", { vm.loadDevices() })
            }
        )

        val summary = vm.deviceSummary
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            MetricCard("设备总数", summary?.devices?.toString() ?: "—", Modifier.weight(1f))
            MetricCard(
                "当前在线",
                summary?.online?.toString() ?: "—",
                Modifier.weight(1f),
                valueColor = AdminTheme.colors.green
            )
            MetricCard("24h 请求", summary?.requests24h?.toString() ?: "—", Modifier.weight(1f))
            MetricCard("24h 登录", summary?.logins24h?.toString() ?: "—", Modifier.weight(1f))
        }
        Spacer(Modifier.height(14.dp))

        Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            Chip("全部", vm.deviceFilter == "all") { vm.selectDeviceFilter("all") }
            users.forEach { user ->
                Chip(user.nickname, vm.deviceFilter == user.id.toString()) {
                    vm.selectDeviceFilter(user.id.toString())
                }
            }
            if (hasGuest) {
                Chip("未登录", vm.deviceFilter == "guest") { vm.selectDeviceFilter("guest") }
            }
        }
        Spacer(Modifier.height(12.dp))
        SearchField(
            value = vm.deviceQuery,
            onValueChange = vm::updateDeviceQuery,
            placeholder = "搜索 IP / 归属地 / 型号 / 用户"
        )
        Spacer(Modifier.height(10.dp))

        LazyColumn(
            Modifier.weight(1f),
            contentPadding = PaddingValues(bottom = 14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            when {
                vm.devicesBusy && vm.devices.isEmpty() -> item { LoadingRow("正在聚合设备记录…") }
                filtered.isEmpty() -> item {
                    EmptyState(
                        title = if (vm.devices.isEmpty()) "还没有设备记录" else "没有匹配的设备",
                        subtitle = if (vm.devices.isEmpty()) "等有人访问站点后再来看" else "换个关键词或筛选试试",
                        emoji = "🖥"
                    )
                }
                else -> items(filtered, key = { it.key }) { device ->
                    DeviceCard(device) { vm.openDevice(device.key) }
                }
            }
        }
        Text(
            "型号来自 Client Hints / 型号库 · 归属地来自 ip-api",
            color = AdminTheme.colors.muted2,
            fontSize = 9.5.sp,
            modifier = Modifier.padding(bottom = 10.dp)
        )
    }

    if (vm.detailOpen) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = vm::closeDevice,
            sheetState = sheetState,
            shape = AdminTheme.shape.sheet,
            containerColor = AdminTheme.colors.cardSolid,
            contentColor = AdminTheme.colors.text,
            dragHandle = {
                Box(
                    Modifier
                        .padding(top = 10.dp, bottom = 6.dp)
                        .width(36.dp)
                        .height(4.dp)
                        .clip(CircleShape)
                        .background(AdminTheme.colors.lineStrong)
                )
            }
        ) {
            Column(
                Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 26.dp)
            ) {
                when {
                    vm.detailBusy && vm.detail == null -> LoadingRow("正在读取操作记录…")
                    vm.detailError != null -> {
                        EmptyState("加载失败", vm.detailError, emoji = "⚠")
                        SecondaryButton("重试", vm::retryDevice, Modifier.fillMaxWidth())
                    }
                    vm.detail != null -> {
                        val detail = vm.detail!!
                        DetailHeader(
                            device = detail.device,
                            opCount = detail.ops.size,
                            onRename = {
                                renameValue = detail.device.alias.ifBlank { detail.device.model }
                                renameOpen = true
                            }
                        )
                        Spacer(Modifier.height(16.dp))
                        DetailMetrics(detail.device, detail.ops.size)
                        SectionTitle("操作记录", "最近 ${detail.ops.size} 条")
                        Timeline(detail.ops)
                        UsageNote("记录来自访问日志，不包含留言内容；后台操作和脚本 / 爬虫请求不在列表里。")
                    }
                }
            }
        }
    }

    if (renameOpen && vm.detail != null) {
        AdminDialog(
            title = "给这台设备命名",
            confirmText = "保存",
            onDismiss = { renameOpen = false },
            onConfirm = {
                vm.renameDevice(vm.detail!!.device.key, renameValue.trim())
                renameOpen = false
            }
        ) {
            Text(
                "留空会恢复自动识别的型号。命名只影响后台显示。",
                color = AdminTheme.colors.textSoft,
                fontSize = 12.sp,
                lineHeight = 19.sp
            )
            AdminTextField(
                value = renameValue,
                onValueChange = { renameValue = it },
                placeholder = vm.detail!!.device.model
            )
        }
    }
}

@Composable
private fun MetricCard(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    valueColor: Color = AdminTheme.colors.text
) {
    GlassCard(modifier, padding = PaddingValues(horizontal = 6.dp, vertical = 12.dp)) {
        Text(
            value,
            color = valueColor,
            fontSize = 21.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.fillMaxWidth(),
            textAlign = androidx.compose.ui.text.style.TextAlign.Center
        )
        Spacer(Modifier.height(2.dp))
        Text(
            label,
            color = AdminTheme.colors.muted,
            fontSize = 9.sp,
            modifier = Modifier.fillMaxWidth(),
            textAlign = androidx.compose.ui.text.style.TextAlign.Center
        )
    }
}

@Composable
private fun DeviceCard(device: DeviceInfo, onClick: () -> Unit) {
    GlassCard(
        Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        padding = PaddingValues(14.dp)
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Box(
                Modifier
                    .size(38.dp)
                    .clip(AdminTheme.shape.small)
                    .background(AdminTheme.colors.mutedBg),
                contentAlignment = Alignment.Center
            ) {
                Text(deviceEmoji(device.type), fontSize = 17.sp)
            }
            Spacer(Modifier.width(11.dp))
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        device.displayName,
                        color = AdminTheme.colors.text,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    if (device.online) {
                        Spacer(Modifier.width(7.dp))
                        Tag("在线", AdminTheme.colors.green, AdminTheme.colors.greenBg, dot = true)
                    }
                }
                Spacer(Modifier.height(3.dp))
                Text(
                    "${device.os.ifBlank { "未知系统" }} · ${device.browser.ifBlank { "浏览器" }}",
                    color = AdminTheme.colors.muted,
                    fontSize = 10.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(Modifier.height(9.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    MetaChip(device.ip)
                    MetaChip(
                        device.location?.label?.takeIf { it.isNotBlank() } ?: "归属地未知",
                        modifier = Modifier.weight(1f)
                    )
                    MetaChip(
                        device.user?.nickname ?: "未登录",
                        color = if (device.user != null) AdminTheme.colors.accent else AdminTheme.colors.muted
                    )
                }
            }
        }
        Spacer(Modifier.height(10.dp))
        Row(
            Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                "${AdminFormat.relative(device.lastAt)} · 访问 ${device.requests} 次",
                color = AdminTheme.colors.muted2,
                fontSize = 9.5.sp,
                modifier = Modifier.weight(1f)
            )
            SecondaryButton("查看操作", onClick, height = 30.dp)
        }
    }
}

@Composable
private fun MetaChip(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = AdminTheme.colors.muted
) {
    Box(
        modifier
            .clip(AdminTheme.shape.control)
            .background(AdminTheme.colors.mutedBg)
            .padding(horizontal = 7.dp, vertical = 3.dp)
    ) {
        Text(
            text,
            color = color,
            fontSize = 9.5.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun DetailHeader(device: DeviceInfo, opCount: Int, onRename: () -> Unit) {
    Row(verticalAlignment = Alignment.Top) {
        Box(
            Modifier
                .size(44.dp)
                .clip(AdminTheme.shape.small)
                .background(AdminTheme.colors.mutedBg),
            contentAlignment = Alignment.Center
        ) {
            Text(deviceEmoji(device.type), fontSize = 20.sp)
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    device.displayName,
                    color = AdminTheme.colors.text,
                    fontSize = 17.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false)
                )
                if (device.online) {
                    Spacer(Modifier.width(7.dp))
                    Tag("在线", AdminTheme.colors.green, AdminTheme.colors.greenBg, dot = true)
                }
            }
            Spacer(Modifier.height(4.dp))
            Text(
                "${device.type} · ${device.os} · ${device.browser}",
                color = AdminTheme.colors.muted,
                fontSize = 10.5.sp
            )
            if (device.alias.isNotBlank()) {
                Spacer(Modifier.height(3.dp))
                Text("自动识别：${device.model}", color = AdminTheme.colors.muted2, fontSize = 9.5.sp)
            }
        }
        Spacer(Modifier.width(8.dp))
        SecondaryButton("命名", onRename, height = 32.dp)
    }
    Spacer(Modifier.height(12.dp))
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        MetaChip(device.ip)
        MetaChip(device.location?.label?.takeIf { it.isNotBlank() } ?: "归属地未知")
        MetaChip(device.user?.nickname ?: "未登录", color = if (device.user != null) AdminTheme.colors.accent else AdminTheme.colors.muted)
    }
    Spacer(Modifier.height(6.dp))
    Text(
        "首次访问 ${AdminFormat.relative(device.firstAt)} · 共 ${device.requests} 次请求",
        color = AdminTheme.colors.muted2,
        fontSize = 9.5.sp
    )
}

@Composable
private fun DetailMetrics(device: DeviceInfo, opCount: Int) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(AdminTheme.shape.small)
            .background(AdminTheme.colors.mutedBg)
            .padding(vertical = 12.dp)
    ) {
        DetailMetric(device.requests.toString(), "访问次数", Modifier.weight(1f))
        DetailMetric(opCount.toString(), "有效操作", Modifier.weight(1f))
        DetailMetric(AdminFormat.relative(device.lastAt), "最近活跃", Modifier.weight(1f))
    }
}

@Composable
private fun DetailMetric(value: String, label: String, modifier: Modifier = Modifier) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(
            value,
            color = AdminTheme.colors.text,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Spacer(Modifier.height(3.dp))
        Text(label, color = AdminTheme.colors.muted, fontSize = 9.sp)
    }
}

@Composable
private fun Timeline(ops: List<DeviceOp>) {
    if (ops.isEmpty()) {
        EmptyState("这个设备暂时没有可展示的操作记录", emoji = "🗂")
        return
    }
    val groups = ops.groupBy { AdminFormat.dayLabel(it.at) }
    groups.forEach { (day, dayOps) ->
        Text(
            day,
            color = AdminTheme.colors.muted2,
            fontSize = 10.sp,
            modifier = Modifier.padding(top = 12.dp, bottom = 7.dp)
        )
        dayOps.forEach { op ->
            Row(
                Modifier
                    .fillMaxWidth()
                    .padding(bottom = 9.dp),
                verticalAlignment = Alignment.Top
            ) {
                Box(
                    Modifier
                        .size(28.dp)
                        .clip(CircleShape)
                        .background(toneBackground(op.tone)),
                    contentAlignment = Alignment.Center
                ) {
                    Text(op.icon.ifBlank { "•" }, fontSize = 12.sp)
                }
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            op.title,
                            color = AdminTheme.colors.text,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                            modifier = Modifier.weight(1f)
                        )
                        Text(
                            AdminFormat.clock(op.at),
                            color = AdminTheme.colors.muted2,
                            fontSize = 9.5.sp,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                    Spacer(Modifier.height(2.dp))
                    Text(op.detail, color = AdminTheme.colors.muted, fontSize = 10.sp, lineHeight = 15.sp)
                    Spacer(Modifier.height(4.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            "${op.method} ${op.path}",
                            color = AdminTheme.colors.muted2,
                            fontSize = 9.sp,
                            fontFamily = FontFamily.Monospace,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        Text(
                            op.status.toString(),
                            color = statusColor(op.status),
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                }
            }
        }
    }
}

private fun filterDevices(devices: List<DeviceInfo>, query: String, filter: String): List<DeviceInfo> {
    val q = query.trim().lowercase()
    return devices.filter { device ->
        val filterMatch = when (filter) {
            "all" -> true
            "guest" -> device.user == null
            else -> device.user?.id?.toString() == filter
        }
        if (!filterMatch) return@filter false
        if (q.isEmpty()) return@filter true
        val user: DeviceUser? = device.user
        val haystack = buildString {
            append(device.alias).append(' ')
            append(device.model).append(' ')
            append(device.type).append(' ')
            append(device.ip).append(' ')
            append(device.os).append(' ')
            append(device.browser).append(' ')
            append(device.location?.label.orEmpty()).append(' ')
            append(device.location?.isp.orEmpty()).append(' ')
            append(user?.nickname.orEmpty())
        }.lowercase()
        haystack.contains(q)
    }
}

private fun deviceEmoji(type: String): String = when (type) {
    "手机" -> "📱"
    "平板" -> "📲"
    "桌面" -> "🖥"
    else -> "👤"
}

@Composable
private fun toneBackground(tone: String): Color = when (tone) {
    "pink" -> AdminTheme.colors.redBg
    "blue" -> AdminTheme.colors.accentBg
    "amber" -> AdminTheme.colors.amberBg
    "purple" -> AdminTheme.colors.accentBg
    else -> AdminTheme.colors.mutedBg
}

@Composable
private fun statusColor(status: Int): Color = when (status / 100) {
    2 -> AdminTheme.colors.green
    3 -> AdminTheme.colors.accent
    4 -> AdminTheme.colors.amber
    5 -> AdminTheme.colors.red
    else -> AdminTheme.colors.muted
}
