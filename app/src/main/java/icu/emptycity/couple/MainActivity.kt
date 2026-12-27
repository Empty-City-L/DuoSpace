package icu.emptycity.couple

import android.content.Intent
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.view.WindowCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import icu.emptycity.couple.ui.AppRoot
import icu.emptycity.couple.ui.AppViewModel
import icu.emptycity.couple.ui.theme.CoupleSpaceTheme
import java.util.Locale

class MainActivity : ComponentActivity() {
    private var deepLinkCode by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        deepLinkCode = parseDeepLink(intent)
        setContent {
            val viewModel: AppViewModel = viewModel()
            val settings by viewModel.themeSettings.collectAsStateWithLifecycle()
            LaunchedEffect(settings.darkBase) {
                val controller = WindowCompat.getInsetsController(window, window.decorView)
                controller.isAppearanceLightStatusBars = !settings.darkBase
                controller.isAppearanceLightNavigationBars = !settings.darkBase
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    window.isNavigationBarContrastEnforced = false
                }
            }
            CoupleSpaceTheme(settings) {
                AppRoot(
                    viewModel = viewModel,
                    deepLinkCode = deepLinkCode,
                    onDeepLinkConsumed = { deepLinkCode = null }
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        deepLinkCode = parseDeepLink(intent)
    }

    private fun parseDeepLink(intent: Intent?): String? {
        val data = intent?.data ?: return null
        if (data.scheme?.lowercase(Locale.ROOT) != "https") return null
        if (data.host?.lowercase(Locale.ROOT) != "love.emptycity.icu") return null
        val segments = data.pathSegments
        if (segments.size >= 2 && segments[0] == "for") {
            val code = segments[1].uppercase(Locale.ROOT)
            return code.takeIf { it.isNotBlank() }
        }
        return null
    }
}
