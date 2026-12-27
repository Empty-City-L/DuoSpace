package icu.emptycity.couple.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import icu.emptycity.couple.data.LetterItem
import icu.emptycity.couple.ui.AppViewModel
import icu.emptycity.couple.ui.theme.LocalAppTheme
import icu.emptycity.couple.ui.theme.PrimaryButton
import icu.emptycity.couple.ui.theme.SecondaryButton
import icu.emptycity.couple.ui.theme.SolidCard
import kotlinx.coroutines.launch

private val LETTER_STYLES = listOf(
    "paper" to "粉色情书",
    "minimal" to "奶油笺",
    "night" to "夜空烫金",
    "rose" to "玫瑰情书",
    "cream2" to "奶油陶土",
    "starry" to "星夜密语",
    "peach" to "蜜桃甜心",
    "strawberry" to "草莓牛奶",
    "bunny" to "小兔信使"
)

@Composable
fun LettersScreen(
    viewModel: AppViewModel,
    onBack: () -> Unit
) {
    val spec = LocalAppTheme.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var letters by remember { mutableStateOf<List<LetterItem>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var composing by remember { mutableStateOf(false) }
    var style by remember { mutableStateOf("paper") }
    var toName by remember { mutableStateOf("") }
    var title by remember { mutableStateOf("") }
    var bodyText by remember { mutableStateOf("") }
    var sign by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }

    suspend fun reload() {
        loading = true
        runCatching { viewModel.fetchLetters() }
            .onSuccess { letters = it }
            .onFailure { message = it.message ?: "加载失败" }
        loading = false
    }

    LaunchedEffect(Unit) { reload() }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .imePadding(),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 14.dp, bottom = 40.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "← 返回",
                    color = spec.muted,
                    fontSize = 12.sp,
                    modifier = Modifier.clickable { onBack() }
                )
                Spacer(Modifier.weight(1f))
                Text(
                    text = "信封",
                    color = spec.ink,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.SemiBold,
                    letterSpacing = 2.sp
                )
            }
            Text(
                text = "写一封信，生成链接发给 TA；对方点开就是拆信封。",
                color = spec.muted,
                fontSize = 11.sp,
                modifier = Modifier.padding(top = 6.dp)
            )
        }

        item {
            SolidCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = if (composing) "写一封新的" else "写一封",
                        color = spec.ink,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Spacer(Modifier.weight(1f))
                    Text(
                        text = if (composing) "收起" else "展开",
                        color = spec.muted,
                        fontSize = 12.sp,
                        modifier = Modifier.clickable { composing = !composing }
                    )
                }

                if (composing) {
                    Spacer(Modifier.height(12.dp))
                    Text("样式", color = spec.muted, fontSize = 11.sp)
                    Spacer(Modifier.height(6.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        LETTER_STYLES.chunked(3).forEach { row ->
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                row.forEach { (key, label) ->
                                    val on = key == style
                                    Text(
                                        text = label,
                                        color = if (on) spec.ink else spec.muted,
                                        fontSize = 11.sp,
                                        modifier = Modifier
                                            .background(
                                                color = if (on) spec.accent.primary.copy(alpha = 0.18f) else spec.contentSurface,
                                                shape = RoundedCornerShape(999.dp)
                                            )
                                            .clickable { style = key }
                                            .padding(horizontal = 10.dp, vertical = 6.dp)
                                    )
                                }
                            }
                        }
                    }

                    Spacer(Modifier.height(12.dp))
                    Field("收件人（可留空）", toName) { toName = it }
                    Field("标题", title) { title = it }
                    Field("正文（换行分段）", bodyText, minLines = 5) { bodyText = it }
                    Field("落款（可留空）", sign) { sign = it }

                    Spacer(Modifier.height(12.dp))
                    PrimaryButton(
                        text = if (busy) "生成中…" else "生成链接",
                        loading = busy,
                        onClick = {
                            if (busy) return@PrimaryButton
                            if (title.isBlank() || bodyText.isBlank()) {
                                message = "标题和正文都要写"
                                return@PrimaryButton
                            }
                            busy = true
                            scope.launch {
                                runCatching {
                                    viewModel.submitLetter(
                                        style = style,
                                        toName = toName,
                                        title = title,
                                        body = bodyText,
                                        sign = sign
                                    )
                                }.onSuccess { created ->
                                    letters = listOf(created) + letters
                                    copyToClipboard(context, created.url)
                                    message = "信封已生成，链接已复制"
                                    title = ""
                                    bodyText = ""
                                    composing = false
                                }.onFailure {
                                    message = it.message ?: "生成失败"
                                }
                                busy = false
                            }
                        }
                    )
                }

                if (message.isNotBlank()) {
                    Text(
                        text = message,
                        color = spec.muted,
                        fontSize = 11.sp,
                        modifier = Modifier.padding(top = 10.dp)
                    )
                }
            }
        }

        if (loading) {
            item {
                Text("正在加载…", color = spec.muted, fontSize = 11.sp)
            }
        } else if (letters.isEmpty()) {
            item {
                Text("还没有信封。", color = spec.muted, fontSize = 11.sp)
            }
        }

        items(letters) { letter ->
            SolidCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(14.dp)) {
                Text(
                    text = letter.title,
                    color = spec.ink,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = buildString {
                        append(LETTER_STYLES.firstOrNull { it.first == letter.style }?.second ?: letter.style)
                        if (letter.openedAt.isNotBlank()) append(" · 已读 ${letter.openedCount} 次") else append(" · 未读")
                    },
                    color = spec.muted,
                    fontSize = 11.sp,
                    modifier = Modifier.padding(top = 4.dp)
                )
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.padding(top = 10.dp)
                ) {
                    SecondaryButton(text = "复制链接", onClick = { copyToClipboard(context, letter.url) })
                    SecondaryButton(text = "打开", onClick = { openUrl(context, letter.url) })
                    SecondaryButton(
                        text = "收回",
                        onClick = {
                            scope.launch {
                                runCatching { viewModel.removeLetter(letter.id) }
                                    .onSuccess { letters = letters.filter { it.id != letter.id } }
                                    .onFailure { message = it.message ?: "收回失败" }
                            }
                        }
                    )
                }
            }
        }
    }
}

@Composable
private fun Field(label: String, value: String, minLines: Int = 1, onChange: (String) -> Unit) {
    val spec = LocalAppTheme.current
    OutlinedTextField(
        value = value,
        onValueChange = onChange,
        label = { Text(label, fontSize = 11.sp) },
        singleLine = minLines == 1,
        minLines = minLines,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.None),
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 8.dp)
    )
}

private fun copyToClipboard(context: Context, text: String) {
    val manager = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    manager.setPrimaryClip(ClipData.newPlainText("信封链接", text))
}

private fun openUrl(context: Context, url: String) {
    runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
}
