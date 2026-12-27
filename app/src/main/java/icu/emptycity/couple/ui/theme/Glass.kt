package icu.emptycity.couple.ui.theme

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import coil.request.ImageRequest
import icu.emptycity.couple.data.Urls

// ------------------------------------------------------------------ 背景

private const val GRAIN_TILE = 128

// 细颗粒抖动：大面积柔和渐变在 8bit 屏幕上会显出色阶断层，叠一层极低透明度的随机黑白点把它打散。
private val grainBitmap: android.graphics.Bitmap by lazy {
    val random = java.util.Random(0x20261022L)
    val pixels = IntArray(GRAIN_TILE * GRAIN_TILE) {
        val alpha = random.nextInt(70)
        val channel = if (random.nextBoolean()) 0xFF else 0x00
        (alpha shl 24) or (channel shl 16) or (channel shl 8) or channel
    }
    android.graphics.Bitmap.createBitmap(
        pixels,
        GRAIN_TILE,
        GRAIN_TILE,
        android.graphics.Bitmap.Config.ARGB_8888
    )
}

private val grainBrush: Brush = object : ShaderBrush() {
    override fun createShader(size: Size): android.graphics.Shader = android.graphics.BitmapShader(
        grainBitmap,
        android.graphics.Shader.TileMode.REPEAT,
        android.graphics.Shader.TileMode.REPEAT
    )
}

@Composable
fun LiquidBackground(modifier: Modifier = Modifier) {
    val spec = LocalAppTheme.current
    val transition = rememberInfiniteTransition(label = "liquid-background")
    val t1 by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(18000, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "blob-one"
    )
    val t2 by transition.animateFloat(
        initialValue = 1f,
        targetValue = 0f,
        animationSpec = infiniteRepeatable(
            animation = tween(24000, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "blob-two"
    )
    val motion = if (spec.motion) 1f else 0f
    val blobAlpha = if (spec.isDark) 0.34f else 0.55f

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(Brush.linearGradient(spec.backgroundGradient))
    ) {
        Blob(
            color = spec.blobs.getOrElse(0) { spec.accent.primary },
            size = 310.dp,
            x = (-80 + 38 * t1 * motion).dp,
            y = (10 + 34 * t2 * motion).dp,
            alpha = blobAlpha
        )
        Blob(
            color = spec.blobs.getOrElse(1) { spec.accent.deep },
            size = 330.dp,
            x = (250 - 42 * t2 * motion).dp,
            y = (120 + 30 * t1 * motion).dp,
            alpha = blobAlpha * 0.9f
        )
        Blob(
            color = spec.blobs.getOrElse(2) { spec.accent.soft },
            size = 290.dp,
            x = (80 + 26 * t2 * motion).dp,
            y = (560 - 30 * t1 * motion).dp,
            alpha = blobAlpha * 0.8f
        )
        Blob(
            color = spec.blobs.getOrElse(3) { spec.accent.primary },
            size = 230.dp,
            x = (300 - 24 * t1 * motion).dp,
            y = (610 + 24 * t2 * motion).dp,
            alpha = blobAlpha * 0.7f
        )

        Bokeh(offsetX = 72.dp, offsetY = 180.dp, size = 78.dp)
        Bokeh(offsetX = 300.dp, offsetY = 260.dp, size = 26.dp)
        Bokeh(offsetX = 258.dp, offsetY = 430.dp, size = 58.dp)
        Bokeh(offsetX = 40.dp, offsetY = 520.dp, size = 22.dp)

        Canvas(modifier = Modifier.fillMaxSize()) {
            val dots = listOf(
                0.13f to 0.19f, 0.82f to 0.14f, 0.24f to 0.43f, 0.68f to 0.48f,
                0.91f to 0.62f, 0.08f to 0.74f, 0.46f to 0.86f, 0.76f to 0.92f
            )
            dots.forEachIndexed { index, (x, y) ->
                drawCircle(
                    color = Color.White.copy(alpha = if (spec.isDark) 0.08f else 0.17f),
                    radius = (1.4f + (index % 3) * 0.8f).dp.toPx(),
                    center = Offset(size.width * x, size.height * y)
                )
            }
            drawRect(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color.White.copy(alpha = if (spec.isDark) 0.05f else 0.16f),
                        Color.Transparent
                    ),
                    center = Offset(size.width * 0.18f, size.height * 0.06f),
                    radius = size.width * 0.85f
                )
            )
        }

        Box(
            modifier = Modifier
                .fillMaxSize()
                .drawBehind {
                    drawRect(
                        brush = grainBrush,
                        alpha = if (spec.isDark) 0.26f else 0.18f
                    )
                }
        )
    }
}

@Composable
private fun Blob(
    color: Color,
    size: Dp,
    x: Dp,
    y: Dp,
    alpha: Float
) {
    Box(
        modifier = Modifier
            .offset(x = x, y = y)
            .size(size)
            .blur(LocalAppTheme.current.glassBlur)
            .background(
                Brush.radialGradient(
                    colors = listOf(color.copy(alpha = alpha), Color.Transparent)
                )
            )
    )
}

@Composable
private fun Bokeh(offsetX: Dp, offsetY: Dp, size: Dp) {
    val spec = LocalAppTheme.current
    Box(
        modifier = Modifier
            .offset(x = offsetX, y = offsetY)
            .size(size)
            .blur(1.5.dp)
            .background(
                Brush.radialGradient(
                    colors = listOf(
                        Color.White.copy(alpha = if (spec.isDark) 0.14f else 0.42f),
                        Color.Transparent
                    )
                ),
                CircleShape
            )
    )
}

// ------------------------------------------------------------------ 玻璃 / 内容层

@Composable
fun GlassSurface(
    modifier: Modifier = Modifier,
    shape: androidx.compose.ui.graphics.Shape? = null,
    nav: Boolean = false,
    onClick: (() -> Unit)? = null,
    content: @Composable BoxScope.() -> Unit
) {
    val spec = LocalAppTheme.current
    val actualShape = shape ?: RoundedCornerShape(spec.corner)
    val clickableModifier = if (onClick != null) {
        Modifier.clickable(role = Role.Button, onClick = onClick)
    } else {
        Modifier
    }
    val sheenTransition = if (spec.motion) rememberInfiniteTransition(label = "glass-sheen") else null
    val sheen = sheenTransition?.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(9000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "sheen-progress"
    )?.value ?: 0f
    // 高光罩随玻璃透明度反向衰减，避免遮住填充层让「玻璃透明度」调节失效。
    val veil = 1.15f - 0.75f * ((spec.glassOpacity - 0.12f) / 0.70f).coerceIn(0f, 1f)

    // 不使用 Modifier.shadow：RenderNode 投影的内侧模糊会透过半透明填充形成幽灵方框。
    Box(
        modifier = modifier
            .clip(actualShape)
            .background(if (nav) spec.navFill else spec.glassFill)
            .border(1.dp, spec.glassBorder, actualShape)
            .then(clickableModifier)
    ) {
        Box(
            modifier = Modifier
                .matchParentSize()
                .drawBehind {
                    drawRect(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                spec.glassHighlight.copy(alpha = (if (spec.isDark) 0.12f else 0.30f) * veil),
                                Color.Transparent
                            ),
                            center = Offset(size.width * 0.18f, 0f),
                            radius = size.maxDimension * 0.86f
                        )
                    )
                    drawRect(
                        brush = Brush.linearGradient(
                            colors = listOf(
                                Color.Transparent,
                                Color.White.copy(alpha = (if (spec.isDark) 0.025f else 0.07f) * veil),
                                Color.Transparent
                            ),
                            start = Offset(size.width * 0.08f, 0f),
                            end = Offset(size.width * 0.92f, size.height)
                        )
                    )
                    if (spec.motion) {
                        val startX = size.width * (sheen * 2.6f - 0.8f)
                        drawRect(
                            brush = Brush.linearGradient(
                                colors = listOf(
                                    Color.Transparent,
                                    Color.White.copy(alpha = (if (spec.isDark) 0.045f else 0.10f) * veil),
                                    Color.Transparent
                                ),
                                start = Offset(startX, 0f),
                                end = Offset(startX + size.width * 0.55f, size.height)
                            )
                        )
                    }
                }
        )
        content()
    }
}

@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    shape: androidx.compose.ui.graphics.Shape? = null,
    contentPadding: PaddingValues = PaddingValues(18.dp),
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    GlassSurface(modifier = modifier, shape = shape, onClick = onClick) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(contentPadding),
            content = content
        )
    }
}

@Composable
fun SolidSurface(
    modifier: Modifier = Modifier,
    shape: androidx.compose.ui.graphics.Shape? = null,
    onClick: (() -> Unit)? = null,
    content: @Composable BoxScope.() -> Unit
) {
    val spec = LocalAppTheme.current
    val actualShape = shape ?: RoundedCornerShape((spec.corner.value - 6f).coerceAtLeast(16f).dp)
    val clickableModifier = if (onClick != null) {
        Modifier.clickable(role = Role.Button, onClick = onClick)
    } else {
        Modifier
    }
    Box(
        modifier = modifier
            .shadow(
                elevation = 8.dp,
                shape = actualShape,
                clip = false,
                ambientColor = spec.accent.deep.copy(alpha = 0.12f),
                spotColor = spec.accent.deep.copy(alpha = 0.12f)
            )
            .clip(actualShape)
            .background(spec.contentSurface)
            .border(1.dp, spec.contentBorder, actualShape)
            .then(clickableModifier)
    ) {
        content()
    }
}

@Composable
fun SolidCard(
    modifier: Modifier = Modifier,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    SolidSurface(modifier = modifier, onClick = onClick) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(contentPadding),
            content = content
        )
    }
}

// ------------------------------------------------------------------ 按钮 / 控件

@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    icon: ImageVector? = null
) {
    val spec = LocalAppTheme.current
    val alpha = if (enabled && !loading) 1f else 0.52f
    Box(
        modifier = modifier
            .defaultMinSize(minHeight = 46.dp)
            .shadow(
                elevation = 12.dp,
                shape = CircleShape,
                clip = false,
                ambientColor = spec.accent.deep.copy(alpha = 0.3f),
                spotColor = spec.accent.deep.copy(alpha = 0.3f)
            )
            .alpha(alpha)
            .clip(CircleShape)
            .background(Brush.linearGradient(spec.accent.gradient))
            .clickable(enabled = enabled && !loading, role = Role.Button, onClick = onClick)
            .padding(horizontal = 20.dp, vertical = 12.dp),
        contentAlignment = Alignment.Center
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center
        ) {
            if (loading) {
                CircularProgressIndicator(
                    modifier = Modifier.size(16.dp),
                    color = Color.White,
                    strokeWidth = 2.dp
                )
            } else {
                if (icon != null) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(17.dp)
                    )
                    Spacer(Modifier.width(6.dp))
                }
                Text(
                    text = text,
                    color = Color.White,
                    style = MaterialTheme.typography.labelLarge,
                    maxLines = 1
                )
            }
        }
    }
}

@Composable
fun SecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    icon: ImageVector? = null
) {
    val spec = LocalAppTheme.current
    Row(
        modifier = modifier
            .defaultMinSize(minHeight = 42.dp)
            .clip(CircleShape)
            .background(spec.contentSurface)
            .border(1.dp, spec.contentBorder, CircleShape)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center
    ) {
        if (icon != null) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = spec.inkSoft,
                modifier = Modifier.size(16.dp)
            )
            Spacer(Modifier.width(5.dp))
        }
        Text(
            text = text,
            color = spec.inkSoft,
            style = MaterialTheme.typography.labelMedium,
            maxLines = 1
        )
    }
}

@Composable
fun GlassIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    tint: Color = LocalAppTheme.current.inkSoft
) {
    val spec = LocalAppTheme.current
    Box(
        modifier = modifier
            .size(36.dp)
            .clip(CircleShape)
            .background(
                if (spec.isDark) Color.White.copy(alpha = 0.08f) else Color.White.copy(alpha = 0.58f)
            )
            .border(
                1.dp,
                if (spec.isDark) Color.White.copy(alpha = 0.12f) else Color.White.copy(alpha = 0.8f),
                CircleShape
            )
            .clickable(role = Role.Button, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = tint,
            modifier = Modifier.size(18.dp)
        )
    }
}

@Composable
fun AppTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String? = null,
    placeholder: String = "",
    modifier: Modifier = Modifier,
    singleLine: Boolean = true,
    minLines: Int = 1,
    keyboardType: KeyboardType = KeyboardType.Text,
    imeAction: ImeAction = if (singleLine) ImeAction.Next else ImeAction.Default,
    password: Boolean = false,
    enabled: Boolean = true,
    trailing: (@Composable () -> Unit)? = null
) {
    val spec = LocalAppTheme.current
    val interaction = remember { MutableInteractionSource() }
    val focused by interaction.collectIsFocusedAsState()
    val inputSurface = if (spec.isDark) Color(0xFF302638) else Color.White
    val shape = RoundedCornerShape(15.dp)

    Column(modifier = modifier) {
        if (label != null) {
            Text(
                text = label,
                color = spec.muted,
                style = MaterialTheme.typography.labelMedium,
                modifier = Modifier.padding(start = 3.dp, bottom = 6.dp)
            )
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(shape)
                .background(inputSurface)
                .border(
                    width = 1.dp,
                    color = if (focused) spec.accent.primary.copy(alpha = 0.65f) else spec.contentBorder,
                    shape = shape
                )
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                modifier = Modifier.weight(1f),
                enabled = enabled,
                textStyle = TextStyle(
                    color = spec.ink,
                    fontSize = 13.sp,
                    lineHeight = 20.sp
                ),
                cursorBrush = SolidColor(spec.accent.primary),
                singleLine = singleLine,
                minLines = minLines,
                keyboardOptions = KeyboardOptions(
                    keyboardType = keyboardType,
                    imeAction = imeAction
                ),
                visualTransformation = if (password) {
                    PasswordVisualTransformation()
                } else {
                    VisualTransformation.None
                },
                interactionSource = interaction,
                decorationBox = { innerTextField ->
                    Box(modifier = Modifier.fillMaxWidth()) {
                        if (value.isEmpty() && placeholder.isNotEmpty()) {
                            Text(
                                text = placeholder,
                                color = spec.muted2,
                                fontSize = 13.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        innerTextField()
                    }
                }
            )
            if (trailing != null) {
                Spacer(Modifier.width(8.dp))
                trailing()
            }
        }
    }
}

@Composable
fun SolidFieldButton(
    value: String,
    placeholder: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null
) {
    val spec = LocalAppTheme.current
    val shape = RoundedCornerShape(15.dp)
    Column(modifier = modifier) {
        if (label != null) {
            Text(
                text = label,
                color = spec.muted,
                style = MaterialTheme.typography.labelMedium,
                modifier = Modifier.padding(start = 3.dp, bottom = 6.dp)
            )
        }
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(shape)
                .background(if (spec.isDark) Color(0xFF302638) else Color.White)
                .border(1.dp, spec.contentBorder, shape)
                .clickable(role = Role.Button, onClick = onClick)
                .padding(horizontal = 14.dp, vertical = 14.dp)
        ) {
            Text(
                text = value.ifBlank { placeholder },
                color = if (value.isBlank()) spec.muted2 else spec.ink,
                fontSize = 13.sp
            )
        }
    }
}

@Composable
fun AppSwitchRow(
    title: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    subtitle: String? = null,
    modifier: Modifier = Modifier
) {
    val spec = LocalAppTheme.current
    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(title, color = spec.ink, style = MaterialTheme.typography.bodyMedium)
            if (subtitle != null) {
                Text(
                    subtitle,
                    color = spec.muted,
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color.White,
                checkedTrackColor = spec.accent.primary,
                uncheckedThumbColor = Color.White,
                uncheckedTrackColor = spec.muted2.copy(alpha = 0.3f),
                uncheckedBorderColor = Color.Transparent
            )
        )
    }
}

@Composable
fun SectionHeader(
    title: String,
    subtitle: String? = null,
    action: (@Composable () -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val spec = LocalAppTheme.current
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 4.dp, vertical = 4.dp),
        verticalAlignment = Alignment.Bottom
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                color = spec.ink,
                style = MaterialTheme.typography.titleLarge
            )
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    color = spec.muted,
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(top = 3.dp)
                )
            }
        }
        if (action != null) action()
    }
}

@Composable
fun AppTag(
    text: String,
    selected: Boolean = false,
    onClick: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val spec = LocalAppTheme.current
    val background = if (selected) spec.accent.primary else spec.contentSurface
    val color = if (selected) Color.White else spec.muted
    val clickModifier = if (onClick != null) {
        Modifier.clickable(role = Role.Button, onClick = onClick)
    } else {
        Modifier
    }
    Box(
        modifier = modifier
            .clip(CircleShape)
            .background(background)
            .border(
                1.dp,
                if (selected) Color.Transparent else spec.contentBorder,
                CircleShape
            )
            .then(clickModifier)
            .padding(horizontal = 12.dp, vertical = 7.dp)
    ) {
        Text(text, color = color, style = MaterialTheme.typography.labelMedium)
    }
}

@Composable
fun ProgressRing(
    percent: Int,
    modifier: Modifier = Modifier,
    size: Dp = 52.dp,
    strokeWidth: Dp = 5.dp,
    showText: Boolean = true
) {
    val spec = LocalAppTheme.current
    Box(modifier = modifier.size(size), contentAlignment = Alignment.Center) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawArc(
                color = spec.muted2.copy(alpha = 0.16f),
                startAngle = -90f,
                sweepAngle = 360f,
                useCenter = false,
                style = Stroke(width = strokeWidth.toPx(), cap = StrokeCap.Round)
            )
            drawArc(
                brush = Brush.sweepGradient(
                    listOf(spec.accent.primary, spec.accent.deep, spec.accent.primary)
                ),
                startAngle = -90f,
                sweepAngle = 360f * percent.coerceIn(0, 100) / 100f,
                useCenter = false,
                style = Stroke(width = strokeWidth.toPx(), cap = StrokeCap.Round)
            )
        }
        if (showText) {
            Text(
                text = "$percent%",
                color = spec.accent.deep,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold
            )
        }
    }
}

// ------------------------------------------------------------------ 图片

@Composable
fun AppImage(
    model: Any?,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop,
    backgroundColor: Color? = null
) {
    val spec = LocalAppTheme.current
    val context = LocalContext.current
    val backgroundModifier = if (backgroundColor != null) {
        Modifier.background(backgroundColor)
    } else {
        Modifier.background(
            Brush.linearGradient(
                listOf(
                    spec.accent.soft.copy(alpha = 0.55f),
                    spec.blobs.getOrElse(1) { spec.accent.primary }.copy(alpha = 0.3f)
                )
            )
        )
    }
    Box(modifier = modifier.then(backgroundModifier)) {
        if (model != null && model.toString().isNotBlank()) {
            AsyncImage(
                model = ImageRequest.Builder(context)
                    .data(model)
                    .crossfade(true)
                    .build(),
                contentDescription = contentDescription,
                modifier = Modifier.fillMaxSize(),
                contentScale = contentScale
            )
        }
    }
}

@Composable
fun RemoteImage(
    path: String,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop,
    backgroundColor: Color? = null
) {
    AppImage(
        model = if (path.isBlank()) null else Urls.media(path),
        contentDescription = contentDescription,
        modifier = modifier,
        contentScale = contentScale,
        backgroundColor = backgroundColor
    )
}

// ------------------------------------------------------------------ 弹窗 / 空状态

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppSheet(
    onDismiss: () -> Unit,
    content: @Composable ColumnScope.() -> Unit
) {
    val spec = LocalAppTheme.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = Color.Transparent,
        scrimColor = Color.Black.copy(alpha = if (spec.isDark) 0.5f else 0.22f),
        dragHandle = null,
        tonalElevation = 0.dp,
        shape = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp)
    ) {
        GlassSurface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp)
                .padding(bottom = 10.dp)
                .navigationBarsPadding(),
            shape = RoundedCornerShape(30.dp),
            nav = true
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 720.dp)
                    .verticalScroll(rememberScrollState())
                    .imePadding()
                    .padding(20.dp),
                content = content
            )
        }
    }
}

@Composable
fun GlassDialog(
    onDismiss: () -> Unit,
    title: String,
    message: String? = null,
    confirmText: String = "确定",
    cancelText: String? = "取消",
    onConfirm: (() -> Unit)? = null,
    danger: Boolean = false,
    content: (@Composable ColumnScope.() -> Unit)? = null
) {
    val spec = LocalAppTheme.current
    val focusManager = LocalFocusManager.current
    val dismiss = {
        focusManager.clearFocus()
        onDismiss()
    }
    Dialog(
        onDismissRequest = dismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(26.dp),
            contentAlignment = Alignment.Center
        ) {
            GlassSurface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(30.dp),
                nav = true
            ) {
                Column(modifier = Modifier
                    .fillMaxWidth()
                    .padding(22.dp)) {
                    Text(
                        text = title,
                        color = if (danger) spec.danger else spec.ink,
                        style = MaterialTheme.typography.headlineMedium
                    )
                    if (message != null) {
                        Text(
                            text = message,
                            color = spec.inkSoft,
                            style = MaterialTheme.typography.bodyMedium,
                            modifier = Modifier.padding(top = 8.dp)
                        )
                    }
                    if (content != null) {
                        Column(modifier = Modifier.padding(top = 14.dp)) {
                            content()
                        }
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 20.dp),
                        horizontalArrangement = Arrangement.End,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (cancelText != null) {
                            SecondaryButton(text = cancelText, onClick = dismiss)
                            Spacer(Modifier.width(8.dp))
                        }
                        if (onConfirm != null) {
                            PrimaryButton(
                                text = confirmText,
                                onClick = {
                                    focusManager.clearFocus()
                                    onConfirm()
                                }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun LoadingView(message: String = "正在打开我们的小宇宙…") {
    val spec = LocalAppTheme.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 42.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        CircularProgressIndicator(
            color = spec.accent.primary,
            strokeWidth = 2.5.dp,
            modifier = Modifier.size(28.dp)
        )
        Text(
            text = message,
            color = spec.muted,
            style = MaterialTheme.typography.bodySmall,
            modifier = Modifier.padding(top = 14.dp)
        )
    }
}

@Composable
fun EmptyState(
    title: String,
    message: String,
    actionText: String? = null,
    onAction: (() -> Unit)? = null
) {
    val spec = LocalAppTheme.current
    SolidCard(modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 10.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("💗", fontSize = 30.sp)
            Text(
                text = title,
                color = spec.ink,
                style = MaterialTheme.typography.titleMedium,
                modifier = Modifier.padding(top = 10.dp)
            )
            Text(
                text = message,
                color = spec.muted,
                style = MaterialTheme.typography.bodySmall,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 5.dp)
            )
            if (actionText != null && onAction != null) {
                SecondaryButton(
                    text = actionText,
                    onClick = onAction,
                    modifier = Modifier.padding(top = 14.dp)
                )
            }
        }
    }
}

@Composable
fun ErrorState(
    message: String,
    onRetry: (() -> Unit)? = null
) {
    val spec = LocalAppTheme.current
    SolidCard(modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("🥀", fontSize = 28.sp)
            Text(
                text = "加载失败",
                color = spec.ink,
                style = MaterialTheme.typography.titleMedium,
                modifier = Modifier.padding(top = 8.dp)
            )
            Text(
                text = message,
                color = spec.muted,
                style = MaterialTheme.typography.bodySmall,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 4.dp)
            )
            if (onRetry != null) {
                SecondaryButton(
                    text = "再试一次",
                    onClick = onRetry,
                    modifier = Modifier.padding(top = 12.dp),
                    icon = Icons.Outlined.Refresh
                )
            }
        }
    }
}

// ------------------------------------------------------------------ 底部导航

enum class NavGlyphType { HOME, ALBUM, DATES, NOTES, ME }

data class AppTab(
    val id: String,
    val label: String,
    val glyph: NavGlyphType
)

@Composable
fun GlassBottomBar(
    tabs: List<AppTab>,
    current: String,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val spec = LocalAppTheme.current
    GlassSurface(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .padding(bottom = 10.dp)
            .navigationBarsPadding(),
        shape = RoundedCornerShape(28.dp),
        nav = true
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(6.dp),
            horizontalArrangement = Arrangement.SpaceEvenly,
            verticalAlignment = Alignment.CenterVertically
        ) {
            tabs.forEach { tab ->
                val active = tab.id == current
                val inactiveColor = if (spec.isDark) Color.White else spec.muted
                val activeColor = if (spec.isDark) spec.accent.primary else spec.accent.deep
                val color by animateColorAsState(
                    targetValue = if (active) activeColor else inactiveColor,
                    label = "tab-color"
                )
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(19.dp))
                        .background(
                            if (active) {
                                if (spec.isDark) Color.White.copy(alpha = 0.14f)
                                else Color.White.copy(alpha = 0.86f)
                            } else {
                                Color.Transparent
                            }
                        )
                        .clickable(role = Role.Tab) { onSelect(tab.id) }
                        .padding(vertical = 6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    NavGlyph(type = tab.glyph, color = color, modifier = Modifier.size(21.dp))
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = tab.label,
                        color = color,
                        fontSize = if (spec.isDark) 9.5.sp else 8.5.sp,
                        fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                        maxLines = 1
                    )
                }
            }
        }
    }
}

@Composable
fun NavGlyph(
    type: NavGlyphType,
    color: Color,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val stroke = Stroke(
            width = w * 0.075f,
            cap = StrokeCap.Round,
            join = StrokeJoin.Round
        )
        when (type) {
            NavGlyphType.HOME -> {
                val path = Path().apply {
                    moveTo(w * 0.15f, h * 0.46f)
                    lineTo(w * 0.5f, h * 0.16f)
                    lineTo(w * 0.85f, h * 0.46f)
                    lineTo(w * 0.85f, h * 0.85f)
                    lineTo(w * 0.58f, h * 0.85f)
                    lineTo(w * 0.58f, h * 0.58f)
                    lineTo(w * 0.42f, h * 0.58f)
                    lineTo(w * 0.42f, h * 0.85f)
                    lineTo(w * 0.15f, h * 0.85f)
                    close()
                }
                drawPath(path, color, style = stroke)
            }
            NavGlyphType.ALBUM -> {
                drawRoundRect(
                    color = color,
                    topLeft = Offset(w * 0.12f, h * 0.2f),
                    size = Size(w * 0.76f, h * 0.64f),
                    cornerRadius = CornerRadius(w * 0.14f, h * 0.14f),
                    style = stroke
                )
                drawCircle(color, radius = w * 0.065f, center = Offset(w * 0.35f, h * 0.42f))
                val path = Path().apply {
                    moveTo(w * 0.15f, h * 0.77f)
                    lineTo(w * 0.37f, h * 0.55f)
                    lineTo(w * 0.55f, h * 0.7f)
                    lineTo(w * 0.69f, h * 0.58f)
                    lineTo(w * 0.86f, h * 0.77f)
                }
                drawPath(path, color, style = stroke)
            }
            NavGlyphType.DATES -> {
                drawRoundRect(
                    color = color,
                    topLeft = Offset(w * 0.14f, h * 0.22f),
                    size = Size(w * 0.72f, h * 0.64f),
                    cornerRadius = CornerRadius(w * 0.12f, h * 0.12f),
                    style = stroke
                )
                drawLine(
                    color,
                    start = Offset(w * 0.14f, h * 0.38f),
                    end = Offset(w * 0.86f, h * 0.38f),
                    strokeWidth = w * 0.065f,
                    cap = StrokeCap.Round
                )
                drawLine(color, Offset(w * 0.32f, h * 0.13f), Offset(w * 0.32f, h * 0.29f), w * 0.065f)
                drawLine(color, Offset(w * 0.68f, h * 0.13f), Offset(w * 0.68f, h * 0.29f), w * 0.065f)
                val heart = Path().apply {
                    moveTo(w * 0.5f, h * 0.72f)
                    cubicTo(w * 0.3f, h * 0.61f, w * 0.34f, h * 0.48f, w * 0.44f, h * 0.5f)
                    cubicTo(w * 0.47f, h * 0.5f, w * 0.5f, h * 0.53f, w * 0.5f, h * 0.55f)
                    cubicTo(w * 0.5f, h * 0.53f, w * 0.53f, h * 0.5f, w * 0.56f, h * 0.5f)
                    cubicTo(w * 0.66f, h * 0.48f, w * 0.7f, h * 0.61f, w * 0.5f, h * 0.72f)
                }
                drawPath(heart, color)
            }
            NavGlyphType.NOTES -> {
                drawRoundRect(
                    color = color,
                    topLeft = Offset(w * 0.12f, h * 0.18f),
                    size = Size(w * 0.76f, h * 0.54f),
                    cornerRadius = CornerRadius(w * 0.16f, h * 0.16f),
                    style = stroke
                )
                val tail = Path().apply {
                    moveTo(w * 0.36f, h * 0.72f)
                    lineTo(w * 0.3f, h * 0.86f)
                    lineTo(w * 0.5f, h * 0.72f)
                }
                drawPath(tail, color, style = stroke)
                drawCircle(color, radius = w * 0.03f, center = Offset(w * 0.36f, h * 0.45f))
                drawCircle(color, radius = w * 0.03f, center = Offset(w * 0.5f, h * 0.45f))
                drawCircle(color, radius = w * 0.03f, center = Offset(w * 0.64f, h * 0.45f))
            }
            NavGlyphType.ME -> {
                drawCircle(
                    color,
                    radius = w * 0.16f,
                    center = Offset(w * 0.5f, h * 0.35f),
                    style = stroke
                )
                val body = Path().apply {
                    moveTo(w * 0.22f, h * 0.84f)
                    cubicTo(w * 0.28f, h * 0.62f, w * 0.72f, h * 0.62f, w * 0.78f, h * 0.84f)
                }
                drawPath(body, color, style = stroke)
            }
        }
    }
}

// ------------------------------------------------------------------ 小图标 / 杂项

@Composable
fun CheckDot(checked: Boolean, modifier: Modifier = Modifier) {
    val spec = LocalAppTheme.current
    Box(
        modifier = modifier
            .size(20.dp)
            .clip(CircleShape)
            .background(if (checked) spec.accent.primary else Color.Transparent)
            .border(
                1.5.dp,
                if (checked) spec.accent.primary else spec.muted2.copy(alpha = 0.55f),
                CircleShape
            ),
        contentAlignment = Alignment.Center
    ) {
        if (checked) {
            Icon(
                imageVector = Icons.Outlined.Check,
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(13.dp)
            )
        }
    }
}

@Composable
fun CloseGlyphButton(onClick: () -> Unit, modifier: Modifier = Modifier) {
    GlassIconButton(
        icon = Icons.Outlined.Close,
        contentDescription = "关闭",
        onClick = onClick,
        modifier = modifier
    )
}
