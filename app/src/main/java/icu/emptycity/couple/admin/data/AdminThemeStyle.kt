package icu.emptycity.couple.admin.data

enum class AdminThemeStyle(
    val key: String,
    val label: String,
    val description: String
) {
    DARK("dark", "深空控制台", "深色玻璃 + 青紫极光"),
    MIST("mist", "晨雾玻璃", "浅色玻璃 + 玫瑰与蓝"),
    PAPER("paper", "纸张极简", "米白纸张 + 橙色强调");

    companion object {
        fun fromKey(key: String?): AdminThemeStyle =
            entries.firstOrNull { it.key == key } ?: DARK
    }
}
