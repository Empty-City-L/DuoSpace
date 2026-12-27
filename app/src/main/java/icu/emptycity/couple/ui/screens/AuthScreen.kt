package icu.emptycity.couple.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.ui.AppUiState
import icu.emptycity.couple.ui.AppViewModel
import icu.emptycity.couple.ui.theme.AppSwitchRow
import icu.emptycity.couple.ui.theme.AppTag
import icu.emptycity.couple.ui.theme.AppTextField
import icu.emptycity.couple.ui.theme.GlassCard
import icu.emptycity.couple.ui.theme.LocalAppTheme
import icu.emptycity.couple.ui.theme.PrimaryButton
import icu.emptycity.couple.ui.theme.SecondaryButton
import icu.emptycity.couple.ui.components.DateField
import icu.emptycity.couple.ui.components.FormError
import icu.emptycity.couple.util.AppTime

private enum class AuthMode(val label: String) {
    LOGIN("登录"),
    CREATE("创建空间"),
    JOIN("邀请码加入")
}

@Composable
fun AuthScreen(
    viewModel: AppViewModel,
    state: AppUiState,
    initialJoinCode: String?
) {
    val spec = LocalAppTheme.current
    var mode by rememberSaveable { mutableStateOf(AuthMode.LOGIN) }
    var username by rememberSaveable { mutableStateOf(viewModel.lastUsername) }
    var password by rememberSaveable { mutableStateOf("") }
    var remember by rememberSaveable { mutableStateOf(true) }
    var nickname by rememberSaveable { mutableStateOf("") }
    var spaceName by rememberSaveable { mutableStateOf("") }
    var startDate by rememberSaveable { mutableStateOf(AppTime.todayString()) }
    var siteCode by rememberSaveable { mutableStateOf("") }
    var inviteCode by rememberSaveable { mutableStateOf("") }
    var twoFactorCode by rememberSaveable { mutableStateOf("") }

    LaunchedEffect(initialJoinCode) {
        if (!initialJoinCode.isNullOrBlank()) {
            inviteCode = initialJoinCode.uppercase()
            mode = AuthMode.JOIN
        }
    }

    val config = state.authConfig
    val createAllowed = config == null || config.createAllowed
    val createNeedsCode = config?.createNeedsCode == true

    Box(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 22.dp),
        contentAlignment = Alignment.TopCenter
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = 520.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .padding(end = 8.dp)
                ) {
                    Text("💗", fontSize = 25.sp)
                }
                Text(
                    text = "OUR LITTLE UNIVERSE",
                    color = spec.accent.deep,
                    fontSize = 9.sp,
                    letterSpacing = 2.sp,
                    fontWeight = FontWeight.Bold
                )
            }

            Text(
                text = "只属于\n我们两个人的\n小宇宙",
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 18.dp),
                style = TextStyle(
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 38.sp,
                    lineHeight = 46.sp,
                    letterSpacing = (-0.5).sp,
                    brush = Brush.linearGradient(spec.accent.gradient)
                )
            )
            Text(
                text = "在一起的每一天、看过的每一场日落、没说出口的小情绪，和想一起完成的小事——都收在这里。",
                color = spec.inkSoft,
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp)
            )

            Spacer(Modifier.height(24.dp))

            if (state.challenge != null) {
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    contentPadding = androidx.compose.foundation.layout.PaddingValues(22.dp)
                ) {
                    Text(
                        text = "两步验证",
                        color = spec.ink,
                        style = MaterialTheme.typography.headlineMedium
                    )
                    Text(
                        text = "请输入验证器里的 6 位动态码",
                        color = spec.muted,
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(top = 5.dp)
                    )
                    AppTextField(
                        value = twoFactorCode,
                        onValueChange = { twoFactorCode = it.filter(Char::isDigit).take(6) },
                        label = "动态码",
                        placeholder = "000000",
                        keyboardType = KeyboardType.NumberPassword,
                        imeAction = ImeAction.Done,
                        modifier = Modifier.padding(top = 16.dp)
                    )
                    FormError(state.authError)
                    PrimaryButton(
                        text = "完成登录",
                        onClick = { viewModel.loginTwoFactor(twoFactorCode, remember) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 18.dp),
                        enabled = twoFactorCode.length == 6,
                        loading = state.authLoading
                    )
                    SecondaryButton(
                        text = "返回登录",
                        onClick = {
                            twoFactorCode = ""
                            viewModel.cancelTwoFactor()
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 8.dp)
                    )
                }
                return@Column
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                AppTag(
                    text = AuthMode.LOGIN.label,
                    selected = mode == AuthMode.LOGIN,
                    onClick = { mode = AuthMode.LOGIN }
                )
                if (createAllowed) {
                    AppTag(
                        text = AuthMode.CREATE.label,
                        selected = mode == AuthMode.CREATE,
                        onClick = { mode = AuthMode.CREATE }
                    )
                }
                AppTag(
                    text = AuthMode.JOIN.label,
                    selected = mode == AuthMode.JOIN,
                    onClick = { mode = AuthMode.JOIN }
                )
            }

            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                contentPadding = androidx.compose.foundation.layout.PaddingValues(22.dp)
            ) {
                when (mode) {
                    AuthMode.LOGIN -> {
                        Text(
                            text = "欢迎回来",
                            color = spec.ink,
                            style = MaterialTheme.typography.headlineMedium
                        )
                        Text(
                            text = "登录后继续你们的小宇宙",
                            color = spec.muted,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(top = 4.dp)
                        )
                        AppTextField(
                            value = username,
                            onValueChange = { username = it },
                            label = "用户名",
                            placeholder = "你的用户名",
                            keyboardType = KeyboardType.Text,
                            modifier = Modifier.padding(top = 16.dp)
                        )
                        AppTextField(
                            value = password,
                            onValueChange = { password = it },
                            label = "密码",
                            placeholder = "你的密码",
                            password = true,
                            keyboardType = KeyboardType.Password,
                            imeAction = ImeAction.Done,
                            modifier = Modifier.padding(top = 10.dp)
                        )
                        AppSwitchRow(
                            title = "记住我，下次自动登录",
                            checked = remember,
                            onCheckedChange = { remember = it },
                            modifier = Modifier.padding(top = 12.dp)
                        )
                        FormError(state.authError)
                        PrimaryButton(
                            text = "回到我们的小宇宙",
                            onClick = { viewModel.login(username, password, remember) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 16.dp),
                            enabled = username.isNotBlank() && password.isNotBlank(),
                            loading = state.authLoading
                        )
                        if (config?.registrationMode == "closed") {
                            Text(
                                text = "当前只允许用邀请码加入已有空间。",
                                color = spec.muted,
                                style = MaterialTheme.typography.bodySmall,
                                modifier = Modifier.padding(top = 12.dp)
                            )
                        }
                    }

                    AuthMode.CREATE -> {
                        Text(
                            text = "创建我们的空间",
                            color = spec.ink,
                            style = MaterialTheme.typography.headlineMedium
                        )
                        Text(
                            text = "先创建，再把邀请码发给 TA",
                            color = spec.muted,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(top = 4.dp)
                        )
                        AppTextField(
                            value = nickname,
                            onValueChange = { nickname = it.take(16) },
                            label = "昵称",
                            placeholder = "对方看到的名字",
                            modifier = Modifier.padding(top = 16.dp)
                        )
                        AppTextField(
                            value = username,
                            onValueChange = { username = it.take(24) },
                            label = "用户名",
                            placeholder = "2–24 位中英文/数字/下划线",
                            modifier = Modifier.padding(top = 10.dp)
                        )
                        AppTextField(
                            value = password,
                            onValueChange = { password = it },
                            label = "密码",
                            placeholder = "至少 6 位",
                            password = true,
                            keyboardType = KeyboardType.Password,
                            modifier = Modifier.padding(top = 10.dp)
                        )
                        AppTextField(
                            value = spaceName,
                            onValueChange = { spaceName = it.take(30) },
                            label = "空间名字",
                            placeholder = "首页显示的名字",
                            modifier = Modifier.padding(top = 10.dp)
                        )
                        DateField(
                            value = startDate,
                            onChange = { startDate = it },
                            label = "在一起的日子",
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 10.dp)
                        )
                        if (createNeedsCode) {
                            AppTextField(
                                value = siteCode,
                                onValueChange = { siteCode = it.uppercase().take(16) },
                                label = "站点创建码",
                                placeholder = "向站长获取",
                                modifier = Modifier.padding(top = 10.dp)
                            )
                        }
                        AppSwitchRow(
                            title = "记住我，下次自动登录",
                            checked = remember,
                            onCheckedChange = { remember = it },
                            modifier = Modifier.padding(top = 12.dp)
                        )
                        FormError(state.authError)
                        PrimaryButton(
                            text = "创建我们的空间",
                            onClick = {
                                viewModel.register(
                                    username = username,
                                    password = password,
                                    nickname = nickname,
                                    inviteCode = null,
                                    spaceName = spaceName,
                                    startDate = startDate,
                                    siteCode = siteCode,
                                    remember = remember
                                )
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 16.dp),
                            enabled = nickname.isNotBlank() &&
                                username.isNotBlank() &&
                                password.isNotBlank(),
                            loading = state.authLoading
                        )
                    }

                    AuthMode.JOIN -> {
                        Text(
                            text = "用邀请码加入",
                            color = spec.ink,
                            style = MaterialTheme.typography.headlineMedium
                        )
                        Text(
                            text = "让 TA 在“我的”里找到 6 位邀请码",
                            color = spec.muted,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(top = 4.dp)
                        )
                        AppTextField(
                            value = inviteCode,
                            onValueChange = { inviteCode = it.uppercase().filter(Char::isLetterOrDigit).take(12) },
                            label = "邀请码",
                            placeholder = "6 位字母数字",
                            modifier = Modifier.padding(top = 16.dp)
                        )
                        AppTextField(
                            value = nickname,
                            onValueChange = { nickname = it.take(16) },
                            label = "昵称",
                            placeholder = "对方看到的名字",
                            modifier = Modifier.padding(top = 10.dp)
                        )
                        AppTextField(
                            value = username,
                            onValueChange = { username = it.take(24) },
                            label = "用户名",
                            placeholder = "2–24 位中英文/数字/下划线",
                            modifier = Modifier.padding(top = 10.dp)
                        )
                        AppTextField(
                            value = password,
                            onValueChange = { password = it },
                            label = "密码",
                            placeholder = "至少 6 位",
                            password = true,
                            keyboardType = KeyboardType.Password,
                            modifier = Modifier.padding(top = 10.dp)
                        )
                        AppSwitchRow(
                            title = "记住我，下次自动登录",
                            checked = remember,
                            onCheckedChange = { remember = it },
                            modifier = Modifier.padding(top = 12.dp)
                        )
                        FormError(state.authError)
                        PrimaryButton(
                            text = "推门进入",
                            onClick = {
                                viewModel.register(
                                    username = username,
                                    password = password,
                                    nickname = nickname,
                                    inviteCode = inviteCode,
                                    spaceName = null,
                                    startDate = null,
                                    siteCode = null,
                                    remember = remember
                                )
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 16.dp),
                            enabled = inviteCode.isNotBlank() &&
                                nickname.isNotBlank() &&
                                username.isNotBlank() &&
                                password.isNotBlank(),
                            loading = state.authLoading
                        )
                    }
                }
            }

            if (config == null) {
                SecondaryButton(
                    text = "重新获取注册配置",
                    onClick = { viewModel.refreshAuthConfig() },
                    modifier = Modifier.padding(top = 12.dp)
                )
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 16.dp),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                androidx.compose.material3.Icon(
                    imageVector = Icons.Outlined.Lock,
                    contentDescription = null,
                    tint = spec.muted2,
                    modifier = Modifier
                        .padding(end = 5.dp)
                        .height(12.dp)
                )
                Text(
                    text = "只属于你们的私密空间，只有你们两个人能打开",
                    color = spec.muted2,
                    style = MaterialTheme.typography.labelSmall,
                    textAlign = TextAlign.Center
                )
            }
            Spacer(Modifier.height(10.dp))
        }
    }
}
