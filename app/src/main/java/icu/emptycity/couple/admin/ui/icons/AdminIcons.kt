package icu.emptycity.couple.admin.ui.icons

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathBuilder
import androidx.compose.ui.graphics.vector.PathData
import androidx.compose.ui.unit.dp

object AdminIcons {
    val Home: ImageVector by lazy {
        strokeIcon("Home") {
            moveTo(3f, 10.5f)
            lineTo(12f, 3f)
            lineTo(21f, 10.5f)
            lineTo(21f, 21f)
            lineTo(3f, 21f)
            close()
            moveTo(9f, 21f)
            lineTo(9f, 15f)
            lineTo(15f, 15f)
            lineTo(15f, 21f)
        }
    }

    val Logs: ImageVector by lazy {
        strokeIcon("Logs") {
            moveTo(4f, 6f)
            lineTo(20f, 6f)
            moveTo(4f, 12f)
            lineTo(20f, 12f)
            moveTo(4f, 18f)
            lineTo(14f, 18f)
        }
    }

    val Mail: ImageVector by lazy {
        strokeIcon("Mail") {
            moveTo(3f, 5f)
            lineTo(21f, 5f)
            lineTo(21f, 19f)
            lineTo(3f, 19f)
            close()
            moveTo(3.5f, 6f)
            lineTo(12f, 13f)
            lineTo(20.5f, 6f)
        }
    }

    val Devices: ImageVector by lazy {
        strokeIcon("Devices") {
            moveTo(4f, 4f)
            lineTo(15f, 4f)
            lineTo(15f, 21f)
            lineTo(4f, 21f)
            close()
            moveTo(17f, 9f)
            lineTo(21f, 9f)
            lineTo(21f, 21f)
            lineTo(17f, 21f)
            close()
            moveTo(7f, 20f)
            lineTo(12f, 20f)
        }
    }

    val Users: ImageVector by lazy {
        strokeIcon("Users") {
            moveTo(9f, 11f)
            curveTo(10.77f, 11f, 12.2f, 9.57f, 12.2f, 7.8f)
            curveTo(12.2f, 6.03f, 10.77f, 4.6f, 9f, 4.6f)
            curveTo(7.23f, 4.6f, 5.8f, 6.03f, 5.8f, 7.8f)
            curveTo(5.8f, 9.57f, 7.23f, 11f, 9f, 11f)
            close()
            moveTo(3.5f, 20f)
            curveTo(4.1f, 16.8f, 6.3f, 15f, 9f, 15f)
            curveTo(11.7f, 15f, 13.9f, 16.8f, 14.5f, 20f)
            moveTo(16f, 5.5f)
            curveTo(17.66f, 5.5f, 19f, 6.84f, 19f, 8.5f)
            curveTo(19f, 10.16f, 17.66f, 11.5f, 16f, 11.5f)
            moveTo(18.5f, 20f)
            curveTo(18.2f, 18f, 17.5f, 16.5f, 16.5f, 15.5f)
        }
    }

    val Copy: ImageVector by lazy {
        strokeIcon("Copy") {
            moveTo(8f, 8f)
            lineTo(20f, 8f)
            lineTo(20f, 20f)
            lineTo(8f, 20f)
            close()
            moveTo(4f, 16f)
            lineTo(4f, 4f)
            lineTo(16f, 4f)
            lineTo(16f, 7f)
        }
    }

    val Server: ImageVector by lazy {
        strokeIcon("Server") {
            moveTo(3f, 4f)
            lineTo(21f, 4f)
            lineTo(21f, 9f)
            lineTo(3f, 9f)
            close()
            moveTo(3f, 14f)
            lineTo(21f, 14f)
            lineTo(21f, 19f)
            lineTo(3f, 19f)
            close()
            moveTo(7f, 6.5f)
            lineTo(7.01f, 6.5f)
            moveTo(7f, 16.5f)
            lineTo(7.01f, 16.5f)
        }
    }

    val Shield: ImageVector by lazy {
        strokeIcon("Shield") {
            moveTo(12f, 3f)
            lineTo(19f, 6f)
            lineTo(19f, 11f)
            curveTo(19f, 15.5f, 16f, 18.5f, 12f, 20f)
            curveTo(8f, 18.5f, 5f, 15.5f, 5f, 11f)
            lineTo(5f, 6f)
            close()
        }
    }
}

private fun strokeIcon(name: String, path: PathBuilder.() -> Unit): ImageVector =
    ImageVector.Builder(
        name = name,
        defaultWidth = 24.dp,
        defaultHeight = 24.dp,
        viewportWidth = 24f,
        viewportHeight = 24f
    ).apply {
        addPath(
            pathData = PathData(path),
            fill = null,
            stroke = SolidColor(Color.White),
            strokeLineWidth = 1.8f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round
        )
    }.build()
