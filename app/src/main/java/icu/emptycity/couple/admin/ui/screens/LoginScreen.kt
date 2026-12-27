package icu.emptycity.couple.admin.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.admin.ui.AdminViewModel
import icu.emptycity.couple.admin.ui.components.AdminTextField
import icu.emptycity.couple.admin.ui.components.BrandMark
import icu.emptycity.couple.admin.ui.components.FieldLabel
import icu.emptycity.couple.admin.ui.components.GlassCard
import icu.emptycity.couple.admin.ui.components.PrimaryButton
import icu.emptycity.couple.admin.ui.components.ServerDialog
import icu.emptycity.couple.admin.ui.components.ServerRow
import icu.emptycity.couple.admin.ui.theme.AdminTheme

@Composable
fun LoginScreen(vm: AdminViewModel) {
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var showServer by remember { mutableStateOf(false) }
    var localError by remember { mutableStateOf<String?>(null) }

    fun submit() {
        if (vm.loginBusy) return
        if (password.isBlank()) {
            localError = "请输入后台密码"
            return
        }
        localError = null
        vm.login(password)
    }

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
        BrandMark(62.dp)
        Spacer(Modifier.height(22.dp))
        Text(
            "小宇宙 · 后台",
            color = AdminTheme.colors.text,
            fontSize = 30.sp,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = (-0.6).sp,
            fontFamily = AdminTheme.colors.headingFont
        )
        Spacer(Modifier.height(8.dp))
        Text(
            "管理访问、设备与空间。\n后台密码独立于前台账号。",
            color = AdminTheme.colors.muted,
            fontSize = 13.sp,
            lineHeight = 21.sp
        )
        Spacer(Modifier.height(30.dp))

        GlassCard(Modifier.fillMaxWidth(), padding = PaddingValues(16.dp)) {
            ServerRow(current = vm.serverUrl) { showServer = true }
            Spacer(Modifier.height(16.dp))
            FieldLabel("后台密码")
            Spacer(Modifier.height(7.dp))
            AdminTextField(
                value = password,
                onValueChange = {
                    password = it
                    localError = null
                },
                placeholder = "输入后台密码",
                visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(
                    keyboardType = KeyboardType.Password,
                    imeAction = ImeAction.Done
                ),
                keyboardActions = KeyboardActions(onDone = { submit() }),
                trailingIcon = {
                    Text(
                        if (showPassword) "隐藏" else "显示",
                        color = AdminTheme.colors.accent,
                        fontSize = 11.sp,
                        modifier = Modifier
                            .padding(horizontal = 10.dp)
                            .clickable { showPassword = !showPassword }
                    )
                }
            )
            val error = localError ?: vm.loginError
            if (error != null) {
                Spacer(Modifier.height(9.dp))
                Text(error, color = AdminTheme.colors.red, fontSize = 11.sp)
            }
            Spacer(Modifier.height(14.dp))
            PrimaryButton(
                text = "进入后台",
                onClick = { submit() },
                loading = vm.loginBusy
            )
        }

        Spacer(Modifier.height(120.dp))
        Text(
            "登录与写操作都会记入后台日志\n仅管理员使用 · App 不保存后台密码",
            color = AdminTheme.colors.muted2,
            fontSize = 10.5.sp,
            lineHeight = 18.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(30.dp))
    }

    if (showServer) {
        ServerDialog(
            current = vm.serverUrl,
            onDismiss = { showServer = false },
            onSave = {
                vm.changeServer(it)
                showServer = false
                password = ""
            }
        )
    }
}

@Composable
fun SplashScreen() {
    Box(
        Modifier.fillMaxSize(),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            BrandMark(72.dp)
            Spacer(Modifier.height(20.dp))
            Text(
                "小宇宙 · 后台",
                color = AdminTheme.colors.text,
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold
            )
            Spacer(Modifier.height(18.dp))
            CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                color = AdminTheme.colors.accent,
                strokeWidth = 1.8.dp
            )
        }
    }
}
