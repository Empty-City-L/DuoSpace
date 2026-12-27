package icu.emptycity.couple.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.data.Album
import icu.emptycity.couple.data.ImageEncoder
import icu.emptycity.couple.data.Photo
import icu.emptycity.couple.ui.AppUiState
import icu.emptycity.couple.ui.AppViewModel
import icu.emptycity.couple.ui.MainTab
import icu.emptycity.couple.ui.components.DateField
import icu.emptycity.couple.ui.components.FormError
import icu.emptycity.couple.ui.components.PhotoLightbox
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
import icu.emptycity.couple.ui.theme.SolidCard
import icu.emptycity.couple.ui.theme.SolidSurface
import icu.emptycity.couple.util.AppTime
import kotlinx.coroutines.launch

@Composable
fun AlbumScreen(
    viewModel: AppViewModel,
    state: AppUiState
) {
    val spec = LocalAppTheme.current
    var selectedAlbumId by rememberSaveable { mutableStateOf<Long?>(null) }
    var showUpload by remember { mutableStateOf(false) }
    var lightboxIndex by remember { mutableStateOf<Int?>(null) }
    var deleteTarget by remember { mutableStateOf<Photo?>(null) }

    val allPhotos = state.photos
    val filtered = remember(allPhotos, selectedAlbumId) {
        if (selectedAlbumId == null) allPhotos
        else allPhotos.filter { it.albumId == selectedAlbumId }
    }
    val grouped = remember(filtered) {
        filtered.groupBy { it.takenOn.take(7) }
            .toSortedMap(compareByDescending { it })
    }
    val selectedAlbum = state.albums.firstOrNull { it.id == selectedAlbumId }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 116.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.Bottom
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "我们的相册",
                        color = spec.ink,
                        style = MaterialTheme.typography.headlineLarge
                    )
                    Text(
                        text = "一共收集了 ${allPhotos.size} 个瞬间",
                        color = spec.muted,
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(top = 4.dp)
                    )
                }
                PrimaryButton(
                    text = "上传照片",
                    onClick = { showUpload = true },
                    icon = Icons.Outlined.Add
                )
            }
        }

        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(top = 16.dp, bottom = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                AppTag(
                    text = "全部 ${allPhotos.size}",
                    selected = selectedAlbumId == null,
                    onClick = { selectedAlbumId = null }
                )
                state.albums.forEach { album ->
                    AppTag(
                        text = "${album.name} ${album.count}",
                        selected = selectedAlbumId == album.id,
                        onClick = { selectedAlbumId = album.id }
                    )
                }
            }
        }

        if (state.photosLoading && allPhotos.isEmpty()) {
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) { LoadingView() }
            }
        } else if (state.photosError != null && allPhotos.isEmpty()) {
            item {
                ErrorState(message = state.photosError, onRetry = { viewModel.loadPhotos() })
            }
        } else if (filtered.isEmpty()) {
            item {
                EmptyState(
                    title = if (selectedAlbum?.isDates == true) "纪念日相册还是空的" else "这个相册还是空的",
                    message = if (selectedAlbum?.isDates == true) {
                        "去纪念日页添加一个日子，配图会自动收进这里"
                    } else {
                        "把今天喜欢的瞬间收进来吧"
                    },
                    actionText = if (selectedAlbum?.isDates == true) "去纪念日" else "上传第一张照片",
                    onAction = {
                        if (selectedAlbum?.isDates == true) viewModel.selectTab(MainTab.DATES)
                        else showUpload = true
                    }
                )
            }
        } else {
            grouped.forEach { (month, photos) ->
                item(key = "month-$month") {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 10.dp, bottom = 8.dp),
                        verticalAlignment = Alignment.Bottom
                    ) {
                        Text(
                            text = month.substringBefore("-"),
                            color = spec.ink,
                            style = MaterialTheme.typography.headlineMedium
                        )
                        Text(
                            text = " ${month.substringAfter("-").toIntOrNull() ?: ""} 月",
                            color = spec.accent.deep,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(bottom = 2.dp)
                        )
                        Spacer(Modifier.weight(1f))
                        Text(
                            text = "${photos.size} 张回忆",
                            color = spec.muted,
                            fontSize = 9.sp,
                            modifier = Modifier.padding(bottom = 4.dp)
                        )
                    }
                }
                items(photos.chunked(2)) { row ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(bottom = 10.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        row.forEach { photo ->
                            PhotoCell(
                                photo = photo,
                                modifier = Modifier.weight(1f),
                                onClick = {
                                    lightboxIndex = filtered.indexOf(photo).coerceAtLeast(0)
                                }
                            )
                        }
                        if (row.size == 1) {
                            Spacer(Modifier.weight(1f))
                        }
                    }
                }
            }
        }
    }

    if (showUpload) {
        UploadSheet(
            viewModel = viewModel,
            albums = state.albums,
            busy = state.busy,
            onDismiss = { showUpload = false }
        )
    }

    lightboxIndex?.let { index ->
        PhotoLightbox(
            photos = filtered,
            initialIndex = index,
            onDismiss = { lightboxIndex = null },
            onDelete = { photo ->
                deleteTarget = photo
                lightboxIndex = null
            }
        )
    }

    deleteTarget?.let { target ->
        GlassDialog(
            onDismiss = { deleteTarget = null },
            title = "删除这张照片？",
            message = "删除后不可恢复。",
            confirmText = "删除",
            onConfirm = {
                viewModel.deletePhoto(target) {
                    deleteTarget = null
                }
            },
            danger = true
        )
    }
}

@Composable
private fun PhotoCell(
    photo: Photo,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val spec = LocalAppTheme.current
    Box(
        modifier = modifier
            .height(172.dp)
            .clip(RoundedCornerShape(24.dp))
            .clickable(onClick = onClick)
    ) {
        RemoteImage(
            path = photo.url,
            contentDescription = photo.caption.ifBlank { "照片" },
            modifier = Modifier.fillMaxSize(),
            contentScale = ContentScale.Crop
        )
        Box(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(9.dp)
                .clip(CircleShape)
                .background(Color.White.copy(alpha = 0.9f))
                .padding(horizontal = 8.dp, vertical = 4.dp)
        ) {
            Text(
                text = AppTime.formatDot(photo.takenOn),
                color = spec.inkSoft,
                fontSize = 8.sp,
                fontWeight = FontWeight.SemiBold
            )
        }
        if (photo.isVirtualDate) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(9.dp)
                    .clip(CircleShape)
                    .background(spec.accent.primary.copy(alpha = 0.9f))
                    .padding(horizontal = 8.dp, vertical = 4.dp)
            ) {
                Text("纪念日", color = Color.White, fontSize = 8.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun UploadSheet(
    viewModel: AppViewModel,
    albums: List<Album>,
    busy: Boolean,
    onDismiss: () -> Unit
) {
    val spec = LocalAppTheme.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var uri by remember { mutableStateOf<Uri?>(null) }
    var caption by rememberSaveable { mutableStateOf("") }
    var takenOn by rememberSaveable { mutableStateOf(AppTime.todayString()) }
    var selectedAlbumId by rememberSaveable { mutableStateOf<Long?>(null) }
    var createAlbum by rememberSaveable { mutableStateOf(false) }
    var newAlbumName by rememberSaveable { mutableStateOf("") }
    var original by rememberSaveable { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var encoding by remember { mutableStateOf(false) }

    LaunchedEffect(albums) {
        if (selectedAlbumId == null && !createAlbum) {
            selectedAlbumId = albums.firstOrNull { it.isDaily }?.id
        }
    }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { picked ->
        if (picked != null) {
            uri = picked
            error = null
        }
    }

    AppSheet(onDismiss = onDismiss) {
        Text(
            text = "收进相册",
            color = spec.ink,
            style = MaterialTheme.typography.headlineMedium
        )
        Text(
            text = "一张照片，一段小故事",
            color = spec.muted,
            style = MaterialTheme.typography.bodySmall,
            modifier = Modifier.padding(top = 4.dp)
        )

        if (uri == null) {
            SolidSurface(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(150.dp)
                    .padding(top = 16.dp)
                    .clickable {
                        picker.launch(
                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                        )
                    },
                shape = RoundedCornerShape(20.dp)
            ) {
                Column(
                    modifier = Modifier.fillMaxSize(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Text("📷", fontSize = 28.sp)
                    Text(
                        text = "选择一张照片",
                        color = spec.inkSoft,
                        style = MaterialTheme.typography.labelLarge,
                        modifier = Modifier.padding(top = 7.dp)
                    )
                    Text(
                        text = "JPG / PNG / WebP",
                        color = spec.muted,
                        fontSize = 9.sp,
                        modifier = Modifier.padding(top = 3.dp)
                    )
                }
            }
        } else {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(180.dp)
                    .padding(top = 16.dp)
                    .clip(RoundedCornerShape(20.dp))
                    .clickable {
                        picker.launch(
                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                        )
                    }
            ) {
                AppImage(
                    model = uri,
                    contentDescription = "照片预览",
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .padding(bottom = 10.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.82f))
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Text("换一张", color = spec.inkSoft, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }

        AppTextField(
            value = caption,
            onValueChange = { caption = it.take(120) },
            label = "这一天的故事",
            placeholder = "写点什么…",
            modifier = Modifier.padding(top = 14.dp)
        )
        DateField(
            value = takenOn,
            onChange = { takenOn = it },
            label = "日期",
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 10.dp)
        )

        Text(
            text = "放进哪个相册",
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
            val selectable = albums.filterNot { it.isDates }
            selectable.forEach { album ->
                AppTag(
                    text = album.name,
                    selected = !createAlbum && selectedAlbumId == album.id,
                    onClick = {
                        selectedAlbumId = album.id
                        createAlbum = false
                    }
                )
            }
            AppTag(
                text = "＋ 新建相册",
                selected = createAlbum,
                onClick = { createAlbum = true }
            )
        }
        if (createAlbum) {
            AppTextField(
                value = newAlbumName,
                onValueChange = { newAlbumName = it.take(20) },
                label = "新相册名字",
                placeholder = "最多 20 字，不能叫“纪念日”",
                modifier = Modifier.padding(top = 10.dp)
            )
        }

        AppSwitchRow(
            title = "上传原图",
            subtitle = "跳过压缩；单张 ≤ 9MB，HEIC 会转成 JPEG",
            checked = original,
            onCheckedChange = { original = it },
            modifier = Modifier.padding(top = 14.dp)
        )
        Text(
            text = "普通上传会压缩到最长边 1600px / JPEG 0.86。",
            color = spec.muted2,
            fontSize = 9.sp,
            modifier = Modifier.padding(top = 5.dp)
        )
        FormError(error)

        PrimaryButton(
            text = "收进相册",
            onClick = {
                val selected = uri
                if (selected == null) {
                    error = "先选一张照片"
                    return@PrimaryButton
                }
                if (createAlbum && newAlbumName.isBlank()) {
                    error = "给新相册起个名字"
                    return@PrimaryButton
                }
                encoding = true
                error = null
                scope.launch {
                    try {
                        val encoded = ImageEncoder.forPhoto(context, selected, original)
                        viewModel.uploadPhoto(
                            imageDataUrl = encoded.dataUrl,
                            caption = caption,
                            takenOn = takenOn,
                            albumId = if (createAlbum) null else selectedAlbumId,
                            albumName = if (createAlbum) newAlbumName else null,
                            onSuccess = onDismiss
                        )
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
    }
}
