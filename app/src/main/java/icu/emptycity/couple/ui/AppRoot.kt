package icu.emptycity.couple.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.core.tween
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import icu.emptycity.couple.ui.screens.AlbumScreen
import icu.emptycity.couple.ui.screens.AuthScreen
import icu.emptycity.couple.ui.screens.DatesScreen
import icu.emptycity.couple.ui.screens.HeartScreen
import icu.emptycity.couple.ui.screens.HomeScreen
import icu.emptycity.couple.ui.screens.LaunchSplash
import icu.emptycity.couple.ui.screens.SettingsScreen
import icu.emptycity.couple.ui.screens.WelcomeScreen
import icu.emptycity.couple.ui.theme.AppTab
import icu.emptycity.couple.ui.theme.GlassBottomBar
import icu.emptycity.couple.ui.theme.GlassCard
import icu.emptycity.couple.ui.theme.LiquidBackground
import icu.emptycity.couple.ui.theme.LoadingView
import icu.emptycity.couple.ui.theme.LocalAppTheme
import icu.emptycity.couple.ui.theme.NavGlyphType
import icu.emptycity.couple.ui.theme.SolidSurface
import kotlinx.coroutines.delay

@Composable
fun AppRoot(
    viewModel: AppViewModel,
    deepLinkCode: String?,
    onDeepLinkConsumed: () -> Unit
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val spec = LocalAppTheme.current
    var toastMessage by remember { mutableStateOf<String?>(null) }
    var joinCode by rememberSaveable { mutableStateOf<String?>(null) }
    var splashShown by rememberSaveable { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        viewModel.events.collect { message ->
            toastMessage = message
            delay(2600)
            if (toastMessage == message) toastMessage = null
        }
    }

    LaunchedEffect(deepLinkCode) {
        if (!deepLinkCode.isNullOrBlank()) {
            viewModel.loadPublicWelcome(deepLinkCode)
        }
    }

    BackHandler(enabled = deepLinkCode != null) {
        onDeepLinkConsumed()
    }

    Box(modifier = Modifier.fillMaxSize()) {
        LiquidBackground()

        when {
            deepLinkCode != null -> {
                WelcomeScreen(
                    viewModel = viewModel,
                    state = state,
                    code = deepLinkCode,
                    isLoggedIn = state.session != null,
                    onDismiss = onDeepLinkConsumed,
                    onJoin = { code ->
                        joinCode = code
                        onDeepLinkConsumed()
                    }
                )
            }

            state.phase == SessionPhase.LOADING -> BootScreen()

            state.phase == SessionPhase.LOGGED_OUT -> {
                AuthScreen(
                    viewModel = viewModel,
                    state = state,
                    initialJoinCode = joinCode
                )
            }

            else -> {
                MainShell(viewModel = viewModel, state = state)
            }
        }

        if (!splashShown) {
            LaunchSplash(
                animated = spec.settings.motion,
                onFinished = { splashShown = true }
            )
        }

        toastMessage?.let { message ->
            SolidSurface(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(bottom = 100.dp, start = 24.dp, end = 24.dp),
                shape = RoundedCornerShape(18.dp)
            ) {
                Text(
                    text = message,
                    color = spec.ink,
                    fontSize = 12.sp,
                    modifier = Modifier.padding(horizontal = 17.dp, vertical = 12.dp)
                )
            }
        }
    }
}

@Composable
private fun BootScreen() {
    val spec = LocalAppTheme.current
    Box(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding(),
        contentAlignment = Alignment.Center
    ) {
        GlassCard(
            modifier = Modifier.padding(horizontal = 38.dp),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(26.dp)
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("💗", fontSize = 38.sp)
                Text(
                    text = "小宇宙",
                    color = spec.ink,
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 30.sp,
                    modifier = Modifier.padding(top = 8.dp)
                )
                Text(
                    text = "只属于你们两个人的私密空间",
                    color = spec.muted,
                    fontSize = 11.sp,
                    modifier = Modifier.padding(top = 4.dp)
                )
                LoadingView(message = "正在验证登录状态…")
            }
        }
    }
}

@Composable
private fun MainShell(
    viewModel: AppViewModel,
    state: AppUiState
) {
    val tabs = remember {
        listOf(
            AppTab(MainTab.HOME.id, "首页", NavGlyphType.HOME),
            AppTab(MainTab.ALBUM.id, "相册", NavGlyphType.ALBUM),
            AppTab(MainTab.DATES.id, "纪念日", NavGlyphType.DATES),
            AppTab(MainTab.HEART.id, "心语", NavGlyphType.NOTES),
            AppTab(MainTab.SETTINGS.id, "我的", NavGlyphType.ME)
        )
    }

    BackHandler(enabled = state.tab != MainTab.HOME) {
        viewModel.selectTab(MainTab.HOME)
    }

    Box(modifier = Modifier.fillMaxSize()) {
        AnimatedContent(
            targetState = state.tab,
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding(),
            transitionSpec = {
                fadeIn(tween(220)) togetherWith fadeOut(tween(160))
            },
            label = "main-tab"
        ) { tab ->
            when (tab) {
                MainTab.HOME -> HomeScreen(viewModel = viewModel, state = state)
                MainTab.ALBUM -> AlbumScreen(viewModel = viewModel, state = state)
                MainTab.DATES -> DatesScreen(viewModel = viewModel, state = state)
                MainTab.HEART -> HeartScreen(viewModel = viewModel, state = state)
                MainTab.SETTINGS -> SettingsScreen(viewModel = viewModel, state = state)
            }
        }

        GlassBottomBar(
            tabs = tabs,
            current = state.tab.id,
            onSelect = { id ->
                val target = MainTab.entries.firstOrNull { it.id == id } ?: MainTab.HOME
                viewModel.selectTab(target)
            },
            modifier = Modifier.align(Alignment.BottomCenter)
        )
    }
}
