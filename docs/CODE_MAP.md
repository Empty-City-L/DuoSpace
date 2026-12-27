# 源码地图（CODE MAP）

> 最后更新：2026-10-22 03:13（北京时间）  
> 原则：只列真实存在的文件；计划中的文件单独标注 `planned`。  
> 工程根目录：`C:\Users\foam\Desktop\ProjectsDuoSpace_App`

---

## 1. 构建与配置

| 文件 | 作用 | 状态/备注 |
| --- | --- | --- |
| `settings.gradle.kts` | 工程名 `CoupleSpaceApp`；仓库 google/mavenCentral；包含 `:app` | 实际存在 |
| `build.gradle.kts`（根） | 插件版本：AGP 8.13.2、Kotlin 2.2.10、Compose compiler 2.2.10 | 实际存在 |
| `gradle.properties` | JVM 内存、AndroidX、non-transitive R、`android.overridePathCheck=true` | 实际存在；path check 为中文路径所需 |
| `gradle/wrapper/gradle-wrapper.properties` | Gradle 8.13 分发 | 实际存在 |
| `gradlew` / `gradlew.bat` | Gradle wrapper | 实际存在；Windows 用 `.bat` |
| `local.properties` | 本机 Android SDK 路径 | 本机专用，已被 `.gitignore` 忽略；不写进文档内容 |
| `.gitignore` | 忽略 `.gradle/`、`build/`、`.idea/`、`local.properties`、keystore、APK 等 | 实际存在 |
| `app/build.gradle.kts` | 应用模块：namespace/applicationId、SDK 31/36/36、Compose、依赖 | 实际存在；详见 `DEPENDENCIES.md` |
| `app/proguard-rules.pro` | 混淆占位 | 当前 `isMinifyEnabled=false`，未启用 |

> 当前目录**不是**一个独立 git 仓库（没有 `.git`）。如需版本管理，需要单独初始化；不要误用网站仓库。

---

## 2. Android 源码（当前全部）

| 文件 | 作用 | 关键内容 |
| --- | --- | --- |
| `app/src/main/AndroidManifest.xml` | 应用声明 | INTERNET、`allowBackup=false`、HTTPS-only、应用主题、启动 Activity、`/for/` 深链 filter；**没有** FileProvider/推送/后台服务 |
| `app/src/main/java/icu/emptycity/couple/MainActivity.kt` | 唯一 Activity；Compose 入口 | 150 行；`MainActivity`（第 35 行）、`CoupleSpaceTheme`（第 53 行）、`PlaceholderScreen`（第 68 行）；占位屏，无业务 |
| `app/src/main/res/values/themes.xml` | 平台主题基类 + `Theme.CoupleSpace` | 透明状态栏/导航栏、cream 窗口背景 |
| `app/src/main/res/values-v31/themes.xml` | Android 12+ 启动画面 | `windowSplashScreenBackground` / AnimatedIcon |
| `app/src/main/res/values/colors.xml` | 颜色资源 | cream/ink/muted/rose/rose_deep/icon_bg；lint 标记部分未使用 |
| `app/src/main/res/values/strings.xml` | 文案 | app_name 小宇宙；loading/error/retry/pick_image 目前未使用（lint 标记） |
| `app/src/main/res/drawable/ic_launcher_background.xml` | 自适应图标背景（粉白渐变） | 占位品牌 |
| `app/src/main/res/drawable/ic_launcher_foreground.xml` | 自适应图标前景（渐变心形 + 星点） | 占位品牌 |
| `app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml` | 自适应图标 | lint 警告：缺 monochrome |
| `app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml` | 圆形自适应图标 | lint 警告：缺 monochrome |
| `app/src/main/res/xml/network_security_config.xml` | 禁止明文流量 | `cleartextTrafficPermitted=false` |

### MainActivity 结构（当前）

```
MainActivity : ComponentActivity
  onCreate()
    enableEdgeToEdge()
    setContent { CoupleSpaceTheme { PlaceholderScreen() } }

CoupleSpaceTheme()
  MaterialTheme(lightColorScheme(primary=Rose,...))

PlaceholderScreen()
  Box(渐变背景)
    + 两个 blur 光斑
    + 居中半透明占位卡
      - 💗
      - 小宇宙
      - 原生版工程已就绪
      - 液态玻璃设计预览已生成，选定风格后开始实现
```

> 这不是最终 UI，也不是设计系统；只是证明 Compose/构建链路可用。A/B 视觉在 `design/`。

---

## 3. 设计预览（HTML，不进入 APK）

| 文件 | 作用 |
| --- | --- |
| `design/index.html` | 预览入口/对比页；A/B 两套的缩略图、差异说明、玻璃边界规则 |
| `design/preview.html` | 可点击的手机预览：首页/相册/纪念日/心语（留言+清单）/设置/登录，以及上传/日期弹层、大图 |
| `design/preview.css` | 全部视觉：A/B 主题变量、玻璃、内容层、导航、弹窗、响应式、embed 模式 |
| `design/preview.js` | 交互：tab 切换、A/B 切换、弹窗、大图、登录、复制、清单增删/完成、心情、日期/上传保存、北京时间状态栏 |
| `design/assets/photo-*.jpg` | 预览用演示照片（来自网站本地演示素材） |
| `design/assets/preview-a-home.png` | A 方案首页截图（手机对比页使用） |
| `design/assets/preview-b-home.png` | B 方案首页截图（手机对比页使用） |

预览关键实现：

- `body[data-style="a|b"]` 控制玻璃透度、模糊、高光、背景。
- `.glass` / `.glass-card` 仅用于导航/卡片/弹窗/登录；`.solid-card`/`.input`/`.bubble`/`.list-*` 为高不透明内容层。
- 移动端 `@media (max-width: 720px)` 全屏；桌面端手机框 390×844。
- `?style=a|b` 切主题；`?embed=1` 供对比页 iframe 使用。
- 预览里的账号/邀请码/照片全部是演示数据，不是生产数据。

---

## 4. 文档

| 文件 | 作用 |
| --- | --- |
| `docs/README.md` | 文档入口与阅读顺序 |
| `docs/sessions/CURRENT.md` | 当前进度、最后步骤、下一步、继续方法 |
| `docs/PROJECT_OVERVIEW.md` | 项目用途、技术栈、当前 vs 目标 |
| `docs/REQUIREMENTS.md` | 功能需求、状态、验收标准、待确认 |
| `docs/ARCHITECTURE.md` | 实际/目标架构、数据流、安全、状态 |
| `docs/CODE_MAP.md` | 本文件 |
| `docs/BUILD_GUIDE.md` | 环境、命令、流程 |
| `docs/BUILD_LOG.md` | 实际构建记录 |
| `docs/TEST_REPORT.md` | 实际测试与未覆盖 |
| `docs/TODO.md` | 未完成任务与阻塞 |
| `docs/CHANGELOG.md` | 本轮变更 |
| `docs/DECISIONS.md` | 技术/产品决策 |
| `docs/TROUBLESHOOTING.md` | 问题、根因、解决 |
| `docs/DEPENDENCIES.md` | 依赖与版本 |
| `docs/RELEASE.md` | 版本、APK、发布检查 |

---

## 5. 计划中但**尚不存在**的源码（planned）

以下目录/文件目前都不存在，是为了后续原生功能预留的结构：

```
app/src/main/java/icu/emptycity/couple/
├─ CoupleSpaceApp.kt
├─ data/
│  ├─ ApiClient.kt
│  ├─ SessionStore.kt
│  ├─ repositories/
│  ├─ models/
│  └─ upload/ImageEncoder.kt
├─ ui/
│  ├─ shell/AppShell.kt
│  ├─ screens/auth/
│  ├─ screens/home/
│  ├─ screens/album/
│  ├─ screens/dates/
│  ├─ screens/heart/
│  ├─ screens/settings/
│  ├─ components/LiquidGlass.kt
│  ├─ components/SolidCard.kt
│  ├─ components/Inputs.kt
│  └─ theme/
└─ util/Time.kt
```

不要假设这些文件已存在；实现后在本文件更新，并同步 `ARCHITECTURE.md`。

---

## 6. 已删除 / 不应恢复的文件

早期 WebView 壳方案的以下文件已删除，当前 APK 不含 WebView：

- `app/src/main/res/layout/activity_main.xml`
- `app/src/main/java/.../MainActivity.kt` 的 WebView 实现（已替换为 Compose 占位）
- `app/src/main/res/xml/file_paths.xml`
- `app/src/main/res/drawable/bg_pill_rose.xml`
- Manifest 中的 FileProvider

原因：用户明确要求“原生 App，不要网页套壳”。如需回退，必须重新决策，不能默默恢复。

---

## 7. 如何快速定位

- 构建/版本：`app/build.gradle.kts`、`gradle/wrapper/gradle-wrapper.properties`
- 权限/深链/主题：`app/src/main/AndroidManifest.xml`
- 当前 UI：`MainActivity.kt` 的 `PlaceholderScreen`
- 设计规则/颜色：`design/preview.css` 顶部 `:root` / `body[data-style]`
- 交互：`design/preview.js`
- 视觉入口：`design/index.html`
- 需求/验收：`docs/REQUIREMENTS.md`
- 下一步：`docs/TODO.md`、`docs/sessions/CURRENT.md`
