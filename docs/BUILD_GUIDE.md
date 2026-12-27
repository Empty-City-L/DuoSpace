# 构建指南（BUILD GUIDE）

> 最后更新：2026-10-22 03:13（北京时间）  
> 适用工程：`C:\Users\foam\Desktop\ProjectsDuoSpace_App`  
> 当前构建结果：debug APK 已成功生成；详见 `BUILD_LOG.md`。

---

## 1. 环境要求

| 项 | 本机实际值 | 说明 |
| --- | --- | --- |
| OS | Windows 11（10.0.26200） | 路径含中文，已启用 `android.overridePathCheck` |
| JDK | 21.0.12.1 LTS | AGP 8.x 可用；Kotlin jvmTarget = 17 |
| Android SDK | `C:\Users\foam\AppData\Local\Android\Sdk` | 由 `local.properties` 指向，机器相关 |
| 已安装 platforms | android-33 / android-36 / android-37.0 | 本工程使用 compileSdk 36 |
| 已安装 build-tools | 30.0.3 / 35.0.0 / 36.0.0 | 36.0.0 可用 |
| Gradle | wrapper 8.13 | 无需全局安装 Gradle |
| AGP | 8.13.2 | 根 `build.gradle.kts` |
| Kotlin | 2.2.10 | Android + Compose compiler plugin |
| Compose BOM | 2026.06.01 | `app/build.gradle.kts` |
| 网络 | 首次解析依赖需要联网 | 本机可访问 Google Maven/Maven Central 时成功 |

> 如果换机器：安装 JDK 17+ 与 Android SDK platform 36/build-tools，复制工程后在 `local.properties` 填本机 SDK 路径。`local.properties` 不应提交。

---

## 2. 构建命令

在 Git Bash（本项目当前使用的 shell）：

```bash
cd "C:/Users/foam/Desktop/Projects/DuoSpace_App"
./gradlew assembleDebug --console=plain
```

在 PowerShell / CMD：

```powershell
cd "C:\Users\foam\Desktop\ProjectsDuoSpace_App"
.\gradlew.bat assembleDebug --console=plain
```

产物：

```
app\build\outputs\apk\debug\app-debug.apk
```

当前 APK 为 debug，版本 `0.1.0`（versionCode `1`），applicationId `icu.emptycity.couple`。

---

## 3. 常用任务

| 目的 | 命令 | 备注 |
| --- | --- | --- |
| 编译 debug APK | `./gradlew assembleDebug` | 当前已验证成功 |
| 编译 release APK | `./gradlew assembleRelease` | 未验证；未配置 release 签名 |
| 单元测试 | `./gradlew testDebugUnitTest` | 当前 NO-SOURCE（没有测试源码） |
| Lint | `./gradlew lintDebug` | 当前失败：1 error + 19 warnings；见 `TEST_REPORT.md` |
| 清理构建输出 | `./gradlew clean` | 只删 build 产物，不动源码；执行前确认不需要现有 APK |
| 查看依赖树 | `./gradlew :app:dependencies --configuration debugRuntimeClasspath` | 需要时可核对实际解析版本 |
| 安装到设备 | `adb install -r app\build\outputs\apk\debug\app-debug.apk` | 需要先连接设备并开启 USB 调试；本轮未执行 |

> 不要使用 `--no-verify`/绕过签名等非常规手段；当前项目没有 CI 钩子。

---

## 4. 构建流程

```
gradlew
  → 下载/定位 Gradle 8.13（wrapper）
  → 读取 settings.gradle.kts / build.gradle.kts
  → 解析 AGP 8.13.2 + Kotlin 2.2.10 + Compose compiler 2.2.10
  → 解析 app/build.gradle.kts 依赖（Compose BOM、AndroidX、OkHttp、Coil...）
  → 资源合并 + Manifest 合并
  → Kotlin 编译 + Compose 编译器
  → dex + 打包 + debug 签名
  → app/build/outputs/apk/debug/app-debug.apk
```

关键配置：

- `android.overridePathCheck=true`：工程路径含中文，AGP 默认会拒绝；该选项允许继续构建。
- `android.nonTransitiveRClass=true`。
- `buildFeatures { compose = true; buildConfig = true }`。
- `packaging.resources.excludes` 排除 META-INF 冲突。
- `minSdk 31` → 运行设备需 Android 12+。

---

## 5. 首次构建注意事项

1. **不要加 `--offline`**：本机缓存缺少 `com.android.application` 的 8.13.2 plugin marker，离线会失败（见 `TROUBLESHOOTING.md`）。
2. 首次解析依赖需要网络；之后可离线构建（依赖已缓存）。
3. 路径含中文，命令行工具（如旧版 `aapt`）可能无法直接读取 APK；这是工具编码问题，不是 APK 损坏。把 APK 复制到纯 ASCII 临时路径再检查。
4. 构建时间与机器负载有关；本轮 Gradle 报告 55s。

---

## 6. 签名与发布

- 当前只有 **debug** 签名（APK Signature Scheme v2 验证通过），仅适合本地安装。
- 尚**未配置 release keystore**；`RELEASE.md` 中有发布前检查。
- keystore、别名、口令只能放在本机安全位置或 CI secret 中；**不要**写进仓库、文档、聊天记录。
- 若后续上架，需要：
  - 生成 release keystore；
  - 配置 `signingConfigs`（不要提交明文口令）；
  - 版本号管理；
  - 隐私政策与商店资料；
  - 服务器 `.well-known/assetlinks.json`（深链）。

---

## 7. 打开方式

- 用 Android Studio 打开工程根目录（不是 `app/`）。
- 若 IDE 首次同步提示 SDK/路径，指向本机 SDK。
- 不要把 `.idea/`、`local.properties`、`build/` 提交到版本库。

---

## 8. 构建后自检

1. 确认 APK 存在：

```bash
ls -lh app/build/outputs/apk/debug/app-debug.apk
```

2. 查看包信息（把 APK 复制到 ASCII 路径可避免中文路径工具的编码问题）：

```bash
aapt dump badging app-debug.apk | head
```

3. 验签：

```bash
apksigner verify --verbose app-debug.apk
```

本轮实际结果见 `BUILD_LOG.md`。
