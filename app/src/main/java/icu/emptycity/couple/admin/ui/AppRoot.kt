package icu.emptycity.couple.admin.ui

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import icu.emptycity.couple.admin.ui.icons.AdminIcons
import icu.emptycity.couple.admin.ui.screens.DevicesScreen
import icu.emptycity.couple.admin.ui.screens.LoginScreen
import icu.emptycity.couple.admin.ui.screens.LettersScreen
import icu.emptycity.couple.admin.ui.screens.LogsScreen
import icu.emptycity.couple.admin.ui.screens.NoPasswordScreen
import icu.emptycity.couple.admin.ui.screens.OverviewScreen
import icu.emptycity.couple.admin.ui.screens.SettingsScreen
import icu.emptycity.couple.admin.ui.screens.SpaceScreen
import icu.emptycity.couple.admin.ui.screens.SplashScreen
import icu.emptycity.couple.admin.ui.theme.AdminBackdrop
import icu.emptycity.couple.admin.ui.theme.AdminTheme
import icu.emptycity.couple.admin.ui.theme.DuoAdminTheme

@Composable
fun AdminApp(vm: AdminViewModel = viewModel()) {
    DuoAdminTheme(style = vm.themeStyle) {
        AdminBackdrop {
            val context = LocalContext.current
            LaunchedEffect(vm) {
                vm.messages.collect { message ->
                    Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
                }
            }
            when (vm.gate) {
                AdminGate.LOADING -> SplashScreen()
                AdminGate.LOGIN -> LoginScreen(vm)
                AdminGate.NO_PASSWORD -> NoPasswordScreen(vm)
                AdminGate.READY -> Dashboard(vm)
            }
        }
    }
}

@Composable
private fun Dashboard(vm: AdminViewModel) {
    Scaffold(
        modifier = Modifier.fillMaxSize(),
        containerColor = Color.Transparent,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = { AdminBottomBar(vm.tab, vm::selectTab) }
    ) { innerPadding ->
        Box(
            Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .statusBarsPadding()
                .imePadding()
        ) {
            when (vm.tab) {
                AdminTab.OVERVIEW -> OverviewScreen(vm)
                AdminTab.LOGS -> LogsScreen(vm)
                AdminTab.DEVICES -> DevicesScreen(vm)
                AdminTab.LETTERS -> LettersScreen(vm)
                AdminTab.SPACE -> SpaceScreen(vm)
                AdminTab.SETTINGS -> SettingsScreen(vm)
            }
        }
    }
}

private data class NavEntry(val tab: AdminTab, val icon: ImageVector)

@Composable
private fun AdminBottomBar(current: AdminTab, onSelect: (AdminTab) -> Unit) {
    val entries = listOf(
        NavEntry(AdminTab.OVERVIEW, AdminIcons.Home),
        NavEntry(AdminTab.LOGS, AdminIcons.Logs),
        NavEntry(AdminTab.DEVICES, AdminIcons.Devices),
        NavEntry(AdminTab.LETTERS, AdminIcons.Mail),
        NavEntry(AdminTab.SPACE, AdminIcons.Users),
        NavEntry(AdminTab.SETTINGS, Icons.Outlined.Settings)
    )
    val shape = AdminTheme.shape.nav
    Box(
        Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = AdminTheme.shape.navInset, vertical = AdminTheme.shape.navVertical)
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .height(AdminTheme.shape.navHeight)
                .shadow(
                    elevation = AdminTheme.shape.navShadow,
                    shape = shape,
                    ambientColor = AdminTheme.colors.navShadowColor,
                    spotColor = AdminTheme.colors.navShadowColor
                )
                .clip(shape)
                .background(Brush.verticalGradient(AdminTheme.colors.navGradient))
                .border(1.dp, AdminTheme.colors.navBorder, shape)
                .padding(horizontal = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            entries.forEach { entry ->
                val selected = entry.tab == current
                Column(
                    Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(AdminTheme.shape.control)
                        .clickable(role = Role.Button) { onSelect(entry.tab) },
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Icon(
                        imageVector = entry.icon,
                        contentDescription = entry.tab.label,
                        tint = if (selected) AdminTheme.colors.accentStrong else AdminTheme.colors.muted,
                        modifier = Modifier.size(21.dp)
                    )
                    Spacer(Modifier.height(3.dp))
                    Text(
                        entry.tab.label,
                        color = if (selected) AdminTheme.colors.accentStrong else AdminTheme.colors.muted,
                        fontSize = 9.sp,
                        fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal
                    )
                    Spacer(Modifier.height(2.dp))
                    Box(
                        Modifier
                            .size(4.dp)
                            .clip(CircleShape)
                            .background(if (selected) AdminTheme.colors.accentStrong else Color.Transparent)
                    )
                }
            }
        }
    }
}
