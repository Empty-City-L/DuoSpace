package icu.emptycity.couple.admin.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.admin.data.AdminLetter
import icu.emptycity.couple.admin.data.AdminLetterDetail
import icu.emptycity.couple.admin.data.AdminLetterOpen
import icu.emptycity.couple.admin.ui.AdminViewModel
import icu.emptycity.couple.admin.ui.components.AdminIconButton
import icu.emptycity.couple.admin.ui.components.EmptyState
import icu.emptycity.couple.admin.ui.components.GlassCard
import icu.emptycity.couple.admin.ui.components.LoadingRow
import icu.emptycity.couple.admin.ui.components.ScreenHeader
import icu.emptycity.couple.admin.ui.components.SearchField
import icu.emptycity.couple.admin.ui.components.SecondaryButton
import icu.emptycity.couple.admin.ui.components.Tag
import icu.emptycity.couple.admin.ui.theme.AdminTheme
import icu.emptycity.couple.admin.util.AdminFormat
import icu.emptycity.couple.admin.util.copyText
import kotlinx.coroutines.launch

private val STYLE_NAMES = mapOf(
    "paper" to "粉色情书",
    "minimal" to "奶油笺",
    "night" to "夜空烫金",
    "rose" to "玫瑰情书",
    "cream2" to "奶油陶土",
    "starry" to "星夜密语",
    "peach" to "蜜桃甜心",
    "strawberry" to "草莓牛奶",
    "bunny" to "小兔信使"
)

@Composable
fun LettersScreen(vm: AdminViewModel) {
    val scope = rememberCoroutineScope()
    var query by remember { mutableStateOf("") }
    var selected by remember { mutableStateOf<AdminLetter?>(null) }
    var detail by remember { mutableStateOf<AdminLetterDetail?>(null) }
    var detailLoading by remember { mutableStateOf(false) }
    var detailError by remember { mutableStateOf<String?>(null) }

    val filtered = remember(vm.letters, query) {
        val keyword = query.trim()
        if (keyword.isEmpty()) vm.letters else vm.letters.filter { letter ->
            listOf(
                letter.title,
                letter.toName,
                letter.sender,
                letter.spaceName,
                STYLE_NAMES[letter.style].orEmpty()
            ).any { it.contains(keyword, ignoreCase = true) }
        }
    }

    selected?.let { letter ->
        LetterSheet(
            fallback = letter,
            detail = detail,
            loading = detailLoading,
            error = detailError,
            onDismiss = {
                selected = null
                detail = null
                detailLoading = false
                detailError = null
            }
        )
    }

    Column(
        Modifier
            .fillMaxSize()
            .padding(horizontal = 18.dp)
    ) {
        ScreenHeader(
            title = "信封",
            subtitle = "分享链接 · 打开即读",
            actions = {
                AdminIconButton(Icons.Outlined.Refresh, "刷新", { vm.loadLetters() })
            }
        )

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Metric("信封总数", vm.letters.size.toString(), Modifier.weight(1f))
            Metric("已读", vm.letters.count { it.openedAt.isNotBlank() }.toString(), Modifier.weight(1f))
            Metric("未读", vm.letters.count { it.openedAt.isBlank() }.toString(), Modifier.weight(1f))
        }

        Spacer(Modifier.height(10.dp))
        SearchField(
            value = query,
            onValueChange = { query = it },
            placeholder = "搜索标题 / 收件人 / 写信人 / 空间"
        )
        Spacer(Modifier.height(10.dp))

        if (vm.lettersBusy && vm.letters.isEmpty()) {
            LoadingRow("正在加载…")
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                contentPadding = PaddingValues(bottom = 110.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (filtered.isEmpty()) {
                    item {
                        EmptyState(
                            if (vm.letters.isEmpty()) "还没有人写信" else "没有匹配的信封",
                            if (vm.letters.isEmpty()) "TA 在网页写的第一封信会出现在这里" else "换个关键词试试"
                        )
                    }
                } else {
                    items(filtered, key = { it.id }) { letter ->
                        LetterCard(letter) {
                            selected = letter
                            detail = null
                            detailError = null
                            detailLoading = true
                            scope.launch {
                                try {
                                    detail = vm.api.letterDetail(letter.id)
                                } catch (e: Exception) {
                                    detailError = e.message ?: "阅读记录读取失败"
                                } finally {
                                    detailLoading = false
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Metric(label: String, value: String, modifier: Modifier = Modifier) {
    GlassCard(modifier = modifier, padding = PaddingValues(horizontal = 14.dp, vertical = 12.dp)) {
        Text(value, color = AdminTheme.colors.text, fontSize = 20.sp, fontWeight = FontWeight.SemiBold)
        Text(label, color = AdminTheme.colors.muted, fontSize = 11.sp)
    }
}

@Composable
private fun LetterCard(letter: AdminLetter, onClick: () -> Unit) {
    val read = letter.openedAt.isNotBlank()
    GlassCard(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(role = Role.Button, onClick = onClick)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = letter.title.ifBlank { "（无标题）" },
                color = AdminTheme.colors.text,
                fontSize = 15.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            Spacer(Modifier.width(8.dp))
            Tag(
                text = if (read) "已读 ${letter.openedCount}" else "未读",
                color = if (read) AdminTheme.colors.green else AdminTheme.colors.muted,
                background = if (read) AdminTheme.colors.greenBg else AdminTheme.colors.mutedBg
            )
        }
        Text(
            text = buildString {
                append(STYLE_NAMES[letter.style] ?: letter.style)
                if (letter.toName.isNotBlank()) append(" · 给 ${letter.toName}")
                if (letter.sender.isNotBlank()) append(" · 来自 ${letter.sender}")
            },
            color = AdminTheme.colors.muted,
            fontSize = 11.sp,
            modifier = Modifier.padding(top = 6.dp)
        )
        Text(
            text = listOf(letter.spaceName, AdminFormat.dateTime(letter.createdAt))
                .filter { it.isNotBlank() }
                .joinToString(" · "),
            color = AdminTheme.colors.muted2,
            fontSize = 11.sp,
            modifier = Modifier.padding(top = 2.dp)
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LetterSheet(
    fallback: AdminLetter,
    detail: AdminLetterDetail?,
    loading: Boolean,
    error: String?,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val context = LocalContext.current
    val letter = detail?.letter ?: fallback
    val read = letter.openedAt.isNotBlank()
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = AdminTheme.shape.sheet,
        containerColor = AdminTheme.colors.cardSolid
    ) {
        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 620.dp),
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                Row(verticalAlignment = Alignment.Top) {
                    Column(Modifier.weight(1f)) {
                        Text(
                            letter.title.ifBlank { "（无标题）" },
                            color = AdminTheme.colors.text,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Spacer(Modifier.height(5.dp))
                        Text(
                            buildString {
                                append(STYLE_NAMES[letter.style] ?: letter.style)
                                if (letter.toName.isNotBlank()) append(" · 收件人 " + letter.toName)
                                if (letter.sender.isNotBlank()) append(" · 写信人 " + letter.sender)
                            },
                            color = AdminTheme.colors.muted,
                            fontSize = 11.sp
                        )
                    }
                    Spacer(Modifier.width(8.dp))
                    Tag(
                        if (read) "已读 ${letter.openedCount} 次" else "未读",
                        if (read) AdminTheme.colors.green else AdminTheme.colors.muted,
                        if (read) AdminTheme.colors.greenBg else AdminTheme.colors.mutedBg
                    )
                }
            }

            item {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (letter.spaceName.isNotBlank()) {
                        Tag(letter.spaceName, AdminTheme.colors.muted, AdminTheme.colors.mutedBg)
                    }
                    Text(
                        "创建于 ${AdminFormat.dateTime(letter.createdAt)}",
                        color = AdminTheme.colors.muted2,
                        fontSize = 10.sp
                    )
                }
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MetricTile("打开记录", if (loading) "—" else (detail?.opens?.size ?: 0).toString())
                    MetricTile("累计次数", letter.openedCount.toString())
                    MetricTile(
                        "首次打开",
                        if (letter.openedAt.isBlank()) "—" else AdminFormat.shortDateTime(letter.openedAt)
                    )
                }
            }

            item {
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(AdminTheme.shape.small)
                        .background(AdminTheme.colors.mutedBg)
                        .padding(12.dp)
                ) {
                    Text("专属链接", color = AdminTheme.colors.muted, fontSize = 10.sp)
                    Spacer(Modifier.height(5.dp))
                    Text(
                        letter.url.ifBlank { "—" },
                        color = AdminTheme.colors.textSoft,
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(Modifier.height(9.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SecondaryButton(
                            "复制链接",
                            { copyText(context, "信封链接", letter.url) },
                            enabled = letter.url.isNotBlank(),
                            height = 30.dp
                        )
                        SecondaryButton(
                            "打开",
                            { openUrl(context, letter.url) },
                            enabled = letter.url.isNotBlank(),
                            height = 30.dp
                        )
                    }
                }
            }

            item {
                Row(verticalAlignment = Alignment.Bottom) {
                    Text(
                        "阅读记录",
                        color = AdminTheme.colors.text,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.weight(1f)
                    )
                    Text("最近 200 次 · 北京时间", color = AdminTheme.colors.muted2, fontSize = 10.sp)
                }
            }

            when {
                loading -> item { LoadingRow("正在读取阅读记录…") }
                error != null -> item {
                    Text(error, color = AdminTheme.colors.red, fontSize = 11.sp)
                }
                else -> {
                    val opens = detail?.opens.orEmpty()
                    if (opens.isEmpty()) {
                        item { Text("还没有人打开过。", color = AdminTheme.colors.muted, fontSize = 12.sp) }
                    } else {
                        items(opens) { open -> OpenRow(open) }
                    }
                }
            }
        }
    }
}

@Composable
private fun RowScope.MetricTile(label: String, value: String) {
    Column(
        Modifier
            .weight(1f)
            .clip(AdminTheme.shape.small)
            .background(AdminTheme.colors.mutedBg)
            .padding(horizontal = 10.dp, vertical = 9.dp)
    ) {
        Text(
            value,
            color = AdminTheme.colors.text,
            fontSize = 13.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Spacer(Modifier.height(3.dp))
        Text(label, color = AdminTheme.colors.muted, fontSize = 9.5.sp)
    }
}

@Composable
private fun OpenRow(open: AdminLetterOpen) {
    Row(verticalAlignment = Alignment.Top) {
        Column(
            Modifier
                .weight(1f)
                .clip(AdminTheme.shape.small)
                .background(AdminTheme.colors.mutedBg)
                .padding(horizontal = 11.dp, vertical = 9.dp)
        ) {
            Text(
                AdminFormat.dateTime(open.at) + " · " + open.model.ifBlank { open.type.ifBlank { "未知设备" } },
                color = AdminTheme.colors.textSoft,
                fontSize = 11.5.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(Modifier.height(3.dp))
            Text(
                listOf(open.ip, open.os, open.browser).filter { it.isNotBlank() }.joinToString(" · "),
                color = AdminTheme.colors.muted,
                fontSize = 10.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

private fun openUrl(context: android.content.Context, url: String) {
    if (url.isBlank()) return
    runCatching {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
    }.onFailure {
        Toast.makeText(context, "没有可打开链接的应用", Toast.LENGTH_SHORT).show()
    }
}
