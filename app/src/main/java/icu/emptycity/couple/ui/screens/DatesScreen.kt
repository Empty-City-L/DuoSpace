package icu.emptycity.couple.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.staggeredgrid.LazyVerticalStaggeredGrid
import androidx.compose.foundation.lazy.staggeredgrid.StaggeredGridCells
import androidx.compose.foundation.lazy.staggeredgrid.StaggeredGridItemSpan
import androidx.compose.foundation.lazy.staggeredgrid.items as staggeredItems
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.draw.blur
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.data.DateItem
import icu.emptycity.couple.data.ImageEncoder
import icu.emptycity.couple.ui.AppUiState
import icu.emptycity.couple.ui.AppViewModel
import icu.emptycity.couple.ui.components.DateField
import icu.emptycity.couple.ui.components.FormError
import icu.emptycity.couple.ui.theme.AppImage
import icu.emptycity.couple.ui.theme.AppSheet
import icu.emptycity.couple.ui.theme.AppSwitchRow
import icu.emptycity.couple.ui.theme.AppTag
import icu.emptycity.couple.ui.theme.AppTextField
import icu.emptycity.couple.ui.theme.EmptyState
import icu.emptycity.couple.ui.theme.ErrorState
import icu.emptycity.couple.ui.theme.GlassCard
import icu.emptycity.couple.ui.theme.GlassDialog
import icu.emptycity.couple.ui.theme.LoadingView
import icu.emptycity.couple.ui.theme.LocalAppTheme
import icu.emptycity.couple.ui.theme.PrimaryButton
import icu.emptycity.couple.ui.theme.RemoteImage
import icu.emptycity.couple.ui.theme.SecondaryButton
import icu.emptycity.couple.ui.theme.SolidSurface
import icu.emptycity.couple.util.AppTime
import kotlinx.coroutines.launch
import java.time.LocalDate

private val dateEmojis = listOf("💗", "🎂", "🎆", "✈️", "🌷", "🎁", "🎬", "🏖️", "🍰", "⭐")

@Composable
fun DatesScreen(
    viewModel: AppViewModel,
    state: AppUiState
) {
    val spec = LocalAppTheme.current
    var editorTarget by remember { mutableStateOf<DateItem?>(null) }
    var showEditor by remember { mutableStateOf(false) }

    val gridColumns =
        if (spec.settings.dateLayout == "list") StaggeredGridCells.Fixed(1) else StaggeredGridCells.Fixed(2)

    LazyVerticalStaggeredGrid(
        columns = gridColumns,
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 116.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalItemSpacing = 12.dp
    ) {
        item(span = StaggeredGridItemSpan.FullLine) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.Bottom
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "我们的纪念日",
                        color = spec.ink,
                        style = MaterialTheme.typography.headlineLarge
                    )
                    Text(
                        text = "重要的日子，一天都不要忘",
                        color = spec.muted,
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(top = 4.dp)
                    )
                }
                PrimaryButton(
                    text = "添加日子",
                    onClick = {
                        editorTarget = null
                        showEditor = true
                    },
                    icon = Icons.Outlined.Add
                )
            }
        }

        if (state.datesLoading && state.dates.isEmpty()) {
            item(span = StaggeredGridItemSpan.FullLine) {
                GlassCard(modifier = Modifier.padding(top = 16.dp)) { LoadingView() }
            }
        } else if (state.datesError != null && state.dates.isEmpty()) {
            item(span = StaggeredGridItemSpan.FullLine) {
                Box(modifier = Modifier.padding(top = 16.dp)) {
                    ErrorState(message = state.datesError, onRetry = { viewModel.loadDates() })
                }
            }
        } else if (state.dates.isEmpty()) {
            item(span = StaggeredGridItemSpan.FullLine) {
                Box(modifier = Modifier.padding(top = 16.dp)) {
                    EmptyState(
                        title = "还没有纪念日",
                        message = "把第一次见面、生日、一起跨年都收进来吧",
                        actionText = "添加第一个日子",
                        onAction = {
                            editorTarget = null
                            showEditor = true
                        }
                    )
                }
            }
        } else {
            staggeredItems(state.dates, key = { it.id }) { date ->
                DateCard(
                    date = date,
                    modifier = Modifier.fillMaxWidth(),
                    onClick = {
                        editorTarget = date
                        showEditor = true
                    }
                )
            }
        }
    }

    if (showEditor) {
        DateEditorSheet(
            viewModel = viewModel,
            date = editorTarget,
            busy = state.busy,
            onDismiss = {
                showEditor = false
                editorTarget = null
            }
        )
    }
}

@Composable
private fun DateCard(
    date: DateItem,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val spec = LocalAppTheme.current
    val next = AppTime.nextOccurrence(date.date, date.repeat)
    val elapsed = date.isElapsed || (next != null && AppTime.daysFromToday(next) < 0)
    val number = when {
        date.isElapsed -> AppTime.daysPast(date.date) + if (date.includeStartDay) 1L else 0L
        next == null -> 0L
        AppTime.daysFromToday(next) >= 0 -> AppTime.daysFromToday(next)
        else -> AppTime.daysPast(date.date)
    }
    val isToday = !elapsed && number == 0L
    val unit = if (elapsed) "天前" else "天后"
    val footnote = AppTime.elapsedSince(date.date)
    val displayDate = if (date.repeat && !elapsed) {
        next ?: AppTime.parseDateOrNull(date.date)
    } else {
        AppTime.parseDateOrNull(date.date)
    }
    val displayDateText = displayDate?.let { AppTime.formatWithWeek(it.toString()) }
        ?: AppTime.formatWithWeek(date.date)

    GlassCard(
        modifier = modifier,
        onClick = onClick,
        contentPadding = PaddingValues(0.dp)
    ) {
        val hasPhoto = date.photoUrl.isNotBlank()
        val dissolve = hasPhoto && spec.settings.photoDissolve
        if (hasPhoto) {
            if (dissolve) {
                // 双层错接：清晰照片先化进同图的模糊副本，模糊副本再淡出到卡片底色，
                // 这样底部呈现"磨砂→透明"的渐进溶解，而不是硬切一条渐变带。
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(146.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
                    ) {
                        RemoteImage(
                            path = date.photoUrl,
                            contentDescription = null,
                            modifier = Modifier
                                .fillMaxSize()
                                .blur(26.dp),
                            contentScale = ContentScale.Crop
                        )
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            drawRect(
                                brush = Brush.verticalGradient(
                                    0f to Color.Black,
                                    0.52f to Color.Black,
                                    0.78f to Color.Black.copy(alpha = 0.72f),
                                    0.93f to Color.Black.copy(alpha = 0.26f),
                                    1f to Color.Transparent
                                ),
                                blendMode = BlendMode.DstIn
                            )
                        }
                    }
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
                    ) {
                        RemoteImage(
                            path = date.photoUrl,
                            contentDescription = date.title,
                            modifier = Modifier.fillMaxSize(),
                            contentScale = ContentScale.Crop
                        )
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            drawRect(
                                brush = Brush.verticalGradient(
                                    0f to Color.Black,
                                    0.30f to Color.Black,
                                    0.52f to Color.Black.copy(alpha = 0.58f),
                                    0.70f to Color.Black.copy(alpha = 0.14f),
                                    0.80f to Color.Transparent
                                ),
                                blendMode = BlendMode.DstIn
                            )
                        }
                    }
                    Text(
                        text = date.title,
                        color = spec.ink,
                        style = MaterialTheme.typography.titleMedium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .fillMaxWidth()
                            .padding(start = 15.dp, end = 15.dp, bottom = 9.dp)
                    )
                }
            } else {
                RemoteImage(
                    path = date.photoUrl,
                    contentDescription = date.title,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(104.dp),
                    contentScale = ContentScale.Crop
                )
            }
        }
        Column(
            modifier = Modifier.padding(
                start = 15.dp,
                end = 15.dp,
                top = if (dissolve) 0.dp else 15.dp,
                bottom = 15.dp
            )
        ) {
            if (!dissolve) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = if (hasPhoto) 0.dp else 9.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = date.title,
                        color = spec.ink,
                        style = MaterialTheme.typography.titleMedium,
                        modifier = Modifier.weight(1f),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    if (!hasPhoto) {
                        Text(date.emoji, fontSize = 30.sp)
                    }
                }
            }
            Row(
                verticalAlignment = Alignment.Bottom,
                modifier = Modifier.padding(top = 5.dp)
            ) {
                Text(
                    text = if (isToday) "今天" else number.toString(),
                    color = if (elapsed) spec.inkSoft else spec.accent.deep,
                    fontFamily = FontFamily.Serif,
                    fontSize = if (isToday) 30.sp else 38.sp,
                    lineHeight = 40.sp,
                    fontWeight = FontWeight.SemiBold
                )
                if (!isToday) {
                    Text(
                        text = " $unit",
                        color = spec.muted,
                        fontSize = 9.5.sp,
                        modifier = Modifier.padding(bottom = 5.dp)
                    )
                }
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                TagText(if (date.repeat) "每年" else "仅此一次", accent = true)
                TagText(displayDateText)
            }
            if (footnote.isNotBlank()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 10.dp)
                        .height(1.dp)
                        .background(spec.contentBorder.copy(alpha = 0.45f))
                )
                Text(
                    text = "已经 $footnote",
                    color = spec.muted,
                    fontSize = 8.5.sp,
                    modifier = Modifier.padding(top = 8.dp)
                )
            }
        }
    }
}

@Composable
private fun TagText(text: String, accent: Boolean = false) {
    val spec = LocalAppTheme.current
    val background = when {
        accent -> spec.accent.primary.copy(alpha = 0.16f)
        spec.isDark -> Color.White.copy(alpha = 0.1f)
        else -> Color.White.copy(alpha = 0.6f)
    }
    val textColor = when {
        accent && spec.isDark -> spec.accent.primary
        accent -> spec.accent.deep
        else -> spec.inkSoft
    }
    Box(
        modifier = Modifier
            .clip(CircleShape)
            .background(background)
            .padding(horizontal = 7.dp, vertical = 3.dp)
    ) {
        Text(
            text = text,
            color = textColor,
            fontSize = 7.5.sp,
            fontWeight = if (accent) FontWeight.SemiBold else FontWeight.Medium
        )
    }
}

@Composable
private fun DateEditorSheet(
    viewModel: AppViewModel,
    date: DateItem?,
    busy: Boolean,
    onDismiss: () -> Unit
) {
    val spec = LocalAppTheme.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var title by rememberSaveable(date?.id) { mutableStateOf(date?.title.orEmpty()) }
    var dateValue by rememberSaveable(date?.id) { mutableStateOf(date?.date ?: AppTime.todayString()) }
    var emoji by rememberSaveable(date?.id) { mutableStateOf(date?.emoji ?: "💗") }
    var repeat by rememberSaveable(date?.id) { mutableStateOf(date?.repeat ?: true) }
    var countMode by rememberSaveable(date?.id) { mutableStateOf(date?.countMode ?: "countdown") }
    var includeStartDay by rememberSaveable(date?.id) { mutableStateOf(date?.includeStartDay ?: false) }
    var showOnHome by rememberSaveable(date?.id) { mutableStateOf(date?.showOnHome ?: true) }
    var pickedUri by remember { mutableStateOf<Uri?>(null) }
    var removePhoto by remember { mutableStateOf(false) }
    var original by rememberSaveable { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var encoding by remember { mutableStateOf(false) }
    var showDelete by remember { mutableStateOf(false) }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) {
            pickedUri = uri
            removePhoto = false
            error = null
        }
    }

    val existingPhoto = date?.photoUrl.orEmpty().takeIf { it.isNotBlank() && !removePhoto }

    AppSheet(onDismiss = onDismiss) {
        Text(
            text = if (date == null) "添加一个日子" else "编辑这个日子",
            color = spec.ink,
            style = MaterialTheme.typography.headlineMedium
        )
        Text(
            text = "把重要的那一天收进来",
            color = spec.muted,
            style = MaterialTheme.typography.bodySmall,
            modifier = Modifier.padding(top = 4.dp)
        )

        AppTextField(
            value = title,
            onValueChange = { title = it.take(40) },
            label = "叫它什么",
            placeholder = "比如：第一次见面",
            modifier = Modifier.padding(top = 16.dp)
        )
        DateField(
            value = dateValue,
            onChange = { dateValue = it },
            label = "日期",
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 10.dp)
        )

        Text(
            text = "选个小图标",
            color = spec.muted,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(top = 14.dp, start = 3.dp)
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(top = 7.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            dateEmojis.forEach { item ->
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(
                            if (emoji == item) spec.contentSurface
                            else Color.White.copy(alpha = if (spec.isDark) 0.08f else 0.6f)
                        )
                        .clickable { emoji = item },
                    contentAlignment = Alignment.Center
                ) {
                    Text(item, fontSize = 19.sp)
                }
            }
        }

        Text(
            text = "配一张照片",
            color = spec.muted,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(top = 14.dp, start = 3.dp)
        )
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(150.dp)
                .padding(top = 7.dp)
                .clip(RoundedCornerShape(20.dp))
                .clickable {
                    picker.launch(
                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                    )
                }
        ) {
            when {
                pickedUri != null -> AppImage(
                    model = pickedUri,
                    contentDescription = "纪念日照片",
                    modifier = Modifier.fillMaxSize()
                )
                existingPhoto != null -> RemoteImage(
                    path = existingPhoto,
                    contentDescription = date?.title,
                    modifier = Modifier.fillMaxSize()
                )
                else -> SolidSurface(modifier = Modifier.fillMaxSize()) {
                    Column(
                        modifier = Modifier.fillMaxSize(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Text("🖼️", fontSize = 26.sp)
                        Text(
                            text = "点这里选一张照片",
                            color = spec.inkSoft,
                            style = MaterialTheme.typography.labelMedium,
                            modifier = Modifier.padding(top = 6.dp)
                        )
                    }
                }
            }
            if (pickedUri != null || existingPhoto != null) {
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .padding(bottom = 9.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.84f))
                        .padding(horizontal = 11.dp, vertical = 6.dp)
                ) {
                    Text("换一张", color = spec.inkSoft, fontSize = 9.5.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 7.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (pickedUri != null || existingPhoto != null) {
                SecondaryButton(
                    text = "移除照片",
                    onClick = {
                        pickedUri = null
                        removePhoto = true
                    },
                    modifier = Modifier.weight(1f)
                )
            }
            if (pickedUri != null) {
                AppSwitchRow(
                    title = "上传原图",
                    checked = original,
                    onCheckedChange = { original = it },
                    modifier = Modifier.weight(1.2f)
                )
            }
        }

        Text(
            text = "主数字显示",
            color = spec.muted,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(top = 16.dp, start = 3.dp)
        )
        Row(
            modifier = Modifier.padding(top = 7.dp),
            horizontalArrangement = Arrangement.spacedBy(7.dp)
        ) {
            AppTag(
                text = "距离下次",
                selected = countMode == "countdown",
                onClick = { countMode = "countdown" }
            )
            AppTag(
                text = "已经过去",
                selected = countMode == "elapsed",
                onClick = { countMode = "elapsed" }
            )
        }
        if (countMode == "elapsed") {
            AppSwitchRow(
                title = "把起始日算作第 1 天",
                subtitle = "打开后，当天显示 1 天；关闭时当天是 0 天",
                checked = includeStartDay,
                onCheckedChange = { includeStartDay = it },
                modifier = Modifier.padding(top = 14.dp)
            )
        }
        AppSwitchRow(
            title = "每年都过一次",
            subtitle = "生日、周年适合打开；只过一次的旅行关掉",
            checked = repeat,
            onCheckedChange = { repeat = it },
            modifier = Modifier.padding(top = 14.dp)
        )
        AppSwitchRow(
            title = "在首页展示这个日子",
            checked = showOnHome,
            onCheckedChange = { showOnHome = it },
            modifier = Modifier.padding(top = 8.dp)
        )
        FormError(error)

        PrimaryButton(
            text = if (date == null) "保存这个日子" else "保存修改",
            onClick = {
                if (title.isBlank()) {
                    error = "先给它起个名字"
                    return@PrimaryButton
                }
                if (dateValue.isBlank()) {
                    error = "选一个日期"
                    return@PrimaryButton
                }
                encoding = true
                error = null
                scope.launch {
                    try {
                        val image = when {
                            pickedUri != null -> ImageEncoder.forPhoto(context, pickedUri!!, original).dataUrl
                            removePhoto -> ""
                            else -> null
                        }
                        if (date == null) {
                            viewModel.addDate(
                                title = title,
                                date = dateValue,
                                emoji = emoji,
                                repeat = repeat,
                                countMode = countMode,
                                showOnHome = showOnHome,
                                includeStartDay = includeStartDay,
                                image = image,
                                onSuccess = onDismiss
                            )
                        } else {
                            viewModel.updateDate(
                                id = date.id,
                                title = title,
                                date = dateValue,
                                emoji = emoji,
                                repeat = repeat,
                                countMode = countMode,
                                showOnHome = showOnHome,
                                includeStartDay = includeStartDay,
                                image = image,
                                onSuccess = onDismiss
                            )
                        }
                    } catch (exception: Exception) {
                        error = exception.message ?: "图片处理失败"
                    } finally {
                        encoding = false
                    }
                }
            },
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 16.dp),
            loading = encoding || busy,
            enabled = !busy
        )

        if (date != null) {
            SecondaryButton(
                text = "删除这个日子",
                onClick = { showDelete = true },
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 8.dp)
            )
        }
    }

    if (showDelete && date != null) {
        GlassDialog(
            onDismiss = { showDelete = false },
            title = "删除这个日子？",
            message = "纪念日和配图都会删除，且不可恢复。",
            confirmText = "删除",
            danger = true,
            onConfirm = {
                showDelete = false
                viewModel.deleteDate(date, onSuccess = onDismiss)
            }
        )
    }
}
