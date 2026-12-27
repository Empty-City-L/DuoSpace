package icu.emptycity.couple.admin.ui.screens

import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.admin.data.OverviewStats
import icu.emptycity.couple.admin.data.SpaceInfo
import icu.emptycity.couple.admin.ui.AdminViewModel
import icu.emptycity.couple.admin.ui.components.AdminIconButton
import icu.emptycity.couple.admin.ui.components.EmptyState
import icu.emptycity.couple.admin.ui.components.GlassCard
import icu.emptycity.couple.admin.ui.components.LoadingRow
import icu.emptycity.couple.admin.ui.components.ScreenHeader
import icu.emptycity.couple.admin.ui.components.SecondaryButton
import icu.emptycity.couple.admin.ui.components.SectionTitle
import icu.emptycity.couple.admin.ui.components.StorageBar
import icu.emptycity.couple.admin.ui.components.Tag
import icu.emptycity.couple.admin.ui.theme.AdminTheme
import icu.emptycity.couple.admin.util.AdminFormat

@Composable
fun OverviewScreen(vm: AdminViewModel) {
    val stats = vm.overview
    LazyColumn(
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 24.dp)
    ) {
        item {
            ScreenHeader(
                title = "概览",
                subtitle = AdminFormat.todayLabel(),
                actions = {
                    AdminIconButton(Icons.Outlined.Refresh, "刷新", vm::refresh)
                }
            )
        }
        if (stats == null) {
            item {
                GlassCard(Modifier.fillMaxWidth()) {
                    if (vm.overviewBusy) {
                        LoadingRow("正在读取服务状态…")
                    } else {
                        EmptyState("暂时没读到概览", "检查服务器地址或下拉刷新")
                        SecondaryButton("重试", { vm.loadOverview() }, Modifier.fillMaxWidth())
                    }
                }
            }
        } else {
            item { HeroCard(stats) }
            item { StatGrid(stats) }
            if (vm.spaces.isNotEmpty()) {
                item { SectionTitle("存储空间", "${vm.spaces.size} 个空间") }
                items(vm.spaces, key = { it.id }) { space ->
                    SpaceStorageRow(space)
                }
            }
            item {
                Text(
                    "后台操作不进入访问日志 · 时间统一按北京时间",
                    color = AdminTheme.colors.muted2,
                    fontSize = 10.sp,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 18.dp)
                )
            }
        }
    }
}

@Composable
private fun HeroCard(stats: OverviewStats) {
    GlassCard(Modifier.fillMaxWidth()) {
        Row(
            Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                "服务状态",
                color = AdminTheme.colors.muted,
                fontSize = 12.sp,
                modifier = Modifier.weight(1f)
            )
            Tag("运行中", AdminTheme.colors.green, AdminTheme.colors.greenBg, dot = true)
        }
        Spacer(Modifier.height(12.dp))
        Row(verticalAlignment = Alignment.Bottom) {
            Text(
                stats.users.toString(),
                color = AdminTheme.colors.text,
                fontSize = 38.sp,
                lineHeight = 40.sp,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                " 位成员 · ${stats.spaces} 个空间",
                color = AdminTheme.colors.muted,
                fontSize = 12.sp,
                modifier = Modifier.padding(bottom = 5.dp)
            )
        }
        if (stats.deletedUsers > 0) {
            Spacer(Modifier.height(8.dp))
            Tag(
                "${stats.deletedUsers} 人待恢复",
                AdminTheme.colors.red,
                AdminTheme.colors.redBg
            )
        }
        Spacer(Modifier.height(16.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(22.dp)) {
            HeroMetric("已运行", AdminFormat.uptime(stats.uptime), Modifier.weight(1f))
            HeroMetric("内存", "${stats.memory} MB", Modifier.weight(1f))
            HeroMetric("Node", stats.node.ifBlank { "—" }, Modifier.weight(1f))
        }
    }
}

@Composable
private fun HeroMetric(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier) {
        Text(label, color = AdminTheme.colors.muted, fontSize = 10.sp)
        Spacer(Modifier.height(4.dp))
        Text(
            value,
            color = AdminTheme.colors.text,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun StatGrid(stats: OverviewStats) {
    val cards = listOf(
        "用户" to stats.users.toString(),
        "空间" to stats.spaces.toString(),
        "照片" to stats.photos.toString(),
        "留言" to stats.notes.toString(),
        "纪念日" to stats.dates.toString(),
        "上传" to stats.uploads.toString(),
        "占用" to AdminFormat.bytesCompact(stats.uploadBytes),
        "数据库" to AdminFormat.bytesCompact(stats.dbBytes)
    )
    Column(
        Modifier
            .fillMaxWidth()
            .padding(top = 8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        cards.chunked(4).forEach { rowItems ->
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                rowItems.forEach { (label, value) ->
                    StatCard(label, value, Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun StatCard(label: String, value: String, modifier: Modifier = Modifier) {
    GlassCard(modifier, padding = PaddingValues(horizontal = 10.dp, vertical = 12.dp)) {
        Text(label, color = AdminTheme.colors.muted, fontSize = 10.sp, maxLines = 1)
        Spacer(Modifier.height(6.dp))
        Text(
            value,
            color = AdminTheme.colors.text,
            fontSize = if (value.length > 4) 14.sp else 18.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun SpaceStorageRow(space: SpaceInfo) {
    GlassCard(
        Modifier
            .fillMaxWidth()
            .padding(bottom = 8.dp),
        padding = PaddingValues(14.dp)
    ) {
        Row(verticalAlignment = Alignment.Bottom) {
            Text(
                space.name,
                color = AdminTheme.colors.text,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            Text(AdminFormat.percent(space.storage.percent), color = AdminTheme.colors.muted, fontSize = 10.sp)
        }
        Spacer(Modifier.height(10.dp))
        StorageBar(AdminFormat.quotaPercent(space.storage))
        Spacer(Modifier.height(7.dp))
        Row {
            Text(
                "${AdminFormat.bytesCompact(space.storage.usedBytes)} / ${AdminFormat.bytesCompact(space.storage.quotaBytes)}",
                color = AdminTheme.colors.muted,
                fontSize = 10.sp,
                fontFamily = FontFamily.Monospace
            )
            Spacer(Modifier.weight(1f))
            Text("${space.members.size} 人", color = AdminTheme.colors.muted, fontSize = 10.sp)
        }
    }
}
