# 构建日志（BUILD LOG）

> 记录时间：2026-10-22（北京时间，UTC+8）  
> 工程：`C:\Users\foam\Desktop\ProjectsDuoSpace_App`  
> 说明：本轮只有一次**最终 debug 构建**；早期两次失败发生在最终构建前，未保留精确启动时间，错误原文见下文与 `TROUBLESHOOTING.md`。

---

## 1. 最终构建（assembleDebug）

| 项 | 实际值 |
| --- | --- |
| 命令 | `./gradlew assembleDebug --console=plain` |
| 开始时间 | 2026-10-22 02:59:01 +0800（后台任务输出文件创建时间） |
| 结束时间 | 2026-10-22 02:59:57 +0800（后台任务输出最后写入时间） |
| 实际耗时 | 约 56 秒（Gradle 报告 55s） |
| 结果 | **BUILD SUCCESSFUL** |
| 任务数 | 39 actionable tasks: 39 executed |
| APK | `app\build\outputs\apk\debug\app-debug.apk` |
| APK 大小 | 30,621,602 bytes（约 29.2 MiB） |
| APK 生成时间 | 2026-10-22 02:59:57 +0800 |
| versionName / versionCode | `0.1.0` / `1` |
| applicationId | `icu.emptycity.couple` |
| minSdk / targetSdk / compileSdk | 31 / 36 / 36 |
| 签名 | debug；APK Signature Scheme v2 验证通过 |
| SHA-256 | `68390c0e5a9d60957f9d58fd942d843fd8d5f1caaf0ee0739beec6880a0052bc` |

### 构建输出摘要

```
> Task :app:compileDebugKotlin
> Task :app:packageDebug
> Task :app:assembleDebug

BUILD SUCCESSFUL in 55s
39 actionable tasks: 39 executed
```

### 警告（非致命）

```
Unable to strip the following libraries, packaging them as they are:
libandroidx.graphics.path.so
```

APK 仍成功生成；该警告不影响本地安装。后续若启用 release/minify，需要复核 native 库裁剪。

### 配置警告

```
WARNING: The option setting 'android.overridePathCheck=true' is experimental.
```

原因为工程路径含中文；该选项是本工程可构建的必要配置。

---

## 2. 构建产物核验

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 包名/版本/SDK | `aapt dump badging app-debug.apk`（APK 复制到 ASCII 临时路径后） | `package='icu.emptycity.couple' versionCode='1' versionName='0.1.0'`；`sdkVersion:'31'`；`targetSdkVersion:'36'`；label `小宇宙` |
| 签名 | `apksigner verify --verbose app-debug.apk` | `Verifies`；v2 scheme true；v1/v3 false（debug 正常） |
| 文件存在 | `ls -lh ...` | 存在，30,621,602 bytes |
| 设备 | `adb devices` | 列表为空，未做安装/运行测试 |

> 直接对中文路径跑 `aapt` 会报 `Illegal byte sequence`，复制到 ASCII 临时路径后成功；这是工具编码问题，不是 APK 损坏。

---

## 3. 测试 + Lint 运行（不是构建成功）

| 项 | 实际值 |
| --- | --- |
| 命令 | `./gradlew testDebugUnitTest lintDebug --console=plain` |
| 开始时间 | 2026-10-22 03:11:11 +0800 |
| 结束时间 | 2026-10-22 03:11:43 +0800 |
| 实际耗时 | 约 32 秒（Gradle 报告 31s） |
| 结果 | **BUILD FAILED** |
| 原因 | `:app:lintDebug` 发现 1 error + 19 warnings |
| 单元测试 | `:app:testDebugUnitTest NO-SOURCE`（没有测试源码） |
| Lint 报告 | `app\build\reports\lint-results-debug.txt`、`.html`、`.xml` |

Lint 首个错误：

```
local.properties:1: Error: Windows file separators (\) and drive letter separators (':')
must be escaped (\\) in property files; use C\:/Users/foam/AppData/Local/Android/Sdk
[PropertyEscape]
```

注意：该错误只影响 lint 任务；`assembleDebug` 仍成功。未在未获授权的情况下修改 `local.properties`。详见 `TEST_REPORT.md` 和 `TODO.md`。

---

## 4. 本轮早期失败（最终构建前）

> 这两次不算最终构建结果；保留错误摘要用于排查。

### 4.1 离线解析 AGP 插件失败

命令：`./gradlew assembleDebug --offline --console=plain`

错误摘要：

```
Plugin [id: 'com.android.application', version: '8.13.2'] was not found ...
could not resolve plugin artifact 'com.android.application:com.android.application.gradle.plugin:8.13.2'
```

原因：本机 Gradle 缓存只有 AGP 插件 marker 9.3.1/9.4.1，没有 8.13.2 的 marker；实际 AGP 8.13.2 库存在。  
处理：去掉 `--offline`，联网解析后构建通过。  
时间：未单独记录（发生在最终构建前）。

### 4.2 非 ASCII 工程路径被 AGP 拒绝

命令：`./gradlew assembleDebug --console=plain`

错误摘要：

```
Your project path contains non-ASCII characters. This will most likely cause the build to fail on Windows.
...
android.overridePathCheck=true
```

原因：工程位于 `C:\Users\foam\Desktop\ProjectsDuoSpace_App`（含中文）。  
处理：在 `gradle.properties` 增加 `android.overridePathCheck=true`；最终构建成功。  
时间：未单独记录。

---

## 5. 当前构建状态结论

- **debug 构建：成功**，APK 存在且可验签。
- **release 构建：未运行**，未配置 release 签名。
- **lint：失败**（1 error / 19 warnings），修复前不要宣称“全部检查通过”。
- **单元测试：没有测试源码**，不是“测试通过”。
- **真机：未安装/未运行**。

后续构建后请在本文件追加新记录，不要覆盖旧记录。
