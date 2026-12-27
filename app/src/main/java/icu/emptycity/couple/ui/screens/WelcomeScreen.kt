package icu.emptycity.couple.ui.screens

import android.content.ClipData
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import icu.emptycity.couple.ui.AppUiState
import icu.emptycity.couple.ui.AppViewModel
import icu.emptycity.couple.ui.theme.ErrorState
import icu.emptycity.couple.ui.theme.GlassCard
import icu.emptycity.couple.ui.theme.GlassIconButton
import icu.emptycity.couple.ui.theme.LoadingView
import icu.emptycity.couple.ui.theme.LocalAppTheme
import icu.emptycity.couple.ui.theme.PrimaryButton
import icu.emptycity.couple.ui.theme.SecondaryButton
import icu.emptycity.couple.ui.theme.SolidSurface

@Composable
fun WelcomeScreen(
    viewModel: AppViewModel,
    state: AppUiState,
    code: String,
    isLoggedIn: Boolean,
    onDismiss: () -> Unit,
    onJoin: (String) -> Unit
) {
    val spec = LocalAppTheme.current
    val page = state.publicWelcome
    val clipboard = LocalClipboard.current

    Box(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .zIndex(2f)
                .padding(horizontal = 16.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("💗", fontSize = 22.sp)
            Text(
                text = "OUR LITTLE UNIVERSE",
                color = spec.accent.deep,
                fontSize = 8.5.sp,
                letterSpacing = 2.sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.padding(start = 7.dp)
            )
            Spacer(Modifier.weight(1f))
            GlassIconButton(
                icon = Icons.Outlined.Close,
                contentDescription = "关闭邀请页",
                onClick = onDismiss
            )
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Spacer(Modifier.height(24.dp))
            when {
                state.publicWelcomeLoading -> {
                    GlassCard(modifier = Modifier.fillMaxWidth()) {
                        LoadingView("正在打开这封信…")
                    }
                }
                state.publicWelcomeError != null -> {
                    ErrorState(
                        message = state.publicWelcomeError,
                        onRetry = { viewModel.loadPublicWelcome(code) }
                    )
                }
                page != null -> {
                    Text("💌", fontSize = 46.sp)
                    Text(
                        text = page.title.ifBlank { "写给我们的小宇宙" },
                        color = spec.ink,
                        fontFamily = FontFamily.Serif,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 28.sp,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(top = 12.dp)
                    )
                    Text(
                        text = "TO  ${page.to.ifBlank { "亲爱的" }}  ·  FROM  ${page.from.ifBlank { "我" }}",
                        color = spec.accent.deep,
                        fontSize = 9.sp,
                        letterSpacing = 1.4.sp,
                        modifier = Modifier.padding(top = 8.dp)
                    )

                    GlassCard(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 20.dp),
                        contentPadding = androidx.compose.foundation.layout.PaddingValues(22.dp)
                    ) {
                        Text(
                            text = page.spaceName.ifBlank { "我们的小宇宙" },
                            color = spec.ink,
                            style = MaterialTheme.typography.titleLarge
                        )
                        Text(
                            text = "已经一起走过 ${page.days} 天",
                            color = spec.muted,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(top = 3.dp)
                        )
                        SolidSurface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 14.dp),
                            shape = RoundedCornerShape(18.dp)
                        ) {
                            Text(
                                text = page.message.ifBlank { "有些话想当面说，所以先把门留给你。" },
                                color = spec.inkSoft,
                                style = MaterialTheme.typography.bodyMedium,
                                lineHeight = 24.sp,
                                modifier = Modifier.padding(16.dp)
                            )
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 14.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(spec.accent.primary.copy(alpha = 0.08f))
                                .border(
                                    1.dp,
                                    spec.accent.primary.copy(alpha = 0.3f),
                                    RoundedCornerShape(16.dp)
                                )
                                .padding(vertical = 12.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = "邀请码 ${page.inviteCode}",
                                    color = spec.accent.deep,
                                    fontFamily = FontFamily.Serif,
                                    fontSize = 17.sp,
                                    letterSpacing = 1.5.sp
                                )
                                Spacer(Modifier.width(10.dp))
                                Text(
                                    text = "复制",
                                    color = spec.accent.deep,
                                    fontSize = 10.sp,
                                    modifier = Modifier.clickable {
                                        clipboard.nativeClipboard.setPrimaryClip(
                                            ClipData.newPlainText("邀请码", page.inviteCode)
                                        )
                                        viewModel.notify("邀请码已复制")
                                    }
                                )
                            }
                        }
                        PrimaryButton(
                            text = if (isLoggedIn) "回到我们的小宇宙" else "推门进入",
                            onClick = {
                                if (isLoggedIn) onDismiss() else onJoin(page.inviteCode)
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 16.dp)
                        )
                        SecondaryButton(
                            text = "先不进去",
                            onClick = onDismiss,
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 8.dp)
                        )
                    }
                }
            }
            Spacer(Modifier.height(30.dp))
            Text(
                text = "只属于两个人的私密空间",
                color = spec.muted2,
                fontSize = 8.5.sp
            )
        }
    }
}
