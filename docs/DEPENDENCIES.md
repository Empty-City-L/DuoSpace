# 依赖说明（DEPENDENCIES）

> 最后更新：2026-10-22 03:15（北京时间）  
> 原则：只写实际声明/使用的依赖；标注“已声明但未使用”，避免误判功能已实现。

---

## 1. 构建工具链

| 组件 | 版本 | 用途 | 状态 |
| --- | --- | --- | --- |
| JDK | 21.0.12.1 LTS | 运行 Gradle/编译器 | 本机实际；Kotlin jvmTarget 17 |
| Gradle | 8.13 | wrapper 构建 | 实际使用 |
| Android Gradle Plugin | 8.13.2 | Android 构建 | 实际使用 |
| Kotlin | 2.2.10 | Kotlin 编译 | 实际使用 |
| Compose Compiler Gradle Plugin | 2.2.10 | Compose 编译 | 实际使用 |
| Android SDK Platform | 36 | compileSdk/targetSdk | 实际使用 |
| Android Build Tools | 35.0.0 / 36.0.0 | 打包/检查 | 本机已安装 |

> AGP 8.13.2 的插件 marker 本机缓存不全；首次构建需联网，详见 `TROUBLESHOOTING.md` T-001。

---

## 2. 应用依赖（`app/build.gradle.kts`）

| 依赖 | 声明版本 | 用途 | 当前是否使用 |
| --- | --- | --- | --- |
| `androidx.compose:compose-bom` | 2026.06.01 | 统一 Compose 版本 | ✅ |
| `androidx.compose.ui:ui` | 由 BOM 管理（本机缓存 1.11.4） | Compose UI | ✅（占位屏） |
| `androidx.compose.ui:ui-graphics` | 由 BOM 管理 | 图形/画刷/颜色 | ✅（占位屏） |
| `androidx.compose.ui:ui-tooling-preview` | 由 BOM 管理 | @Preview | 已声明 |
| `androidx.compose.material3:material3` | 由 BOM 管理（本机缓存 1.4.0） | Material3 组件/主题 | ✅（主题） |
| `androidx.activity:activity-compose` | 1.9.0 | `setContent`/Activity | ✅ |
| `androidx.lifecycle:lifecycle-viewmodel-compose` | 2.9.4 | ViewModel + Compose | 已声明，未使用 |
| `androidx.lifecycle:lifecycle-runtime-compose` | 2.9.4 | 生命周期感知状态收集 | 已声明，未使用 |
| `org.jetbrains.kotlinx:kotlinx-coroutines-android` | 1.9.0 | 协程 | 已声明，未使用 |
| `com.squareup.okhttp3:okhttp` | 4.12.0 | 网络（计划 CookieJar） | 已声明，未使用 |
| `io.coil-kt:coil-compose` | 2.7.0 | 图片加载（计划带 Cookie） | 已声明，未使用 |
| `androidx.compose.ui:ui-tooling` | 由 BOM 管理 | Debug 预览工具 | ✅ debug 依赖 |

### 重要说明

- **OkHttp/Coil/Lifecycle ViewModel/Coroutines 目前只是声明，源码没有调用。** 不要因为依赖存在就认为登录/网络/图片已实现。
- 没有使用：Retrofit、Room、Hilt/Koin、Navigation Compose、Haze/第三方液态玻璃库、WorkManager、Firebase/Push SDK。
- 液态玻璃计划用 Compose 自绘 + 背景模糊实现；是否引入 Haze 等库，等 A/B 选定后评估，当前未引入。

---

## 3. 版本选择理由

| 选择 | 原因 |
| --- | --- |
| Compose BOM 2026.06.01 | 本机已有缓存，版本组合可构建；避免逐个指定 Compose 版本 |
| Kotlin 2.2.10 | 与 Compose compiler plugin 2.2.10 配套；本机缓存 |
| AGP 8.13.2 + Gradle 8.13 | 本机已有构建链；其他项目验证可用 |
| OkHttp 4.12.0 | 稳定、支持 CookieJar；本机缓存 |
| Coil 2.7.0 | 轻量 Compose 图片加载；可与 OkHttp 共享 Cookie |
| minSdk 31 | 用户选择 Android 12+，为了真实模糊 |

---

## 4. 依赖更新策略

- 首版不追新；优先稳定、可缓存、与现有 Compose 兼容。
- 升级前：
  1. 查 release notes；
  2. 在分支/本地构建；
  3. 跑 `assembleDebug` + 真机冒烟；
  4. 更新本文件、`BUILD_LOG.md`。
- 不要为了“有新版本”而升级（lint 已提示 coroutines/OkHttp 有新版本，但当前不阻塞）。
- 不要把依赖版本写死在多个地方；Compose 用 BOM，其他在 `app/build.gradle.kts` 单点维护。

---

## 5. 缓存与离线

- 本机 `~/.gradle/caches` 已有大部分依赖；首次构建/换机需要网络。
- 离线构建要求 AGP 插件 marker 与所有依赖都在缓存；否则用联网。
- 不要把 `~/.gradle` 或 `local.properties` 复制进仓库。

---

## 6. 敏感信息

本文件不包含、也不应包含：

- keystore/密码/别名；
- API token、Cookie、邀请码、站点创建码；
- SSH key、服务器密码；
- 账号密码。

依赖本身不是秘密；构建产物中的 debug 签名也不可用于正式发布。
