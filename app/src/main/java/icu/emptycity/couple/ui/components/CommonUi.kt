package icu.emptycity.couple.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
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
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import icu.emptycity.couple.data.ApiUser
import icu.emptycity.couple.data.Photo
import icu.emptycity.couple.data.Urls
import icu.emptycity.couple.ui.theme.AppImage
import icu.emptycity.couple.ui.theme.GlassCard
import icu.emptycity.couple.ui.theme.GlassIconButton
import icu.emptycity.couple.ui.theme.LocalAppTheme
import icu.emptycity.couple.ui.theme.RemoteImage
import icu.emptycity.couple.ui.theme.SolidFieldButton
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DateField(
    value: String,
    onChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null,
    placeholder: String = "选择日期"
) {
    var showPicker by remember { mutableStateOf(false) }
    SolidFieldButton(
        value = value,
        placeholder = placeholder,
        onClick = { showPicker = true },
        modifier = modifier,
        label = label
    )
    if (showPicker) {
        val initial = runCatching { LocalDate.parse(value) }.getOrNull()
        val pickerState = rememberDatePickerState(
            initialSelectedDateMillis = initial
                ?.atStartOfDay(ZoneOffset.UTC)
                ?.toInstant()
                ?.toEpochMilli()
        )
        DatePickerDialog(
            onDismissRequest = { showPicker = false },
            confirmButton = {
                TextButton(
                    onClick = {
                        pickerState.selectedDateMillis?.let { millis ->
                            val date = Instant.ofEpochMilli(millis)
                                .atZone(ZoneOffset.UTC)
                                .toLocalDate()
                            onChange(date.toString())
                        }
                        showPicker = false
                    }
                ) {
                    Text("确定")
                }
            },
            dismissButton = {
                TextButton(onClick = { showPicker = false }) {
                    Text("取消")
                }
            }
        ) {
            DatePicker(state = pickerState)
        }
    }
}

@Composable
fun UserAvatar(
    user: ApiUser?,
    modifier: Modifier = Modifier,
    size: Dp = 34.dp,
    fallback: String = "💗"
) {
    val spec = LocalAppTheme.current
    if (user?.avatarUrl?.isNotBlank() == true) {
        AppImage(
            model = Urls.media(user.avatarUrl),
            contentDescription = user.nickname,
            modifier = modifier
                .size(size)
                .clip(CircleShape),
            contentScale = ContentScale.Crop
        )
        return
    }
    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(
                Brush.linearGradient(
                    listOf(
                        Color.White.copy(alpha = 0.9f),
                        spec.accent.soft.copy(alpha = 0.85f)
                    )
                )
            ),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = user?.avatar?.ifBlank { fallback } ?: fallback,
            fontSize = (size.value * 0.5f).sp
        )
    }
}

@Composable
fun StorageBar(usedBytes: Long, quotaBytes: Long, percent: Double, modifier: Modifier = Modifier) {
    val spec = LocalAppTheme.current
    Column(modifier = modifier.fillMaxWidth()) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(
                text = "存储空间",
                color = spec.muted,
                fontSize = 10.sp
            )
            Text(
                text = "${icu.emptycity.couple.util.AppTime.formatBytes(usedBytes)} / ${icu.emptycity.couple.util.AppTime.formatBytes(quotaBytes)}",
                color = spec.inkSoft,
                fontSize = 10.sp,
                fontWeight = FontWeight.SemiBold
            )
        }
        Spacer(Modifier.height(6.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(5.dp)
                .clip(CircleShape)
                .background(spec.accent.primary.copy(alpha = 0.12f))
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(percent.coerceIn(0.0, 100.0).toFloat() / 100f)
                    .fillMaxHeight()
                    .clip(CircleShape)
                    .background(Brush.horizontalGradient(spec.accent.gradient))
            )
        }
    }
}

@Composable
fun PhotoLightbox(
    photos: List<Photo>,
    initialIndex: Int,
    onDismiss: () -> Unit,
    onDelete: ((Photo) -> Unit)? = null
) {
    if (photos.isEmpty()) return
    val spec = LocalAppTheme.current
    val pagerState = rememberPagerState(
        initialPage = initialIndex.coerceIn(0, photos.lastIndex),
        pageCount = { photos.size }
    )
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false
        )
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0xFF0E0A11))
        ) {
            HorizontalPager(state = pagerState, modifier = Modifier.fillMaxSize()) { page ->
                val photo = photos[page]
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 16.dp, vertical = 78.dp)
                ) {
                    RemoteImage(
                        path = photo.url,
                        contentDescription = photo.caption.ifBlank { "照片" },
                        modifier = Modifier
                            .fillMaxSize()
                            .clip(RoundedCornerShape(26.dp)),
                        contentScale = ContentScale.Fit,
                        backgroundColor = Color.Transparent
                    )
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 16.dp, vertical = 18.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "${pagerState.currentPage + 1} / ${photos.size}",
                    color = Color.White.copy(alpha = 0.7f),
                    fontSize = 12.sp,
                    modifier = Modifier.padding(start = 6.dp)
                )
                Spacer(Modifier.weight(1f))
                GlassIconButton(
                    icon = Icons.Outlined.Close,
                    contentDescription = "关闭",
                    onClick = onDismiss
                )
            }

            val photo = photos.getOrNull(pagerState.currentPage)
            if (photo != null) {
                GlassCard(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .navigationBarsPadding()
                        .padding(horizontal = 16.dp)
                        .padding(bottom = 18.dp)
                        .fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    contentPadding = androidx.compose.foundation.layout.PaddingValues(15.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = photo.caption.ifBlank { "这一刻" },
                                color = spec.ink,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = icu.emptycity.couple.util.AppTime.formatWithWeek(photo.takenOn),
                                color = spec.muted,
                                fontSize = 10.sp,
                                modifier = Modifier.padding(top = 4.dp)
                            )
                            if (photo.isVirtualDate) {
                                Text(
                                    text = "来自纪念日",
                                    color = spec.accent.deep,
                                    fontSize = 9.sp,
                                    modifier = Modifier.padding(top = 4.dp)
                                )
                            }
                        }
                        if (onDelete != null && !photo.isVirtualDate) {
                            GlassIconButton(
                                icon = Icons.Outlined.Delete,
                                contentDescription = "删除照片",
                                onClick = { onDelete(photo) },
                                tint = spec.danger
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun FormError(message: String?) {
    if (message.isNullOrBlank()) return
    val spec = LocalAppTheme.current
    Text(
        text = message,
        color = spec.danger,
        fontSize = 11.sp,
        modifier = Modifier.padding(top = 8.dp)
    )
}

@Composable
fun AvatarRow(
    me: ApiUser?,
    partner: ApiUser?,
    modifier: Modifier = Modifier,
    size: Dp = 38.dp
) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
        UserAvatar(user = me, size = size)
        UserAvatar(
            user = partner,
            size = size,
            fallback = "🫶",
            modifier = Modifier.padding(start = 0.dp).offset(x = (-size.value * 0.3f).dp)
        )
    }
}
