package icu.emptycity.couple.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.data.ApiUser
import icu.emptycity.couple.data.DateItem
import icu.emptycity.couple.data.HomePayload
import icu.emptycity.couple.data.Note
import icu.emptycity.couple.data.SessionData
import icu.emptycity.couple.data.Urls
import icu.emptycity.couple.ui.AppUiState
import icu.emptycity.couple.ui.AppViewModel
import icu.emptycity.couple.ui.MainTab
import icu.emptycity.couple.ui.components.AvatarRow
import icu.emptycity.couple.ui.components.PhotoLightbox
import icu.emptycity.couple.ui.components.formatVoiceDuration
import icu.emptycity.couple.ui.theme.AppImage
import icu.emptycity.couple.ui.theme.EmptyState
import icu.emptycity.couple.ui.theme.ErrorState
import icu.emptycity.couple.ui.theme.GlassCard
import icu.emptycity.couple.ui.theme.GlassIconButton
import icu.emptycity.couple.ui.theme.LoadingView
import icu.emptycity.couple.ui.theme.LocalAppTheme
import icu.emptycity.couple.ui.theme.ProgressRing
import icu.emptycity.couple.ui.theme.RemoteImage
import icu.emptycity.couple.ui.theme.SecondaryButton
import icu.emptycity.couple.ui.theme.SectionHeader
import icu.emptycity.couple.ui.theme.SolidCard
import icu.emptycity.couple.util.AppTime
import java.time.LocalDate

private data class HomeDateInfo(
    val date: DateItem,
    val target: LocalDate?,
    val days: Long,
    val elapsed: Boolean
)

@Composable
fun HomeScreen(
    viewModel: AppViewModel,
    state: AppUiState
) {
    val spec = LocalAppTheme.current
    val session = state.session
    val home = state.home
    var lightboxIndex by remember { mutableStateOf<Int?>(null) }
    val homeDates = home?.dates.orEmpty()
    val dateInfos = remember(homeDates) { buildHomeDateInfos(homeDates) }
    val next = dateInfos.firstOrNull { !it.elapsed }
    val elapsed = dateInfos.filter { it.elapsed }.take(3)
    val classic = spec.settings.homeLayout == "classic"

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(
            start = 16.dp,
            end = 16.dp,
            top = if (classic) 8.dp else 10.dp,
            bottom = 116.dp
        ),
        verticalArrangement = Arrangement.spacedBy(if (classic) 14.dp else 12.dp)
    ) {
        item {
            if (classic) {
                HomeBarCard(
                    session = session,
                    onRefresh = { viewModel.loadHome() },
                    onOpenSettings = { viewModel.selectTab(MainTab.SETTINGS) }
                )
            } else {
                HomeHeroCard(
                    session = session,
                    home = home,
                    loading = state.homeLoading,
                    onRefresh = { viewModel.loadHome() },
                    onOpenSettings = { viewModel.selectTab(MainTab.SETTINGS) }
                )
            }
        }

        if (home == null) {
            if (classic && state.homeLoading) {
                item {
                    GlassCard(modifier = Modifier.fillMaxWidth()) {
                        LoadingView()
                    }
                }
            }
            if (!state.homeLoading && state.homeError != null) {
                item {
                    ErrorState(message = state.homeError, onRetry = { viewModel.loadHome() })
                }
            }
            return@LazyColumn
        }

        if (classic) {
            item {
                ClassicHomeHero(
                    home = home,
                    startDate = session?.space?.startDate.orEmpty(),
                    me = session?.user
                )
            }
        }

        item {
            SectionHeader(
                title = "接下来的日子",
                action = {
                    Text(
                        text = "全部纪念日",
                        color = spec.accent.deep,
                        fontSize = 10.sp,
                        modifier = Modifier
                            .clickable { viewModel.selectTab(MainTab.DATES) }
                            .padding(4.dp)
                    )
                }
            )
        }

        if (next != null) {
            item {
                if (classic) {
                    ClassicNextDateCard(
                        info = next,
                        onClick = { viewModel.selectTab(MainTab.DATES) }
                    )
                } else {
                    NextDateCard(
                        info = next,
                        onClick = { viewModel.selectTab(MainTab.DATES) }
                    )
                }
            }
        } else {
            item {
                SolidCard(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = "还没有下一个纪念日",
                        color = spec.inkSoft,
                        style = MaterialTheme.typography.bodyMedium
                    )
                    Text(
                        text = "去纪念日页添加一个重要的日子吧",
                        color = spec.muted,
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(top = 4.dp)
                    )
                }
            }
        }

        if (elapsed.isNotEmpty()) {
            item {
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp)
                ) {
                    elapsed.forEachIndexed { index, info ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(info.date.emoji, fontSize = 16.sp)
                            Text(
                                text = info.date.title,
                                color = spec.inkSoft,
                                style = MaterialTheme.typography.bodyMedium,
                                modifier = Modifier
                                    .weight(1f)
                                    .padding(start = 9.dp),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "已经 ${info.days} 天",
                                color = spec.accent.deep,
                                fontSize = 10.sp
                            )
                        }
                        if (index != elapsed.lastIndex) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(1.dp)
                                    .background(spec.contentBorder.copy(alpha = 0.4f))
                            )
                        }
                    }
                }
            }
        }

        item {
            SectionHeader(title = "我们的统计")
        }
        item {
            if (classic) {
                ClassicStatsGrid(
                    home = home,
                    onOpenAlbum = { viewModel.selectTab(MainTab.ALBUM) },
                    onOpenNotes = { viewModel.selectTab(MainTab.HEART) },
                    onOpenDates = { viewModel.selectTab(MainTab.DATES) }
                )
            } else {
                StatsGrid(
                    home = home,
                    onOpenAlbum = { viewModel.selectTab(MainTab.ALBUM) },
                    onOpenNotes = { viewModel.selectTab(MainTab.HEART) },
                    onOpenDates = { viewModel.selectTab(MainTab.DATES) }
                )
            }
        }

        item {
            SectionHeader(
                title = "最近的回忆",
                action = {
                    Text(
                        text = "全部相册",
                        color = spec.accent.deep,
                        fontSize = 10.sp,
                        modifier = Modifier
                            .clickable { viewModel.selectTab(MainTab.ALBUM) }
                            .padding(4.dp)
                    )
                }
            )
        }
        item {
            if (home.photos.isEmpty()) {
                EmptyState(
                    title = "还没有照片",
                    message = "把你们喜欢的瞬间收进相册吧",
                    actionText = "去相册",
                    onAction = { viewModel.selectTab(MainTab.ALBUM) }
                )
            } else {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    home.photos.forEachIndexed { index, photo ->
                        Box(
                            modifier = Modifier
                                .width(132.dp)
                                .height(158.dp)
                                .clip(RoundedCornerShape(24.dp))
                                .clickable { lightboxIndex = index }
                        ) {
                            RemoteImage(
                                path = photo.url,
                                contentDescription = photo.caption.ifBlank { "照片" },
                                modifier = Modifier.fillMaxSize()
                            )
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopStart)
                                    .padding(9.dp)
                                    .clip(CircleShape)
                                    .background(Color.White.copy(alpha = 0.86f))
                                    .padding(horizontal = 8.dp, vertical = 5.dp)
                            ) {
                                Text(
                                    text = AppTime.formatDot(photo.takenOn),
                                    color = spec.inkSoft,
                                    fontSize = 8.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }
                }
            }
        }

        item {
            SectionHeader(
                title = "最近心事",
                action = {
                    Text(
                        text = "去留言",
                        color = spec.accent.deep,
                        fontSize = 10.sp,
                        modifier = Modifier
                            .clickable { viewModel.selectTab(MainTab.HEART) }
                            .padding(4.dp)
                    )
                }
            )
        }
        if (home.notes.isEmpty()) {
            item {
                EmptyState(
                    title = "还没有留言",
                    message = "把今天的心情说给 TA 听",
                    actionText = "写留言",
                    onAction = { viewModel.selectTab(MainTab.HEART) }
                )
            }
        } else {
            items(home.notes.take(3).size) { index ->
                NotePreview(note = home.notes[index])
            }
        }

        item {
            TodoPreview(
                total = home.stats.todos,
                done = home.stats.todosDone,
                onClick = { viewModel.selectTab(MainTab.HEART) }
            )
        }

        item {
            Text(
                text = "数据只属于我们 · 照片和留言保存在你们自己的空间里",
                color = spec.muted2,
                fontSize = 9.sp,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 4.dp),
                textAlign = TextAlign.Center
            )
        }
    }

    val photos = home?.photos.orEmpty()
    lightboxIndex?.let { index ->
        if (photos.isNotEmpty()) {
            PhotoLightbox(
                photos = photos,
                initialIndex = index,
                onDismiss = { lightboxIndex = null }
            )
        }
    }
}

@Composable
private fun HomeHeroCard(
    session: SessionData?,
    home: HomePayload?,
    loading: Boolean,
    onRefresh: () -> Unit,
    onOpenSettings: () -> Unit
) {
    val spec = LocalAppTheme.current
    val startDate = session?.space?.startDate.orEmpty()
    val days = AppTime.daysTogether(startDate)
    GlassCard(
        modifier = Modifier.fillMaxWidth(),
        contentPadding = PaddingValues(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(
                        Brush.radialGradient(
                            listOf(
                                Color.White.copy(alpha = 0.95f),
                                spec.accent.soft.copy(alpha = 0.8f)
                            )
                        )
                    ),
                contentAlignment = Alignment.Center
            ) {
                Text("💗", fontSize = 15.sp)
            }
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(start = 9.dp)
            ) {
                Text(
                    text = session?.space?.name ?: "我们的小宇宙",
                    color = spec.ink,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = if (home == null) "正在打开我们的小宇宙…" else "${AppTime.formatDot(startDate)} 至今",
                    color = spec.muted,
                    fontSize = 8.sp,
                    letterSpacing = 0.6.sp,
                    maxLines = 1
                )
            }
            AvatarRow(
                me = session?.user,
                partner = session?.partner,
                size = 26.dp
            )
            GlassIconButton(
                icon = Icons.Outlined.Refresh,
                contentDescription = "刷新首页",
                onClick = onRefresh,
                modifier = Modifier.padding(start = 6.dp)
            )
            GlassIconButton(
                icon = Icons.Outlined.Settings,
                contentDescription = "设置",
                onClick = onOpenSettings,
                modifier = Modifier.padding(start = 4.dp)
            )
        }

        if (home == null) {
            if (loading) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp)
                ) {
                    LoadingView()
                }
            }
        } else {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 10.dp)
                    .height(1.dp)
                    .background(spec.contentBorder.copy(alpha = 0.7f))
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 10.dp),
                verticalAlignment = Alignment.Bottom
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "TOGETHER",
                        color = spec.accent.deep,
                        fontSize = 7.5.sp,
                        letterSpacing = 2.6.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Row(
                        verticalAlignment = Alignment.Bottom,
                        modifier = Modifier.padding(top = 3.dp)
                    ) {
                        Text(
                            text = days.toString(),
                            style = TextStyle(
                                fontFamily = FontFamily.Serif,
                                fontSize = 52.sp,
                                lineHeight = 56.sp,
                                fontWeight = FontWeight.SemiBold,
                                letterSpacing = (-1).sp,
                                brush = Brush.linearGradient(spec.accent.gradient)
                            )
                        )
                        Text(
                            text = "天",
                            color = spec.inkSoft,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(start = 5.dp, bottom = 7.dp)
                        )
                    }
                }
                Column(
                    modifier = Modifier
                        .widthIn(max = 132.dp)
                        .padding(start = 8.dp),
                    horizontalAlignment = Alignment.End
                ) {
                    Text(
                        text = "${session?.user?.nickname ?: "我"} ♥ ${home.partner?.nickname ?: "TA"}",
                        color = spec.ink,
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        textAlign = TextAlign.End
                    )
                    Text(
                        text = "第 ${days + 1} 天",
                        color = spec.muted,
                        fontSize = 9.sp,
                        lineHeight = 13.sp,
                        modifier = Modifier.padding(top = 5.dp)
                    )
                    Text(
                        text = "一起走过 $days 个日夜",
                        color = spec.muted2,
                        fontSize = 8.5.sp,
                        lineHeight = 12.sp,
                        modifier = Modifier.padding(top = 3.dp)
                    )
                    Text(
                        text = "小宇宙 · 正在运行",
                        color = spec.muted2,
                        fontSize = 8.sp,
                        lineHeight = 11.5.sp,
                        modifier = Modifier.padding(top = 4.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun HomeBarCard(
    session: SessionData?,
    onRefresh: () -> Unit,
    onOpenSettings: () -> Unit
) {
    val spec = LocalAppTheme.current
    GlassCard(
        modifier = Modifier.fillMaxWidth(),
        contentPadding = PaddingValues(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .background(
                        Brush.radialGradient(
                            listOf(
                                Color.White.copy(alpha = 0.95f),
                                spec.accent.soft.copy(alpha = 0.8f)
                            )
                        )
                    ),
                contentAlignment = Alignment.Center
            ) {
                Text("💗", fontSize = 17.sp)
            }
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 9.dp)
            ) {
                Text(
                    text = session?.space?.name ?: "我们的小宇宙",
                    color = spec.ink,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "TOGETHER SINCE ${session?.space?.startDate?.let(AppTime::formatDot).orEmpty()}",
                    color = spec.muted,
                    fontSize = 7.5.sp,
                    letterSpacing = 1.2.sp,
                    maxLines = 1
                )
            }
            AvatarRow(
                me = session?.user,
                partner = session?.partner,
                size = 29.dp
            )
            GlassIconButton(
                icon = Icons.Outlined.Refresh,
                contentDescription = "刷新首页",
                onClick = onRefresh,
                modifier = Modifier.padding(start = 6.dp)
            )
            GlassIconButton(
                icon = Icons.Outlined.Settings,
                contentDescription = "设置",
                onClick = onOpenSettings,
                modifier = Modifier.padding(start = 4.dp)
            )
        }
    }
}

@Composable
private fun ClassicHomeHero(
    home: HomePayload,
    startDate: String,
    me: ApiUser?
) {
    val spec = LocalAppTheme.current
    val days = AppTime.daysTogether(startDate)
    GlassCard(
        modifier = Modifier.fillMaxWidth(),
        contentPadding = PaddingValues(22.dp)
    ) {
        Text(
            text = "TOGETHER SINCE ${AppTime.formatDot(startDate)}",
            color = spec.accent.deep,
            fontSize = 8.sp,
            letterSpacing = 2.4.sp,
            fontWeight = FontWeight.Bold
        )
        Row(
            verticalAlignment = Alignment.Bottom,
            modifier = Modifier.padding(top = 8.dp)
        ) {
            Text(
                text = days.toString(),
                style = TextStyle(
                    fontFamily = FontFamily.Serif,
                    fontSize = 66.sp,
                    lineHeight = 70.sp,
                    fontWeight = FontWeight.SemiBold,
                    letterSpacing = (-1.2).sp,
                    brush = Brush.linearGradient(spec.accent.gradient)
                )
            )
            Text(
                text = "天",
                color = spec.inkSoft,
                fontSize = 17.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(start = 5.dp, bottom = 9.dp)
            )
        }
        Text(
            text = "今天是我们第 ${days + 1} 天 · 已经一起走过 $days 个日夜",
            color = spec.inkSoft,
            style = MaterialTheme.typography.bodySmall,
            modifier = Modifier.padding(top = 2.dp)
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            AvatarRow(
                me = me,
                partner = home.partner,
                size = 42.dp
            )
            Column(modifier = Modifier.padding(start = 10.dp)) {
                Text(
                    text = "${me?.nickname ?: "我"} ♥ ${home.partner?.nickname ?: "TA"}",
                    color = spec.ink,
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = "两个人的小宇宙 · 正在运行",
                    color = spec.muted,
                    fontSize = 9.sp,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }
            Spacer(Modifier.weight(1f))
            Text("✦", color = Color.White, fontSize = 20.sp)
        }
    }
}

@Composable
private fun ClassicNextDateCard(info: HomeDateInfo, onClick: () -> Unit) {
    val spec = LocalAppTheme.current
    GlassCard(
        modifier = Modifier.fillMaxWidth(),
        onClick = onClick,
        contentPadding = PaddingValues(18.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(spec.accent.primary.copy(alpha = 0.13f))
                        .padding(horizontal = 9.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = if (info.elapsed) "已经走过的日子" else "下一个纪念日",
                        color = spec.accent.deep,
                        fontSize = 8.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
                Text(
                    text = "${info.date.title}  ${info.date.emoji}",
                    color = spec.ink,
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.padding(top = 8.dp),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Row(
                    verticalAlignment = Alignment.Bottom,
                    modifier = Modifier.padding(top = 5.dp)
                ) {
                    Text(
                        text = info.days.toString(),
                        color = spec.accent.deep,
                        fontFamily = FontFamily.Serif,
                        fontSize = 42.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = if (info.elapsed) " 天前" else " 天后",
                        color = spec.muted,
                        fontSize = 11.sp,
                        modifier = Modifier.padding(bottom = 5.dp)
                    )
                }
                Text(
                    text = info.target?.let { AppTime.formatWithWeek(it.toString()) }
                        ?: AppTime.formatWithWeek(info.date.date),
                    color = spec.muted,
                    fontSize = 9.5.sp,
                    modifier = Modifier.padding(top = 3.dp)
                )
            }
            Box(
                modifier = Modifier
                    .size(64.dp)
                    .clip(CircleShape)
                    .background(
                        Brush.radialGradient(
                            listOf(
                                Color.White.copy(alpha = 0.95f),
                                Color.White.copy(alpha = 0.12f)
                            )
                        )
                    ),
                contentAlignment = Alignment.Center
            ) {
                Text(info.date.emoji, fontSize = 28.sp)
            }
        }
    }
}

@Composable
private fun ClassicStatsGrid(
    home: HomePayload,
    onOpenAlbum: () -> Unit,
    onOpenNotes: () -> Unit,
    onOpenDates: () -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ClassicStatTile(
                icon = "📷",
                number = home.stats.photos.toString(),
                label = "张照片",
                modifier = Modifier.weight(1f),
                onClick = onOpenAlbum
            )
            ClassicStatTile(
                icon = "💌",
                number = home.stats.notes.toString(),
                label = "条留言",
                modifier = Modifier.weight(1f),
                onClick = onOpenNotes
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ClassicStatTile(
                icon = "🌷",
                number = "${home.stats.todosDone}/${home.stats.todos}",
                label = "清单完成",
                modifier = Modifier.weight(1f),
                onClick = onOpenNotes
            )
            ClassicStatTile(
                icon = "📅",
                number = home.stats.dates.toString(),
                label = "个日子",
                modifier = Modifier.weight(1f),
                onClick = onOpenDates
            )
        }
    }
}

@Composable
private fun ClassicStatTile(
    icon: String,
    number: String,
    label: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val spec = LocalAppTheme.current
    GlassCard(
        modifier = modifier,
        onClick = onClick,
        contentPadding = PaddingValues(13.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(RoundedCornerShape(11.dp))
                    .background(Color.White.copy(alpha = 0.45f)),
                contentAlignment = Alignment.Center
            ) {
                Text(icon, fontSize = 16.sp)
            }
            Column(modifier = Modifier.padding(start = 9.dp)) {
                Text(
                    text = number,
                    color = spec.ink,
                    fontFamily = FontFamily.Serif,
                    fontSize = 19.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(text = label, color = spec.muted, fontSize = 8.5.sp)
            }
        }
    }
}

@Composable
private fun NextDateCard(info: HomeDateInfo, onClick: () -> Unit) {
    val spec = LocalAppTheme.current
    GlassCard(
        modifier = Modifier.fillMaxWidth(),
        onClick = onClick,
        contentPadding = PaddingValues(18.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(spec.accent.primary.copy(alpha = 0.13f))
                        .padding(horizontal = 9.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = if (info.elapsed) "已经走过的日子" else "下一个纪念日",
                        color = spec.accent.deep,
                        fontSize = 8.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
                Text(
                    text = info.date.title,
                    color = spec.ink,
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.padding(top = 8.dp),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Row(
                    verticalAlignment = Alignment.Bottom,
                    modifier = Modifier.padding(top = 5.dp)
                ) {
                    Text(
                        text = info.days.toString(),
                        color = spec.accent.deep,
                        fontFamily = FontFamily.Serif,
                        fontSize = 42.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = if (info.elapsed) " 天前" else " 天后",
                        color = spec.muted,
                        fontSize = 11.sp,
                        modifier = Modifier.padding(bottom = 5.dp)
                    )
                }
            }
            Column(
                modifier = Modifier.padding(start = 10.dp),
                horizontalAlignment = Alignment.End
            ) {
                Box(
                    modifier = Modifier
                        .size(56.dp)
                        .clip(CircleShape)
                        .background(
                            Brush.radialGradient(
                                listOf(
                                    Color.White.copy(alpha = 0.95f),
                                    Color.White.copy(alpha = 0.12f)
                                )
                            )
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Text(info.date.emoji, fontSize = 25.sp)
                }
                Text(
                    text = info.target?.let { AppTime.formatWithWeek(it.toString()) }
                        ?: AppTime.formatWithWeek(info.date.date),
                    color = spec.muted,
                    fontSize = 9.5.sp,
                    maxLines = 1,
                    modifier = Modifier.padding(top = 7.dp)
                )
            }
        }
    }
}

@Composable
private fun StatsGrid(
    home: HomePayload,
    onOpenAlbum: () -> Unit,
    onOpenNotes: () -> Unit,
    onOpenDates: () -> Unit
) {
    GlassCard(
        modifier = Modifier.fillMaxWidth(),
        contentPadding = PaddingValues(start = 4.dp, end = 4.dp, top = 13.dp, bottom = 13.dp)
    ) {
        Row(modifier = Modifier.fillMaxWidth()) {
            StatCell(
                icon = "📷",
                number = home.stats.photos.toString(),
                label = "张照片",
                onClick = onOpenAlbum,
                modifier = Modifier.weight(1f)
            )
            StatDivider()
            StatCell(
                icon = "💌",
                number = home.stats.notes.toString(),
                label = "条留言",
                onClick = onOpenNotes,
                modifier = Modifier.weight(1f)
            )
            StatDivider()
            StatCell(
                icon = "🌷",
                number = "${home.stats.todosDone}/${home.stats.todos}",
                label = "清单完成",
                onClick = onOpenNotes,
                modifier = Modifier.weight(1f)
            )
            StatDivider()
            StatCell(
                icon = "📅",
                number = home.stats.dates.toString(),
                label = "个日子",
                onClick = onOpenDates,
                modifier = Modifier.weight(1f)
            )
        }
    }
}

@Composable
private fun StatCell(
    icon: String,
    number: String,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val spec = LocalAppTheme.current
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 4.dp, vertical = 2.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(icon, fontSize = 14.sp)
        Text(
            text = number,
            color = spec.ink,
            fontFamily = FontFamily.Serif,
            fontSize = 18.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(top = 4.dp),
            maxLines = 1
        )
        Text(
            text = label,
            color = spec.muted,
            fontSize = 8.5.sp,
            modifier = Modifier.padding(top = 1.dp),
            maxLines = 1
        )
    }
}

@Composable
private fun StatDivider() {
    val spec = LocalAppTheme.current
    Box(
        modifier = Modifier
            .width(1.dp)
            .height(40.dp)
            .background(spec.contentBorder.copy(alpha = 0.7f))
    )
}

@Composable
private fun NotePreview(note: Note) {
    val spec = LocalAppTheme.current
    SolidCard(modifier = Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            NoteAvatar(note)
            Column(modifier = Modifier.padding(start = 9.dp)) {
                Text(
                    text = note.nickname,
                    color = spec.ink,
                    style = MaterialTheme.typography.labelMedium
                )
                Text(
                    text = AppTime.relativeTime(note.createdAt),
                    color = spec.muted2,
                    fontSize = 8.5.sp
                )
            }
            Spacer(Modifier.weight(1f))
            Text(note.mood.ifBlank { "💌" }, fontSize = 15.sp)
        }
        Text(
            text = if (note.audioUrl.isNotBlank()) {
                "🎤 语音留言 · ${formatVoiceDuration(note.audioMs)}"
            } else {
                note.content
            },
            color = spec.inkSoft,
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.padding(top = 9.dp)
        )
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
private fun TodoPreview(total: Int, done: Int, onClick: () -> Unit) {
    val spec = LocalAppTheme.current
    val percent = if (total > 0) done * 100 / total else 0
    SolidCard(
        modifier = Modifier.fillMaxWidth(),
        onClick = onClick
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            ProgressRing(percent = percent, size = 46.dp, strokeWidth = 4.dp)
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(start = 12.dp)
            ) {
                Text(
                    text = "要一起做的事",
                    color = spec.ink,
                    style = MaterialTheme.typography.titleMedium
                )
                Text(
                    text = "完成 $done / $total 件",
                    color = spec.muted,
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(top = 3.dp)
                )
            }
            SecondaryButton(text = "去看看", onClick = onClick)
        }
    }
}

private fun buildHomeDateInfos(dates: List<DateItem>): List<HomeDateInfo> {
    val infos = dates
        .filter { it.showOnHome }
        .map { item ->
            val next = AppTime.nextOccurrence(item.date, item.repeat)
            if (item.isElapsed || next == null) {
                HomeDateInfo(
                    date = item,
                    target = AppTime.parseDateOrNull(item.date),
                    days = AppTime.daysPast(item.date).coerceAtLeast(0) + if (item.includeStartDay) 1L else 0L,
                    elapsed = true
                )
            } else {
                val days = AppTime.daysFromToday(next)
                if (days >= 0) {
                    HomeDateInfo(date = item, target = next, days = days, elapsed = false)
                } else {
                    HomeDateInfo(
                        date = item,
                        target = AppTime.parseDateOrNull(item.date),
                        days = AppTime.daysPast(item.date),
                        elapsed = true
                    )
                }
            }
        }
    return infos.sortedWith(
        compareBy<HomeDateInfo> { if (it.elapsed) 1 else 0 }
            .thenBy { if (it.elapsed) -it.days else it.days }
    )
}
