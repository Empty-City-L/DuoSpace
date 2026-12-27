package icu.emptycity.couple.admin.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.admin.ui.AdminViewModel
import icu.emptycity.couple.admin.ui.components.AvatarBadge
import icu.emptycity.couple.admin.ui.components.BrandMark
import icu.emptycity.couple.admin.ui.components.GlassCard
import icu.emptycity.couple.admin.ui.components.PrimaryButton
import icu.emptycity.couple.admin.ui.components.SecondaryButton
import icu.emptycity.couple.admin.ui.components.ServerDialog
import icu.emptycity.couple.admin.ui.components.ServerRow
import icu.emptycity.couple.admin.ui.components.UsageNote
import icu.emptycity.couple.admin.ui.theme.AdminTheme

@Composable
fun NoPasswordScreen(vm: AdminViewModel) {
    var showServer by remember { mutableStateOf(false) }

    Column(
        Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 22.dp)
    ) {
        Spacer(Modifier.height(28.dp))
        BrandMark(56.dp)
        Spacer(Modifier.height(22.dp))
        Text(
            "还没有设置后台密码",
            color = AdminTheme.colors.text,
            fontSize = 26.sp,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = (-0.4).sp,
            fontFamily = AdminTheme.colors.headingFont
        )
        Spacer(Modifier.height(8.dp))
        Text(
            "后台密码独立于前台账号，需要先用前台管理员账号在网页端设置一次。",
            color = AdminTheme.colors.muted,
            fontSize = 13.sp,
            lineHeight = 21.sp
        )
        Spacer(Modifier.height(24.dp))

        GlassCard(Modifier.fillMaxWidth(), padding = PaddingValues(18.dp)) {
            StepRow("1", "打开网页后台", "浏览器访问 ${vm.serverUrl}/admin")
            Spacer(Modifier.height(14.dp))
            StepRow("2", "设置后台密码", "用第一个注册的前台管理员账号登录，按页面提示设置")
            Spacer(Modifier.height(14.dp))
            StepRow("3", "回到 App 重试", "设置完成后点下面的「重新检测」")
            Spacer(Modifier.height(20.dp))
            PrimaryButton(text = "重新检测", onClick = vm::retryBoot)
            Spacer(Modifier.height(9.dp))
            SecondaryButton(
                text = "修改服务器",
                onClick = { showServer = true },
                modifier = Modifier.fillMaxWidth(),
                height = 42.dp
            )
        }

        Spacer(Modifier.height(24.dp))
        GlassCard(Modifier.fillMaxWidth(), padding = PaddingValues(16.dp)) {
            ServerRow(current = vm.serverUrl) { showServer = true }
            Spacer(Modifier.height(10.dp))
            UsageNote("如果网页后台也进不去，先确认服务器地址、前台账号和网络。")
        }
        Spacer(Modifier.height(32.dp))
    }

    if (showServer) {
        ServerDialog(
            current = vm.serverUrl,
            onDismiss = { showServer = false },
            onSave = {
                vm.changeServer(it)
                showServer = false
            }
        )
    }
}

@Composable
private fun StepRow(index: String, title: String, detail: String) {
    Row(verticalAlignment = Alignment.Top) {
        AvatarBadge(index, 26.dp)
        Spacer(Modifier.width(11.dp))
        Column(Modifier.weight(1f)) {
            Text(title, color = AdminTheme.colors.text, fontSize = 13.sp, fontWeight = FontWeight.Medium)
            Spacer(Modifier.height(3.dp))
            Text(detail, color = AdminTheme.colors.muted, fontSize = 11.sp, lineHeight = 17.sp)
        }
    }
}
