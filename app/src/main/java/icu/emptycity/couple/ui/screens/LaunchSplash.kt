package icu.emptycity.couple.ui.screens

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.painterResource
import icu.emptycity.couple.R
import kotlinx.coroutines.delay

private const val SplashDurationMs = 1150
private const val SplashHoldMs = 220L
private val SplashSky = Color(0xFF96B8FC)

@Composable
fun LaunchSplash(animated: Boolean, onFinished: () -> Unit) {
    val progress = remember { Animatable(0f) }
    LaunchedEffect(animated) {
        if (animated) {
            progress.animateTo(1f, tween(SplashDurationMs, easing = FastOutSlowInEasing))
            delay(60L)
        } else {
            delay(SplashHoldMs)
        }
        onFinished()
    }
    val config = LocalConfiguration.current
    val fillFrame = config.screenHeightDp.toFloat() / config.screenWidthDp.toFloat() >= 1.55f
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(SplashSky)
    ) {
        if (!fillFrame) {
            Image(
                painter = painterResource(R.drawable.splash_backdrop),
                contentDescription = null,
                modifier = Modifier.fillMaxSize(),
                contentScale = ContentScale.Crop
            )
        }
        Image(
            painter = painterResource(R.drawable.splash_cat_sunset),
            contentDescription = "情侣空间",
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    if (animated) {
                        val p = progress.value
                        val zoom = 1.06f - 0.06f * p
                        scaleX = zoom
                        scaleY = zoom
                        alpha = if (p < 0.80f) 1f else 1f - (p - 0.80f) / 0.20f
                    }
                },
            contentScale = if (fillFrame) ContentScale.Crop else ContentScale.Fit
        )
    }
}
