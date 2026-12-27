package icu.emptycity.couple.admin.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.admin.data.StorageInfo
import icu.emptycity.couple.admin.ui.theme.AdminTheme
import icu.emptycity.couple.admin.util.AdminFormat

@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    padding: PaddingValues = PaddingValues(16.dp),
    shape: RoundedCornerShape = AdminTheme.shape.card,
    content: @Composable ColumnScope.() -> Unit
) {
    Column(
        modifier
            .shadow(
                elevation = AdminTheme.shape.cardShadow,
                shape = shape,
                ambientColor = AdminTheme.colors.cardShadowColor,
                spotColor = AdminTheme.colors.cardShadowColor
            )
            .clip(shape)
            .background(Brush.verticalGradient(AdminTheme.colors.cardGradient))
            .border(
                width = 1.dp,
                brush = Brush.verticalGradient(
                    listOf(AdminTheme.colors.cardBorderTop, AdminTheme.colors.cardBorderBottom)
                ),
                shape = shape
            )
            .padding(padding),
        content = content
    )
}

@Composable
fun ScreenHeader(
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier,
    actions: @Composable RowScope.() -> Unit = {}
) {
    Row(
        modifier
            .fillMaxWidth()
            .padding(start = 2.dp, end = 2.dp, top = 10.dp, bottom = 16.dp),
        verticalAlignment = Alignment.Top
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                text = title,
                color = AdminTheme.colors.text,
                fontSize = 27.sp,
                lineHeight = 32.sp,
                fontWeight = FontWeight.SemiBold,
                letterSpacing = (-0.4).sp,
                fontFamily = AdminTheme.colors.headingFont
            )
            Spacer(Modifier.height(5.dp))
            Text(subtitle, color = AdminTheme.colors.muted, fontSize = 12.sp)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), content = actions)
    }
}

@Composable
fun AdminIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    enabled: Boolean = true,
    tint: Color = AdminTheme.colors.text
) {
    Box(
        Modifier
            .size(38.dp)
            .clip(AdminTheme.shape.iconButton)
            .background(AdminTheme.colors.iconButtonBg)
            .border(1.dp, AdminTheme.colors.iconButtonBorder, AdminTheme.shape.iconButton)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = if (enabled) tint else AdminTheme.colors.muted2,
            modifier = Modifier.size(17.dp)
        )
    }
}

@Composable
fun Tag(
    text: String,
    color: Color,
    background: Color,
    dot: Boolean = false
) {
    Row(
        Modifier
            .clip(AdminTheme.colors.tagShape)
            .background(background)
            .padding(horizontal = 9.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        if (dot) {
            Box(
                Modifier
                    .size(6.dp)
                    .clip(CircleShape)
                    .background(color)
            )
        }
        Text(text, color = color, fontSize = 11.sp, lineHeight = 14.sp)
    }
}

@Composable
fun SectionTitle(text: String, trailing: String? = null) {
    Row(
        Modifier
            .fillMaxWidth()
            .padding(start = 2.dp, end = 2.dp, top = 18.dp, bottom = 10.dp),
        verticalAlignment = Alignment.Bottom
    ) {
        Text(
            text,
            color = AdminTheme.colors.muted,
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium,
            letterSpacing = 0.5.sp,
            modifier = Modifier.weight(1f)
        )
        if (trailing != null) {
            Text(trailing, color = AdminTheme.colors.muted2, fontSize = 10.sp)
        }
    }
}

@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    height: Dp = 50.dp
) {
    val active = enabled && !loading
    Box(
        modifier
            .fillMaxWidth()
            .height(height)
            .clip(AdminTheme.shape.field)
            .background(
                if (active) {
                    Brush.linearGradient(AdminTheme.colors.primaryGradient)
                } else {
                    SolidColor(AdminTheme.colors.disabledBg)
                }
            )
            .clickable(enabled = active, role = Role.Button, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        if (loading) {
            CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                color = AdminTheme.colors.primaryText,
                strokeWidth = 2.dp
            )
        } else {
            Text(
                text,
                color = if (active) AdminTheme.colors.primaryText else AdminTheme.colors.disabledText,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold
            )
        }
    }
}

@Composable
fun SecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    height: Dp = 38.dp
) {
    Box(
        modifier
            .height(height)
            .clip(AdminTheme.shape.control)
            .background(AdminTheme.colors.secondaryBg)
            .border(1.dp, AdminTheme.colors.secondaryBorder, AdminTheme.shape.control)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .padding(horizontal = 12.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text,
            color = if (enabled) AdminTheme.colors.secondaryText else AdminTheme.colors.disabledText,
            fontSize = 11.sp,
            fontWeight = FontWeight.Medium
        )
    }
}

@Composable
fun AdminTextField(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    enabled: Boolean = true,
    singleLine: Boolean = true,
    minLines: Int = 1,
    maxLines: Int = if (singleLine) 1 else 6,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    keyboardActions: KeyboardActions = KeyboardActions.Default,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    trailingIcon: (@Composable () -> Unit)? = null
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = modifier.fillMaxWidth(),
        enabled = enabled,
        singleLine = singleLine,
        minLines = minLines,
        maxLines = maxLines,
        placeholder = {
            Text(placeholder, color = AdminTheme.colors.muted2, fontSize = 13.sp)
        },
        textStyle = TextStyle(color = AdminTheme.colors.text, fontSize = 13.sp, lineHeight = 20.sp),
        shape = AdminTheme.shape.field,
        keyboardOptions = keyboardOptions,
        keyboardActions = keyboardActions,
        visualTransformation = visualTransformation,
        trailingIcon = trailingIcon,
        colors = OutlinedTextFieldDefaults.colors(
            focusedTextColor = AdminTheme.colors.text,
            unfocusedTextColor = AdminTheme.colors.text,
            disabledTextColor = AdminTheme.colors.muted,
            focusedContainerColor = AdminTheme.colors.fieldBgFocused,
            unfocusedContainerColor = AdminTheme.colors.fieldBg,
            disabledContainerColor = AdminTheme.colors.fieldBg,
            cursorColor = AdminTheme.colors.accent,
            focusedBorderColor = AdminTheme.colors.accent.copy(alpha = 0.65f),
            unfocusedBorderColor = AdminTheme.colors.fieldBorder,
            disabledBorderColor = AdminTheme.colors.fieldBorder,
            focusedPlaceholderColor = AdminTheme.colors.muted2,
            unfocusedPlaceholderColor = AdminTheme.colors.muted2
        )
    )
}

@Composable
fun SearchField(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier
) {
    Row(
        modifier
            .fillMaxWidth()
            .height(42.dp)
            .clip(AdminTheme.shape.field)
            .background(AdminTheme.colors.fieldBg)
            .border(1.dp, AdminTheme.colors.fieldBorder, AdminTheme.shape.field)
            .padding(horizontal = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(9.dp)
    ) {
        Icon(
            imageVector = Icons.Outlined.Search,
            contentDescription = null,
            tint = AdminTheme.colors.muted2,
            modifier = Modifier.size(15.dp)
        )
        Box(Modifier.weight(1f)) {
            if (value.isEmpty()) {
                Text(placeholder, color = AdminTheme.colors.muted2, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                singleLine = true,
                textStyle = TextStyle(color = AdminTheme.colors.textSoft, fontSize = 12.sp),
                cursorBrush = SolidColor(AdminTheme.colors.accent),
                modifier = Modifier.fillMaxWidth()
            )
        }
        if (value.isNotEmpty()) {
            Box(
                Modifier
                    .size(22.dp)
                    .clip(CircleShape)
                    .clickable(role = Role.Button) { onValueChange("") },
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Outlined.Close,
                    contentDescription = "清空",
                    tint = AdminTheme.colors.muted,
                    modifier = Modifier.size(13.dp)
                )
            }
        }
    }
}

@Composable
fun Chip(text: String, selected: Boolean, onClick: () -> Unit) {
    Box(
        Modifier
            .clip(AdminTheme.colors.chipShape)
            .background(if (selected) AdminTheme.colors.accentBg else Color.Transparent)
            .border(
                1.dp,
                if (selected) Color.Transparent else AdminTheme.colors.line,
                AdminTheme.colors.chipShape
            )
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = 13.dp, vertical = 7.dp)
    ) {
        Text(
            text,
            color = if (selected) AdminTheme.colors.accentStrong else AdminTheme.colors.muted,
            fontSize = 12.sp,
            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal
        )
    }
}

@Composable
fun StorageBar(usedFraction: Float, height: Dp = 5.dp) {
    Box(
        Modifier
            .fillMaxWidth()
            .height(height)
            .clip(AdminTheme.colors.tagShape)
            .background(AdminTheme.colors.mutedBg)
    ) {
        Box(
            Modifier
                .fillMaxWidth(usedFraction.coerceIn(0f, 1f))
                .fillMaxHeight()
                .clip(AdminTheme.colors.tagShape)
                .background(Brush.horizontalGradient(AdminTheme.colors.barGradient))
        )
    }
}

@Composable
fun StorageLine(storage: StorageInfo) {
    Column {
        Row(verticalAlignment = Alignment.Bottom) {
            Text(
                AdminFormat.bytes(storage.usedBytes),
                color = AdminTheme.colors.text,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                fontFamily = FontFamily.Monospace
            )
            Text(
                " / ${AdminFormat.bytes(storage.quotaBytes)}",
                color = AdminTheme.colors.muted,
                fontSize = 10.sp
            )
            Spacer(Modifier.weight(1f))
            Text(AdminFormat.percent(storage.percent), color = AdminTheme.colors.muted, fontSize = 10.sp)
        }
        Spacer(Modifier.height(7.dp))
        StorageBar(AdminFormat.quotaPercent(storage))
    }
}

@Composable
fun InfoRow(label: String, value: String, onClick: (() -> Unit)? = null) {
    Row(
        Modifier
            .fillMaxWidth()
            .then(if (onClick != null) Modifier.clickable(role = Role.Button, onClick = onClick) else Modifier)
            .padding(vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, color = AdminTheme.colors.muted, fontSize = 11.5.sp, modifier = Modifier.weight(1f))
        Text(value, color = AdminTheme.colors.textSoft, fontSize = 11.5.sp)
    }
}

@Composable
fun AvatarBadge(text: String, size: Dp = 30.dp) {
    Box(
        Modifier
            .size(size)
            .clip(CircleShape)
            .background(Brush.linearGradient(listOf(AdminTheme.colors.accentBg, AdminTheme.colors.mutedBg)))
            .border(1.dp, AdminTheme.colors.line, CircleShape),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text.take(1),
            color = AdminTheme.colors.text,
            fontSize = (size.value * 0.42f).sp,
            fontWeight = FontWeight.Medium
        )
    }
}

@Composable
fun EmptyState(title: String, subtitle: String? = null, emoji: String = "✳") {
    Column(
        Modifier
            .fillMaxWidth()
            .padding(vertical = 46.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(emoji, fontSize = 30.sp, color = AdminTheme.colors.muted2)
        Spacer(Modifier.height(12.dp))
        Text(title, color = AdminTheme.colors.muted, fontSize = 12.sp)
        if (subtitle != null) {
            Spacer(Modifier.height(5.dp))
            Text(subtitle, color = AdminTheme.colors.muted2, fontSize = 10.5.sp)
        }
    }
}

@Composable
fun LoadingRow(text: String = "正在读取…") {
    Row(
        Modifier
            .fillMaxWidth()
            .padding(vertical = 30.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        CircularProgressIndicator(
            modifier = Modifier.size(16.dp),
            color = AdminTheme.colors.accent,
            strokeWidth = 1.8.dp
        )
        Spacer(Modifier.width(10.dp))
        Text(text, color = AdminTheme.colors.muted, fontSize = 11.sp)
    }
}

@Composable
fun AdminDialog(
    title: String,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
    confirmText: String = "确定",
    dismissText: String = "取消",
    confirmEnabled: Boolean = true,
    destructive: Boolean = false,
    content: @Composable ColumnScope.() -> Unit = {}
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = AdminTheme.colors.cardSolid,
        titleContentColor = AdminTheme.colors.text,
        textContentColor = AdminTheme.colors.textSoft,
        shape = AdminTheme.shape.card,
        tonalElevation = 0.dp,
        title = {
            Text(title, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp), content = content)
        },
        confirmButton = {
            TextButton(onClick = onConfirm, enabled = confirmEnabled) {
                Text(
                    confirmText,
                    color = if (confirmEnabled) (if (destructive) AdminTheme.colors.red else AdminTheme.colors.accent) else AdminTheme.colors.muted2,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(dismissText, color = AdminTheme.colors.muted, fontSize = 13.sp)
            }
        }
    )
}

@Composable
fun FieldLabel(text: String) {
    Text(text, color = AdminTheme.colors.muted, fontSize = 11.sp)
}

@Composable
fun UsageNote(text: String) {
    Text(
        text,
        color = AdminTheme.colors.muted2,
        fontSize = 9.5.sp,
        lineHeight = 15.sp,
        modifier = Modifier.padding(top = 2.dp)
    )
}

