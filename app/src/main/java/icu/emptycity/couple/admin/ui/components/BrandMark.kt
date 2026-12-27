package icu.emptycity.couple.admin.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import icu.emptycity.couple.admin.ui.theme.AdminTheme

@Composable
fun BrandMark(diameter: Dp = 62.dp) {
    val palette = AdminTheme.colors
    val shape = RoundedCornerShape(AdminTheme.shape.brandCorner)
    Box(
        Modifier
            .size(diameter)
            .clip(shape)
            .background(Brush.linearGradient(palette.brandGradient))
            .border(1.dp, palette.brandStroke.copy(alpha = 0.35f), shape),
        contentAlignment = Alignment.Center
    ) {
        Canvas(
            Modifier
                .size(diameter)
                .padding(diameter * 0.24f)
        ) {
            val center = Offset(size.width / 2f, size.height / 2f)
            val radius = size.minDimension / 2f
            val stroke = 2.2.dp.toPx()
            repeat(4) { index ->
                rotate(45f * index) {
                    drawLine(
                        color = palette.brandStroke,
                        start = Offset(center.x, center.y - radius),
                        end = Offset(center.x, center.y + radius),
                        strokeWidth = stroke,
                        cap = StrokeCap.Round
                    )
                }
            }
            drawCircle(color = palette.brandDot, radius = 3.2.dp.toPx(), center = center)
        }
    }
}
