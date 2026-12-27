# 问题排查（TROUBLESHOOTING）

> 最后更新：2026-10-22 03:15（北京时间）  
> 记录本轮实际遇到的问题、根因、处理结果。不要把密码/令牌/邀请码写进排查记录。

---

## T-001 离线构建找不到 AGP 8.13.2 插件

**现象**

```
Plugin [id: 'com.android.application', version: '8.13.2'] was not found ...
could not resolve plugin artifact 'com.android.application:com.android.application.gradle.plugin:8.13.2'
```

**根因**

本机 Gradle 缓存里有 `com.android.tools.build:gradle:8.13.2` 库，但没有对应插件 marker（`com.android.application:...:8.13.2`）；第一次构建用了 `--offline`，无法联网补 marker。

**处理**

去掉 `--offline`，联网解析依赖后构建成功。之后的构建可使用缓存。

**预防**

- 首次构建不要加 `--offline`。
- 如果必须离线：确认 `~/.gradle/caches/modules-2/files-2.1/com.android.application/...` 有对应版本 marker。

---

## T-002 中文工程路径导致 AGP 拒绝构建

**现象**

```
Your project path contains non-ASCII characters. This will most likely cause the build to fail on Windows.
...
android.overridePathCheck=true
```

**根因**

工程目录 `C:\Users\foam\Desktop\ProjectsDuoSpace_App` 含中文；AGP 默认对非 ASCII 路径做保护性检查。

**处理**

在 `gradle.properties` 增加：

```properties
android.overridePathCheck=true
```

构建成功。注意：Gradle 会提示该选项是 experimental。

**预防**

- 不要随意把工程移到更深的中文路径。
- 如果换机器/CI，优先使用纯 ASCII 路径；非 ASCII 只在确认工具链可用时使用。

---

## T-003 `aapt dump badging` 读取 APK 报 `Illegal byte sequence`

**现象**

```
Unable to open 'C:/Users/foam/Desktop/.../app-debug.apk': Illegal byte sequence
ERROR: dump failed because no AndroidManifest.xml found
```

**根因**

`aapt.exe`（Windows 原生工具）对中文路径编码处理不佳；不是 APK 损坏。

**处理**

把 APK 复制到纯 ASCII 临时路径（例如 `C:\Users\foam\AppData\Local\Temp\...`），再执行 `aapt dump badging`；成功读到包名/版本/SDK。

**预防**

- 用 Android Studio 的 Build Analyzer 或 `apkanalyzer`。
- 命令行检查前先复制到 ASCII 路径。

---

## T-004 Chrome headless 无法写入中文路径截图

**现象**

```
Failed to write file _check-index-wide.png: 拒绝访问。 (0x5)
```

**根因**

headless Chrome 以某个工作目录/权限运行时，不能写入项目中文路径；相对路径也不可靠。

**处理**

使用绝对路径并输出到纯 ASCII 临时目录：

```
C:\Users\foam\AppData\Local\Temp\cs-preview\...
```

**预防**

预览截图统一输出到临时 ASCII 目录；需要长期保留的再复制到 `design/assets/`。

---

## T-005 移动端预览横向溢出 / 内容被裁切

**现象**

430px 宽截图中，底部导航/卡片右侧被裁，A/B 切换挤压。

**根因**

预览头部 A/B 按钮使用长文案，宽度超出；同时部分内容宽度计算在窄屏下不稳定。

**处理**

- 移动端把 A/B 按钮缩成 32px 的 A/B 方块；
- 限制 preview-head 宽度、溢出隐藏；
- 验证 `innerWidth=430`、`scrollWidth=430`、`screen=414`、导航右边界 408。

**结果**

修复后移动端无横向滚动。

---

## T-006 底部导航太透，文字/内容看不清

**现象**

设置页/相册页滚到导航下方时，内容文字透过玻璃导航，导航标签对比度不足。

**根因**

玻璃 tint 过低 + 背景饱和度过高；虽然视觉“通透”，但违反用户的可读性要求。

**处理**

- 导航 tint 提高到接近不透明的磨砂白（A: .97/.93，B: .99/.95）；
- 非激活 tab 文字改为更深的 `#6d4359`，图标 opacity 提高；
- 保留模糊、1px 高光和阴影，仍然是玻璃，但内容不再穿透。

**结果**

导航在照片/设置列表上均可读；用户要求的“导航栏玻璃”保留。

---

## T-007 首页玻璃看起来像纯渐变卡

**现象**

A 方案首页卡片背后是均匀粉色，玻璃缺少“液态”层次。

**根因**

背景光斑过大且正好铺满卡片区域；缺少小的 bokeh/光环在玻璃后形成折射变化。

**处理**

- 增加小尺寸 bokeh 光点、光环；
- 把大光斑移到卡片两侧，形成左右色温变化；
- 增加玻璃静态斜向高光 + 动画 sheen。

**结果**

预览中能看到柔光斑与边缘高光；后续 Compose 需要用真实 backdrop blur/Haze 类方案实现，不能只靠半透明白。

---

## T-008 Lint 报 `local.properties` PropertyEscape（未解决）

**现象**

```
local.properties:1: Error: Windows file separators (\) and drive letter separators (':')
must be escaped (\\) in property files; use C\:/Users/foam/AppData/Local/Android/Sdk
[PropertyEscape]
```

**根因**

`local.properties` 的 `sdk.dir=C:/...` 中盘符冒号未按 Java properties 规则转义；lint 认为它是错误。

**当前处理**

本轮按用户要求“不要因为文档生成修改构建配置”，**没有修改**；仅记录。

**建议修复（待批准）**

把 `local.properties` 改为：

```properties
sdk.dir=C\:/Users/foam/AppData/Local/Android/Sdk
```

然后重跑 `./gradlew lintDebug`。注意该文件是机器相关、已被 `.gitignore` 忽略，不要提交。

**影响**

- `assembleDebug` 不受影响（构建成功）。
- `lintDebug` 失败，不能宣称 lint 通过。

---

## T-009 `testDebugUnitTest` 显示 NO-SOURCE

**现象**

```
> Task :app:testDebugUnitTest NO-SOURCE
```

**根因**

工程没有 `src/test` 测试源码；不是测试通过。

**处理**

在 `TEST_REPORT.md` 明确标记“无测试源码”；后续实现纯函数/Repository 时补 JVM 测试。

---

## T-010 APK 构建警告：无法 strip `libandroidx.graphics.path.so`

**现象**

```
Unable to strip the following libraries, packaging them as they are:
libandroidx.graphics.path.so
```

**根因**

该 native 库没有可用的 strip 工具/符号，AGP 直接打包。

**影响**

APK 略大；不影响 debug 运行。release/上架前需复核 native 库与体积。

**处理**

记录为警告；未改构建配置。

---

## T-011 没有连接设备

**现象**

`adb devices` 输出为空。

**影响**

无法安装 APK、无法验证启动/权限/上传/性能。

**处理**

连接 Android 12+ 设备，开启 USB 调试，执行：

```bash
adb devices
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

本轮未执行安装。

---

## T-012 WebView 壳方向被推翻

**现象**

早期已创建 WebView 壳（MainActivity/布局/FileProvider），随后用户要求“原生 App，不要网页套壳”。

**处理**

删除 WebView 实现与资源，改 Compose；当前 APK 不含 WebView。记录在 `CHANGELOG.md`。

**教训**

在动手前先确认“原生 vs 壳”的方向；不要把最快方案当成默认。
