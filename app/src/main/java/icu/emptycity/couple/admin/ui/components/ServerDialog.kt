package icu.emptycity.couple.admin.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.material3.Text
import icu.emptycity.couple.admin.data.normalizeServer
import icu.emptycity.couple.admin.ui.theme.AdminTheme

@Composable
fun ServerDialog(
    current: String,
    onDismiss: () -> Unit,
    onSave: (String) -> Unit
) {
    var value by remember { mutableStateOf(current) }
    var error by remember { mutableStateOf<String?>(null) }

    AdminDialog(
        title = "服务器地址",
        confirmText = "保存",
        onDismiss = onDismiss,
        onConfirm = {
            val normalized = normalizeServer(value)
            if (normalized == null) {
                error = "地址格式不对，例如 https://love.emptycity.icu"
            } else {
                onSave(normalized)
            }
        }
    ) {
        FieldLabel("后台地址")
        AdminTextField(
            value = value,
            onValueChange = {
                value = it
                error = null
            },
            placeholder = "https://love.emptycity.icu",
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Done)
        )
        if (error != null) {
            Text(error.orEmpty(), color = AdminTheme.colors.red, fontSize = 11.sp)
        }
        UsageNote("支持 http / https。切换服务器会清除当前后台登录状态，需要重新输入后台密码。")
    }
}

@Composable
fun ServerRow(current: String, onClick: () -> Unit) {
    Column(Modifier.fillMaxWidth().clickable { onClick() }) {
        Text("服务器", color = AdminTheme.colors.muted, fontSize = 11.sp)
        Spacer(Modifier.height(7.dp))
        androidx.compose.foundation.layout.Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                current,
                color = AdminTheme.colors.textSoft,
                fontSize = 13.sp,
                fontFamily = FontFamily.Monospace
            )
            Text("可修改 ›", color = AdminTheme.colors.muted2, fontSize = 10.sp)
        }
    }
}
