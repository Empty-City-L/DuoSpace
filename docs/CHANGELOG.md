# 变更记录（CHANGELOG）

> 记录本轮（2026-10-22）实际发生的变更。  
> 格式：日期 / 变更 / 影响。不要在这里写密码、邀请码、站点创建码、密钥。

---

## 2026-10-24（v1.4.0：心语新增语音留言，可录音、试听、发送、播放）

版本号：`versionName 1.3.4 → 1.4.0`，`versionCode 17 → 18`。

### Added

- 心语页顶部改为三个标签：**留言 / 语音 / 清单**。原来的「清单」从页面底部搬进标签，留言列表不再混着清单。
- **语音标签**：点「开始录音」录一段，最长 **60 秒**（到点自动结束），进度条实时显示；录完可「试听」「重录」「发送」。
  首次录音才申请麦克风权限，拒绝时给提示、不崩溃。
- 语音留言单独成列表：气泡显示「语音留言 + 时长」，点左侧圆钮播放／暂停，播放中文案变「正在播放」；
  自己发的语音右上角「⋯」可删除（弹窗二次确认）。对方的语音不显示删除入口。
- 首页「最近心事」预览里语音留言显示为 `🎤 语音留言 · 0:03`。
- 新增 `VoiceRecorder`（AAC/m4a、64 kbps、44.1 kHz）与 `VoicePlayer`（同一时刻只播一条，页面离开即释放）。

### Fixed

- **语音播放不出来**：一开始把 `/uploads/xxx.m4a` 直接交给 `MediaPlayer`，而服务器 `/uploads` 要求登录凭证，
  原生播放器不带 Cookie，结果 30 秒超时后报 `error(1,-2147483648)`。
  现改为走已登录的 OkHttp 通道下载到 `cache/voice-cache/` 再本地播放，命中缓存不重复下载。
- 录音结束只按「文件存在」判断成功，过短或写入失败的录音会留下 0 字节文件；现在按 `stop()` 结果 + 文件大小判定并清理。

### Verified

- 模拟器（1080×2400，本地后端 `http://10.0.2.2:4200`）端到端：录 60 秒（自动封顶）→ 试听 → 发送 →
  列表出现「语音留言 1」→ 点播放显示「正在播放」；服务端落库 `notes.audio_url/audio_ms=60000`，
  文件 `uploads/voice-*.m4a` 494,663 字节，`upload_logs` 记 `kind=voice`；
- 删除语音：列表回到空态，服务器文件与数据行同步删除，已用容量 `1,085,762 → 591,099`（正好 −494,663）；
- 手工停止的 3 秒短录音同样可发送与播放（`audio_ms=3088`，28,159 字节）；
- 留言标签计数不含语音（4 条文字 + 1 条语音 → 留言 4、语音 1、首页统计「5 条留言」）。

---

## 2026-10-24（v1.3.4：首页可选经典 1.0 + 设置拆成更多二级页）

版本号：`versionName 1.3.3 → 1.3.4`，`versionCode 16 → 17`。

### Added

- 设置 → 界面与布局 → **「首页风格」**：`经典 1.0` / `紧凑现行` 两套，选择即时生效并持久化（`home_layout`）。
  - 经典 1.0：顶栏卡片 + 独立的「在一起天数」大卡 + 2×2 统计卡，还原 v1.0 的疏朗结构；
  - 紧凑现行：合并大卡 + 四列统计，即 v1.2.0 之后的现行首页；
  - 两套只是排布不同，数据、交互、其它页面完全一致。
- 设置首页新增三个二级入口：**主题方案**、**背景与强调色**、**玻璃与动效**，原来一整页的外观设置拆开。

### Changed

- 「界面与布局」集中放首页风格、纪念日列表（两列瀑布 / 单列）、纪念日照片（柔化溶解）；
- 设置首页分组改为「个性（4 项）/ 空间与邀请（2 项）/ 账号（1 项）」，每行显示当前值；
- 经典/紧凑两套首页的间距分别按 v1.0（14dp）与现行（12dp）还原。

### Verified

- 模拟器（1080×2400）逐屏确认：经典 1.0 首页顶栏/天数卡/2×2 统计、紧凑首页四列统计、纪念日卡、设置 7 行菜单与 4 个子页；
- 切换后 `am force-stop` 冷启动，仍保持所选布局（偏好已落盘）；
- release：0 告警 0 错误；`10.0.2.2`、`localhost` 各 0 命中；生产地址 1 命中；证书指纹不变；`versionCode 17 / 1.3.4`。

---

## 2026-10-24（v1.3.3：纪念日布局可选，双列不再留空洞）

版本号：`versionName 1.3.2 → 1.3.3`，`versionCode 15 → 16`。

### Added

- 设置 → 外观与质感 → **「列表布局」**：两列瀑布 / 单列，选择即时生效并持久化（`date_layout`）。
  默认**两列瀑布**，恢复原来的紧凑观感。

### Changed

- 纪念日列表从「按行拼两列」改为**瀑布流**（`LazyVerticalStaggeredGrid`）：每张卡按自身高度紧排，
  两列不再出现「一边高一边空」的半列空白。
- 上一版把列表强制改成单列，本版改为默认两列、单列放进设置，二者都能用。

### Verified

- 模拟器（1080×2400）两种布局都截图确认：两列瀑布无空洞；单列全宽正常；
- release：0 告警 0 错误；`versionCode 16 / 1.3.3`。

---

## 2026-10-23（v1.3.2：纪念日列表改单列，当天显示「今天」）

版本号：`versionName 1.3.1 → 1.3.2`，`versionCode 14 → 15`。

### Changed

- 纪念日列表由「两列拼行」改为**单列全宽卡片**：原来两列高度不一致，短卡下方留半列空洞，且单数张时最后一格永远空一半；现在逐张排下来，不再有横向空洞。
- 无照片的卡片把表情移到标题右侧，避免整行左对齐后右侧大片留白。

### Fixed

- **当天显示的倒计时写成「0 天后」**：现在数字位直接显示「今天」，也不再跟着「天后」的单位。

### Verified

- 模拟器（1080×2400）截图确认：三张卡纵向排列、「今天 / 221 天后 / 208 天后」显示正确、无空洞；
- release：0 告警 0 错误；`versionCode 15 / 1.3.2`。

---

## 2026-10-23（v1.3.1：修周年纪念的两个计算 bug）

版本号：`versionName 1.3.0 → 1.3.1`，`versionCode 13 → 14`。

### Fixed

- **纪念日日期在未来、且开了「每年」时，倒计时算到事件之前的那一年**。
  例：纪念日写 2028-05-01、今天 2026-10-23，原来显示「还有 190 天」（指向 2027-05-01），
  现在正确指向 2028-05-01（「还有 556 天」）。规则改为：下一次发生日不能早于纪念日本身。
- **2 月 29 日的周年，网页与 App 结果不一致**：网页 `new Date(y,1,29)` 在平年会滚到 3 月 1 日，
  App 的 `safeDate` 会夹到 2 月 28 日。现在网页也按「当月最后一天」夹紧，两端统一为 **2 月 28 日**。

### Verified

- 用真实函数跑用例（网页侧 `nextOccurrence`）：
  - 周年今天 → 当天、0 天；明天 → 1 天；昨天 → 下一年、364 天；
  - 2 月 29 日 → 平年 2 月 28 日；
  - 2028-05-01 未来起点 → 2028-05-01（556 天）；2026-12-01 → 39 天。
- release 自检：0 告警 0 错误；`10.0.2.2`、`localhost` 各 0 命中；证书不变；`versionCode 14 / 1.3.1`。

---

## 2026-10-23（v1.3.0：App 写信封 + 纪念日含起始日）

版本号：`versionName 1.2.8 → 1.3.0`，`versionCode 12 → 13`。

### Added

- **「我的」页新增「信封」入口**：写一封信 → 生成 `/l/<短码>` 链接 → 自动复制，可直接发微信。
  - 9 种样式（粉色情书 / 奶油笺 / 夜空烫金 / 玫瑰 / 奶油陶土 / 星夜 / 蜜桃 / 草莓 / 小兔），与网页版同一套 `style` 值；
  - 列表显示样式、已读/未读（含阅读次数），支持「复制链接 / 打开（浏览器看拆信动画）/ 收回」；
  - 复用后端 `/api/letters`、`/api/letter`，不新增接口。
- **纪念日新增「把起始日算作第 1 天」**：仅对「已经过去」生效，开启后当天显示 1 天（原先是 0 天）；
  数据字段 `includeStartDay`（后端 `anniversaries.include_start_day`），编辑页在该模式下才显示开关。

### Fixed

- 创建信封后列表标题/落款为空：`POST /api/letters` 只返回 `id/code/url`，App 现在用提交内容补全返回对象。

### Verified

- 模拟器：我的 → 信封 页面正常打开（截图确认），列表空态文案正确；
- release 自检：0 告警 0 错误；`10.0.2.2`、`localhost` 各 0 命中；证书指纹不变；`versionCode 13 / 1.3.0`。

---

## 2026-10-23（v1.2.8：登录日志记「打开 App」，在线判定收紧到 1 分钟）

版本号：`versionName 1.2.7 → 1.2.8`，`versionCode 11 → 12`。

### Added

- App 每次冷启动上报 `POST /api/app-open`，后台「登录日志」新增一条 **「打开 App」**（`auth_logs.action = app_open`）。
  同一用户 + 同一 IP **30 分钟内只记一条**，反复切前后台不会刷屏。
  这样即使是用已保存的会话直接进 App（cookie 复用、不走密码登录），也能看到"什么时候开过 App"。

### Changed

- 后台「设备访问」的"在线"判定从**最近 5 分钟**收紧到**最近 1 分钟**内有请求，
  悬浮提示同步改成"最近 1 分钟内有请求"。退出 App 后最多 1 分钟就会变灰。

### Verified

- 模拟器冷启动 1.2.8 → 本机后端出现 `POST /api/app-open 200`，`auth_logs` 新增 `xiaoman app_open 1`；
  30 秒内再次冷启动，条数不变（去重生效）。
- release 自检：0 告警 0 错误；`10.0.2.2`、`localhost` 各 0 命中；证书指纹不变。
- 后端已部署，首页/接口/admin.js 均 200。

> 说明：后台的"在线"本质是"最近有请求"，不是长连接心跳；App 被系统冻结或强行停止后不会主动通知服务器，只能靠这个时间窗判断。

---

## 2026-10-23（v1.2.7：后台设备列表能认出 App 的机型和安卓版本）

版本号：`versionName 1.2.6 → 1.2.7`，`versionCode 10 → 11`（`app/build.gradle.kts:23-24`）。

### Fixed

- **后台「设备访问」里 App 的记录显示「未知设备 / 未知系统 / 浏览器」**。
  根因在后端：`parseUserAgent()` 只认浏览器特征，App 的 `CoupleSpaceApp/1.2.6 (Android)` 落到了默认值，
  类型被判定成「其他」，于是 `applyDeviceHint()` 也不会采用 App 上报的机型。
- **机型随 IP 丢失**：`device-hint` 是按 `(IP + UA)` 存键的，手机一切换网络就换了键，
  上报的机型落到旧键上，新记录永远拿不到——所以你看到的是「小宇宙 App / 安卓」。

### Changed

- `data/CoupleApi.kt:414`：UA 从 `CoupleSpaceApp/<版本> (Android)` 改成
  **`CoupleSpaceApp/<版本> (Android <安卓版本>; <Build.MODEL>)`**，例如
  `CoupleSpaceApp/1.2.7 (Android 17; 2410DPN6CC)`。机型和系统版本从此跟 IP 无关。
- 后端 `server.js` 的 `parseUserAgent()` 同步支持新 UA：机型走内置型号库映射
  （`2410DPN6CC → 小米 15 Pro`、`23127PN0CC → 小米 14`），系统显示 `Android 17`，
  客户端显示 `小宇宙 App 1.2.7`；旧格式 UA 仍能解析（回落成「小宇宙 App / Android」）。

### Verified

- 模拟器实跑：装 1.2.7 debug 后冷启动，本机测试后端 `access_logs` 记录
  `CoupleSpaceApp/1.2.7 (Android 15; sdk_gphone64_x86_64)`（id 649–651）。
- 解析单测（用 production `server.js` 的函数跑）：
  `1.2.7 (Android 17; 2410DPN6CC)` → 手机 / **小米 15 Pro** / **Android 17** / 小宇宙 App 1.2.7。
- release 自检：0 告警 0 错误；dex 里 `10.0.2.2`、`localhost` 各 0 命中，`https://love.emptycity.icu` 1 命中；
  证书指纹不变（`a96f99f3…14c9`），可覆盖升级。

> 装了 1.2.7 之后，后台设备列表里这台手机才会带上机型和安卓版本；旧版本 App 仍是「小宇宙 App / Android」。

---

## 2026-10-23（v1.2.6：请求头里的版本号改对）

版本号：`versionName 1.2.5 → 1.2.6`，`versionCode 9 → 10`（`app/build.gradle.kts:23-24`）。

### Fixed

- **修复「后台设备访问里 App 永远显示 0.1.0」**：`data/CoupleApi.kt` 的 User-Agent 是硬编码字符串
  `"CoupleSpaceApp/0.1.0 (Android)"`，从骨架期一直没动过，而 `versionName` 早就是 1.2.x。
  现在改成 `"CoupleSpaceApp/${BuildConfig.VERSION_NAME} (Android)"`，随版本自动更新，发版不用再记着改这里。
- 顺带删掉一句会误导后续开发的常量：旧值看起来像「App 还是 0.1.0」。

### Changed

- `data/CoupleApi.kt:415`：`const val USER_AGENT` → `val USER_AGENT`。
  `const val` 要求编译期常量，拼 `BuildConfig.VERSION_NAME` 不满足；改成普通 `val` 后仍只在 companion 里初始化一次。
- 影响范围只有两处请求构造（`CoupleApi.kt:372`、`:396`），接口路径、参数、鉴权一律没动。
- ⚠️ 已知副作用：后端设备指纹是 `deviceHash(IP + UA)`（`DuoSpace_Web/server.js:2088`），UA 变了 hash 就变，
  **升级到 1.2.6 后 App 会在后台「设备访问」里多出一条新记录**，旧那条上手动设置的设备命名不会跟过来。
  这是一次性的，之后再升版本 hash 不变（同版本 UA 相同）。UA 字符串结构没变（仍是 `产品/版本 (Android)`，
  不含 `Android x.y` 这类会被 `parseUserAgent()` 当系统版本匹配的子串），设备类型/型号识别逻辑不受影响。

### Verified

- 真机链路（emulator-5554 + 本机 4199 测试后端）：装上 v1.2.6 debug 包冷启动后，
  `access_logs` 新增记录（id 627–629）的 ua 为 `CoupleSpaceApp/1.2.6 (Android)`；
  此前的记录（id ≤ 626）一直是 `CoupleSpaceApp/0.1.0 (Android)` —— 修复前后同一张表里直接对比确认。
  `/api/auth/config`、`/api/me`、`/api/home` 均 200，登录态与首页数据正常。
- release 四项自检（`release/DuoSpace-v1.2.6-release.apk`）：
  1. 构建 0 告警 0 错误（`WARNING:` / `w:` / `e:` 各 0）；
  2. dex 定长字符串扫描 `10.0.2.2` = 0 命中、`localhost` = 0 命中（联调地址没带进正式包）；
  3. 生产 URL：定长串 `https://love.emptycity.icu` 恰好 1 命中（裸域名另有 1 处是单独的 host 常量，属正常）；旧 UA 字面量 `0.1.0` = 0 命中；
  4. 签名证书 SHA-256 `a96f99f3…14c9` 与 v1.0.0～v1.2.5 一致，可直接覆盖升级。
- `aapt2 dump badging` 确认包内 `versionCode='10' versionName='1.2.6'`。

---

## 2026-10-22（v1.2.5：开屏动画 + 图标换素材）

版本号：`versionName 1.2.4 → 1.2.5`，`versionCode 8 → 9`（`app/build.gradle.kts`）。

### Added

- 开屏动画 `ui/screens/LaunchSplash.kt`（新文件）：
  - 素材 `res/drawable-nodpi/splash_cat_sunset.webp`（900×1600，q82，30.8 KB）——两只猫看日落的竖构图插画，
    自带「情侣空间」标题与副标题，直接当品牌开屏用。
  - 屏幕适配按 `screenHeightDp / screenWidthDp >= 1.55` 分流：高屏走 `ContentScale.Crop` 铺满；
    平板 / 横屏 / 方屏走 `ContentScale.Fit` + `splash_backdrop.webp`（240×427 预烘焙模糊底，1.1 KB）补两侧。
  - 动效：1.06 → 1.0 缩放回落 + 末段 20% 进度淡出，`FastOutSlowInEasing`，总时长 1150 ms。
  - 受设置里的动效开关控制：`motion=false` 时不缩放不淡出，只静态停留 220 ms（无障碍/省电语义）。
  - 只在进程冷启动那一次显示：`AppRoot` 里 `rememberSaveable` 的 `splashShown`（`ui/AppRoot.kt:61,114`），
    热启动、切后台回来、页面内导航都不会再弹。
- 系统启动屏 `res/values-v31/themes.xml`：`windowSplashScreenBackground` 用插画天空同色 `@color/splash_sky`，
  `windowSplashScreenAnimatedIcon` 直接用 `@mipmap/ic_launcher`（自适应图标，系统自己裁形），
  `windowSplashScreenIconBackgroundColor` 设成透明，避免出现一圈灰底。
- `res/values/colors.xml` 新增 `splash_sky` = `#96B8FC`。
- `design/launcher-icon-src.webp`、`design/splash-src.webp` 归档两张原图，方便以后重出素材。
- `design/tools/build-icon.js`、`design/tools/build-splash.js`：图标三档 PNG 与开屏 webp 的生成脚本
  （需要 `npm i sharp`）。安全区参数 S=0.95 / D=0.78 / OFF=0.075、模糊 σ、monochrome SVG 都固化在脚本里，
  重跑一次生成的 11 个资源文件与当前打包进 APK 的完全一致（逐文件 md5 比对通过）。

### Changed

- 启动图标整套换成新插画素材重做：
  - 删除 v1.2.0 手写的三个矢量层 `res/drawable/ic_launcher_{background,foreground,monochrome}.xml`；
  - 改为 `drawable-xhdpi / xxhdpi / xxxhdpi` 三档 PNG（216 / 324 / 432 px），由 sharp 从原图离线合成；
  - 前景＝按解出的安全区参数（S=0.95、D=0.78、偏移 0.075）把插画中心裁成一个圆形窗口；
  - 背景＝同源图放大 1.45 后高斯模糊（σ = 边长 × 0.11）得到的满幅底板，不用原图的白底；
  - monochrome 主题层＝手绘 SVG（爱心 + 两个带耳朵的猫头），保证 Android 13 单色图标下仍是可辨认的图形；
  - `mipmap-anydpi-v26/ic_launcher.xml`、`ic_launcher_round.xml` 未改动，`@drawable/...` 引用自动落到新 PNG。

### Fixed

- 修复「直接把插画贴上去当图标会把爱心切掉」：原图爱心离中心 0.388 个画布高，而自适应图标 108dp 画布上
  保证可见的圆只有 0.306 半径。按「底板要盖满」「前景留安全边」「不露白角」三条不等式解出
  S=0.95 / D=0.78 / OFF=0.075，爱心和两只猫现在完整落在 66dp 安全圆里。
- 修复原图白色圆角方块的四个角会漏进图标：前景改成圆形窗口裁切后，内切圆上只剩 4 个边缘像素沾白，肉眼不可见。
- 修复开屏插画在平板/横屏被 Crop 切掉「情侣空间」标题：比例低于 1.55 时改走 Fit + 模糊底板。
- 修复 `values-v31` 时代遗留的 `icon_bg` 颜色——它已经没有任何引用，换成真正生效的 `splash_sky`。
- 开屏底板没有用 `Modifier.blur()` 实时模糊：那会在冷启动首帧额外付一次模糊开销，
  改成离线预烘焙 1.1 KB 的 webp，运行时只是一张普通图。

### Verified（emulator-5554 1280×2856 + 本机 4199 测试后端，v1.2.5 debug）

- 把 `animator_duration_scale` 临时调到 10 逐帧抓屏，四段全部拿到帧：系统启动屏（天空蓝 + 圆形图标）
  → 系统交叉淡出 → 插画开屏（标题、猫、花全在）→ 首页；验证后已把该值恢复为 1.0。
- 冷启动 `am start -W` 返回 `Status: ok / LaunchState: COLD`，无崩溃；`logcat -b crash` 为空。
- 桌面 dock 图标与「图标展开」打开动画：爱心 + 两只猫完整可见，无白角。
- 离线复算四种屏幕比例的缩放分支：1280×2856 Crop、1080×1920 Crop、1600×2000 Fit+底板、2856×1280 Fit+底板，
  均无硬边、无文字被裁。
- `./gradlew clean assembleRelease`：0 条 `WARNING:`、0 条 `w:`、0 条 `e:`，BUILD SUCCESSFUL。
- release dex 定长字符串扫描：`10.0.2.2` 0 命中、`localhost` 0 命中、生产域名 1 命中；
  签名证书 SHA-256 与 v1.0.0～v1.2.4 完全一致，可直接覆盖升级。
- `aapt2 dump resources` 确认 release 包保留了 `splash_cat_sunset`、`splash_backdrop` 和
  `ic_launcher_{background,foreground,monochrome}`，三档密度限定符齐全。
- release 包未装到模拟器（会连带卸掉已登录的 debug 实例）；运行时验证由同源码的 debug 包完成。

---

## 2026-10-22（v1.2.4：清零构建告警）

版本号：`versionName 1.2.3 → 1.2.4`，`versionCode 7 → 8`（`app/build.gradle.kts`）。

### Changed

- 迁移到 AGP 9 内置 Kotlin：从 `build.gradle.kts` 和 `app/build.gradle.kts` 移除
  `org.jetbrains.kotlin.android` 插件，只保留 `com.android.application` 与 `org.jetbrains.kotlin.plugin.compose`。
  用 `-Pandroid.debug.obsoleteApi=true` 定位到 `applicationVariants` / `testVariants` / `unitTestVariants`
  三条 obsolete API 全部由 `kotlin-android` 插件触发，AGP 自己给出的建议就是迁移到 built-in kotlin。
- `gradle.properties` 精简：删掉 6 项只为绕开旧行为的 `android.*` 开关
  （`overridePathCheck`、`defaults.buildfeatures.resvalues`、`sdk.defaultTargetSdkToCompileSdkIfUnset`、
  `enableAppCompileTimeRClass`、`usesSdkInManifest.disallowed`、`r8.optimizedResourceShrinking`），
  外加随迁移一并作废的 `builtInKotlin` / `newDsl`，共 8 项；
  新增 `generateSyncIssueWhenLibraryConstraintsAreEnabled=false` 关掉依赖约束的性能提示。
  保留 `useAndroidX`、`nonTransitiveRClass`、`uniquePackageNames`、`dependency.useConstraints`、
  `r8.strictFullModeForKeepRules` 这些仍在生效且无告警的项。
- 剪贴板改用非弃用 API：`LocalClipboardManager.setText(AnnotatedString(…))` →
  `LocalClipboard.current.nativeClipboard.setPrimaryClip(ClipData.newPlainText(标签, 文本))`，
  共 5 处（我的页邀请码、邀请页设置里的邀请码与链接、两步验证密钥、欢迎页邀请码），
  每处都带上中文标签，系统复制预览气泡能显示来源名称。
- `Icons.Outlined.ArrowForward` → `Icons.AutoMirrored.Outlined.ArrowForward`（设置菜单行右侧箭头），
  与已在用的 `AutoMirrored.ArrowBack` 保持一致。
- `CoupleSpaceApplication.clearImageCache()` 补 `@OptIn(ExperimentalCoilApi::class)`，
  因为 `ImageLoader.diskCache` 在 Coil 2.7 仍是实验性 API。

### Fixed

- 修复 Android Studio 构建/同步时刷屏的告警：AGP 侧 30+ 行 `WARNING:` 归零，Kotlin 侧 6 条 `w:` 归零。
  之前没有真正处理，只是靠 `gradle.properties` 里一堆弃用开关把行为钉住，每多一次同步就多一屏提示。
- 修复箭头图标在 RTL 下不会镜像的问题（顺带）。

### Verified（emulator-5554 + 本机 4199 测试后端，v1.2.4 debug）

- `./gradlew clean assembleDebug --warning-mode all`：`WARNING:` 0 条、`w:` 0 条、`e:` 0 条，BUILD SUCCESSFUL。
- `./gradlew clean assembleRelease --warning-mode all`：同样 0 告警 0 错误，lintVital 通过，APK 正常签名产出。
- 实机点「我的 → 邀请 TA → 复制」：Android 复制预览气泡弹出并显示邀请码，Toast「邀请码已复制」正常，
  logcat 无异常，证明换 API 后写剪贴板仍然生效。
- 设置菜单行右侧箭头渲染正常。

---

## 2026-10-22（v1.2.3：纪念日照片柔化可切换）

版本号：`versionName 1.2.2 → 1.2.3`，`versionCode 6 → 7`（`app/build.gradle.kts`）。

### Added

- 设置 → 外观与质感 新增「纪念日照片」卡片，内含「柔化溶解」开关（`ui/screens/SettingsScreen.kt`）：
  - 开（默认）＝当前 v1.2.2 的双层磨砂溶解，标题压在柔化区；
  - 关＝回到 v1.1.0 及以前的样子，104dp 照片直角截断、标题排在照片下方。
  - 副标题会随开关状态实时改文案，切换即时生效，不需要重启或重进页面。
- 偏好落到本机 `ThemeStore`：`ThemeSettings.photoDissolve`（默认 `true`），SharedPreferences 键 `photo_dissolve`，
  读写与其余外观项走同一条 `update()`（`data/ThemeStore.kt`）；`AppViewModel.setPhotoDissolve()` 透传。
- 该开关只影响纪念日卡片，相册、首页、背景抖动均不受影响；启动图标是系统桌面资源，无法在 App 内运行时切换。

### Changed

- `DateCard` 的照片分支改为 `hasPhoto` / `dissolve` 两个判定（`ui/screens/DatesScreen.kt`）：
  溶解版沿用 146dp 双层结构，经典版恢复 104dp 单图；标题与 emoji 的归属随分支切换，
  内容区顶部内边距按分支取 0dp / 15dp。

### Verified（emulator-5554 + 本机 4199 测试后端，v1.2.3 debug）

- 打开开关：纪念日页三张带照片卡片为磨砂溶解、标题在溶解区上。
- 关闭开关：同一页面立即变回直角照片 + 标题在下方，与 v1.1.0 观感一致；无照片卡片排版不变。
- 持久化：`force-stop` 后重开仍保持关闭状态；再次打开后 `photo_dissolve` 写回 `true`。
- 校验过设备上的偏好文件，主题方案（夜阑玻璃）、背景（海盐）、强调色（薄荷）均已确认为用户原有取值。

### 备注

- 验证过程中一次误触把强调色改成了「晴空」，已当场改回「薄荷」并复查 prefs 确认。

---

## 2026-10-22（v1.2.2：纪念日照片磨砂溶解）

版本号：`versionName 1.2.1 → 1.2.2`，`versionCode 5 → 6`（`app/build.gradle.kts`）。

### Changed

- 纪念日照片卡由「一条底部渐隐」升级为「磨砂溶解」（`ui/screens/DatesScreen.kt`）：照片块高度 104dp → 146dp，
  内部叠两层各自独立离屏合成的图层。
  - 下层：同一张图 `Modifier.blur(26.dp)` 的模糊副本，遮罩在 52% 处开始衰减，93% 已接近透明，100% 全透明；
  - 上层：清晰原图，遮罩 30% 处开始衰减，80% 处完全透明。
  - 两层错开相接，观感是「清晰 → 逐渐失焦成磨砂 → 磨砂化进卡片底色」的连续过渡，而不是一刀切的色带。
- 标题从内容区移进照片块底部（`Alignment.BottomStart`，左右 15dp、下 9dp），压在已经化开的磨砂区上，
  与参考图的排版一致；无照片的卡片仍在内容区显示 emoji + 标题，布局不变。

### Fixed

- 修复 v1.2.1 遗留的问题：照片只在最下方 28% 渐隐，上半部分与磨砂区之间仍能看到一条横向硬边，
  色阶跳变明显（`0.72 → 1.0` 的两段渐变太陡）。
- 修复照片与文字分离的问题：标题原先始终落在纯色卡片区，照片的溶解带被浪费；现在标题直接坐在溶解带上。

### Verified（emulator-5554 + 本机 4199 测试后端，v1.2.2 debug）

- 深色主题（C · 夜阑玻璃）纪念日页：三张带照片卡片放大 2 倍逐像素检查，照片到卡片的过渡没有台阶、
  没有分界线，标题落在半透明的磨砂区上清晰可读。
- 浅色主题（A · 极光液态）同一页面复查：过渡同样平滑，深色标题压在浅化开的色雾上对比度足够；
  验证后已切回深色主题。
- 无照片的卡片（emoji 版）排版未受影响。

---

## 2026-10-22（v1.2.1：纪念日照片卡底部渐变）

版本号：`versionName 1.2.0 → 1.2.1`，`versionCode 4 → 5`（`app/build.gradle.kts`）。

### Changed

- 纪念日网格卡片的照片下沿不再硬切进卡片：给 104dp 的照片块加了一层 `BlendMode.DstIn` 竖向透明度渐变
  （72% 以上不透明，往下 28% 渐隐到全透明），照片直接化进玻璃卡，浅色/深色/自定义透明度下都成立
  （`ui/screens/DatesScreen.kt`）。
- 实现方式：照片块外套一层 `Box` 并设 `graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }`，
  叠一个全屏 `Canvas` 用黑白渐变做 DstIn 遮罩；只影响这一层，不会把卡片背景一起擦掉。

### Verified（emulator-5554 + 本机 4199 测试后端，v1.2.1 debug）

- 深色主题纪念日页：带照片的「我们的纪念日」「第一次一起旅行」「第一次一起看海」三张卡下沿渐隐自然，
  与卡片之间没有分界线；无照片的卡片（emoji 版）布局未受影响。
- 发布包重新签名构建：release 指向生产 API，dex 扫描无测试地址残留。

---

## 2026-10-22（v1.2.0：背景色阶断层 + 首页布局合并 + 新图标）

版本号：`versionName 1.1.0 → 1.2.0`，`versionCode 3 → 4`（`app/build.gradle.kts`）。

### Fixed

- 背景「断层色阶」：`LiquidBackground` 的大面积柔和线性/径向渐变在 8bit 屏幕上会一圈圈显出台阶。
  新增一层 128px 无缝平铺的随机黑白噪点（`BitmapShader` + `ShaderBrush`），画在渐变与光斑之上、内容之下，
  浅色 alpha 0.18、深色 0.26（`ui/theme/Glass.kt`）。
  量化验证：设置页空白背景纵向取列统计明度，最长相同平台只有 3–5 px（无抖动时是几十像素的整段台阶）。
- 首页顶部两张卡内容重复：空间名卡片与天数英雄卡各写了一遍 `TOGETHER SINCE …`、各放一组头像，
  右下角还有一个白色 `✦` 在近白玻璃上几乎看不见。两张卡合并成一张 `HomeHeroCard`。
- 首页英雄卡右侧大片空白，且「第 N 天 · 一起走过 N 个日夜」整句换行断在最后一个字：
  右侧改为三行右对齐短文案（昵称 ♥ 昵称 / 第 N 天 / 一起走过 N 个日夜 / 小宇宙 · 正在运行）。
- 「下一个纪念日」卡右侧圆形 emoji 悬空、日期在左列与右侧重复：日期移到圆下方，标题里不再重复 emoji。
- `Brush.shader` 在当前 Compose 版本不存在导致编译失败：改用 `object : ShaderBrush()` 重写 `createShader`。

### Changed

- 首页纵向节奏：卡片间距 `14dp → 12dp`，列表顶部留白 `8dp → 10dp`。
- 「我们的统计」由 2×2 四张玻璃卡改为一张卡内 4 列 + 竖分隔线（`StatCell` / `StatDivider`），
  整块高度省下约 100dp，四列图标/数字/标签基线对齐。
- 启动图标整套重做：自适应图标三层 —— 背景（三段渐变 + 左上径向高光）、
  前景（倾斜轨道环 + 粉→玫→紫渐变爱心 + 两道高光 + 两颗星点）、`monochrome` 主题图标层；
  `mipmap-anydpi-v26/ic_launcher.xml` 与 `ic_launcher_round.xml` 均已挂 `<monochrome>`。

### Verified（emulator-5554 + 本机 4199 测试后端，v1.2.0 debug）

- 浅色（A · 极光液态 · 海盐 · 薄荷）与深色（C · 夜阑玻璃）下首页、设置页背景均无可见台阶，噪点不显脏。
- 首页合并卡：空间名 + 起点日期 + 双头像 + 刷新 + 设置一行，分割线下方 TOGETHER / 1251 天 / 右侧三行，无重叠无截断。
- 统计四列在 1280×2856 下完整显示（6 张照片 / 4 条留言 / 2-7 清单完成 / 6 个日子）。
- 应用抽屉「小宇宙」图标渲染为爱心 + 轨道环 + 星点，圆形遮罩下内容未被裁切。
- 页脚与设置菜单版本号显示 `1.2.0`（`BuildConfig.VERSION_NAME`）。

---

## 2026-10-22（v1.1.0：设置页二级菜单 + 玻璃质感修复）

版本号：`versionName 1.0.0 → 1.1.0`，`versionCode 2 → 3`（`app/build.gradle.kts`）。

### Changed

- 设置页改成二级菜单：`AppSettingsPage` 只保留分组入口（个性 / 空间与邀请 / 账号），点进去分别是  
  外观与质感、空间设置、专属邀请页、账号安全 四个子页（`ui/screens/SettingsScreen.kt`）。
- 子页切换加了横向滑动 + 淡入淡出过渡，跟随「流动高光」开关（`spec.motion`）降级为纯淡入淡出。
- 外观设置内部再拆三张卡：主题方案（2×2）、背景与强调色、自定义玻璃（4 滑杆 + 2 开关 + 恢复默认），不再是一整张长卡。
- 设置菜单行显示当前值：外观行显示「当前：方案 · 背景 · 强调色」，账号行显示 2FA 状态角标；卡片内多行之间加了分隔线。
- 返回层级：子页 → 设置菜单 → 我的，圆形返回按钮与系统返回键行为一致（`BackHandler` 两级）。
- 设置菜单与「我的」页页脚统一为 `VersionFooter()`，读取 `BuildConfig.VERSION_NAME`。

### Fixed

- 卡片里隐约可见的方形「幽灵框」：`GlassSurface` 去掉 `Modifier.shadow`（RenderNode 投影的内侧模糊会透过半透明填充显形）。`SolidSurface` 保留投影，填充不透明所以不会透出来。
- 「我的」页把全部设置项堆在一起：改为只留一个「设置」入口（上一轮），本轮进一步拆成二级菜单。
- 自定义玻璃滑杆拖动几乎看不出变化：填充 alpha 映射区间拉宽、高光罩随玻璃透明度反向衰减、内容层不透明度映射加宽；滑杆改动现在在首页卡片上肉眼可见（模拟器实测 0.30 ↔ 0.66 差异明显）。
- 设置页滑杆标签与数值不再挤在同一行里看不清：数值右对齐，`0.xx` 统一 `Locale.CHINA` 两位小数。

### Verified（emulator-5554 + 本机 4199 测试后端，v1.1.0 debug）

- 设置菜单四行均可下钻，子页返回按钮与系统返回键逐级回退正常。
- 外观：切「C · 夜阑玻璃」立即变深色，切回「A · 极光液态」恢复；拖动「玻璃透明度」0.30 → 0.66 生效；「恢复默认」回到 0.30 / 42dp / 32dp / 0.92。
- 空间设置：空间名、在一起的日子（1251 天）、共享容量（537.7 KB / 512.0 MB）读取正常。
- 专属邀请页：邀请码卡片、复制、编辑抽屉（称呼/落款/标题/正文）正常打开。
- 账号安全：当前登录信息、修改密码与两步验证入口正常；本机后台 2FA 总开关关闭时显示「未开放」。
- 首页卡片无方形残影，浅色/深色均通过像素扫描确认。

---

## 2026-10-22（续：完整功能 + 收尾交付）


### Added

- 主题系统：4 套方案（A 极光液态 / B 柔雾玻璃 / C 夜阑玻璃 / 自定义）、5 背景预设、5 强调色预设、4 条自定义滑杆、动效与深色底开关；本地持久化 `SharedPreferences("couple_theme_v1")`。详见 `docs/UI_OPTIONS.md`。
- 数据层 `CoupleApi.kt`：OkHttp + 持久化 CookieJar，覆盖 `/api/auth|me|home|photos|notes|draft|todos|dates|profile|space|account|welcome|device-hint` 全部端点；App 仅调接口，零直连数据库。
- 原生页面：首页 / 相册 / 纪念日 / 心语 / 我的 五个 Tab，登录、注册、邀请加入、自动登录（Keystore 加密 rememberToken）、2FA 登录挑战。
- App 端两步验证管理 UI：`/api/account/2fa/setup|enable|disable`，含开启向导（密码→密钥+动态码）与关闭对话框。
- release 签名：生成 `keystore/duospace-release.jks`（口令在 gitignored `keystore.properties`），构建脚本 `app/build.gradle.kts` 条件读取。
- 交付物：`release/DuoSpace-v1.0.0-release.apk`（v1.0.0 / code 2，指向生产 API，SHA-256 见 `RELEASE.md`）。
- 源码备份：`backups/20261022-1300-2fa-and-focus-fix/` + `backups/README.md`。
- 文档：新增 `docs/UI_OPTIONS.md`、`docs/TASK_TIMELINE.md`；更新 `RELEASE.md`。

### Changed

- `GlassDialog` 增加 `LocalFocusManager.clearFocus()`：取消/关闭/确认均先清焦点，修复对话框关闭后键盘残留/焦点回落到下层输入框。
- 设置页版本页脚改为读取 `BuildConfig.VERSION_NAME`。
- 文件夹重命名：`Desktop\项目` → `Desktop\Projects`，`情侣空间web` → `DuoSpace_Web`，`情侣空间App` → `DuoSpace_App`（重命名 web 前按用户确认停用了本机 4173/4199 服务）。

### Verified（模拟器 emulator-5554 + 本机 4199 测试后端）

- 双向互通：网页新增的照片/留言/纪念日在 App 可见；App 发布的内容在网页可见（共用同一后端与空间）。
- 2FA 端到端：开启 → 登录需动态码 → 挑战流程通过。
- 主题持久化、背景/强调切换、会话恢复、资料/空间/密码更新、纪念日随照片上传、独立上传、发留言均通过。
- 接口审计：App 调用路径与 `server.js` 路由逐一对齐，无缺失、无需新增后端接口。

### Build

- `assembleRelease`：成功（1m27s），release APK 25,558,743 bytes，`apksigner verify` 通过。
- 内置 API 经 dex 校验为 `https://love.emptycity.icu`，无 `10.0.2.2`/`127.0.0.1` 残留。

---

## 2026-10-22（早期骨架）

### Added

- 在 `C:\Users\foam\Desktop\项目\情侣空间App` 建立独立 Android 工程（未改动网站业务代码）。
- 增加原生 Compose 工程配置：
  - `settings.gradle.kts`、根 `build.gradle.kts`、`app/build.gradle.kts`
  - Gradle 8.13 wrapper、AGP 8.13.2、Kotlin 2.2.10、Compose compiler
  - minSdk 31 / targetSdk 36 / compileSdk 36
  - applicationId `icu.emptycity.couple`，versionName `0.1.0`，versionCode `1`
- 增加应用身份/资源：
  - 应用名“小宇宙”
  - 粉色渐变自适应图标（占位）
  - Android 12 启动画面主题
  - HTTPS-only `network_security_config`
  - `/for/` 深链 intent filter（assetlinks 未部署）
- 增加 Compose 占位屏：`MainActivity` + `CoupleSpaceTheme` + `PlaceholderScreen`。
- 增加 `design/` A/B 两套可点击液态玻璃 HTML 预览：
  - `index.html` 对比页
  - `preview.html` / `preview.css` / `preview.js`
  - 演示照片与首页截图素材
- 增加本套 `docs/` 开发文档（15 个文件，含 `sessions/CURRENT.md`）。
- 生成 debug APK 并验证包信息与 v2 签名。

### Changed

- 方向由 WebView 壳改为**纯原生 Compose**（用户明确要求）。
- 工程位置从 `情侣空间web\情侣空间App` 移到 `Desktop\项目\情侣空间App`（用户指定）。
- 设计预览按“玻璃只用于导航/卡片/弹窗/登录”的约束迭代：
  - 导航改为近不透明磨砂白，保证文字可读
  - 正文/输入/留言/清单/设置项改为高不透明内容层
  - 增加背景光斑/光环与静态高光，增强液态感
- 修复移动端预览横向溢出与 A/B 切换按钮挤压。
- 设计预览中的邀请码/登录演示数据改为中性演示值，避免与真实数据混淆。

### Removed

- 早期 WebView 壳实现及其资源：
  - WebView 版 `MainActivity`
  - `activity_main.xml`
  - `file_paths.xml`
  - `bg_pill_rose.xml`
  - Manifest 中的 FileProvider
- 说明：这些文件是本轮早期由 AI 创建、随后按用户“不要网页套壳”的要求删除；当前 APK 不含 WebView。

### Build / Test

- `assembleDebug`：成功，Gradle 报告 55s；APK 30,621,602 bytes。
- `testDebugUnitTest`：NO-SOURCE（无测试源码）。
- `lintDebug`：失败，1 error + 19 warnings（详见 `TEST_REPORT.md`）。
- `adb devices`：无设备，未做安装/运行测试。
- HTML 预览交互冒烟：清单新增、日期保存、上传保存、登录返回、A/B 切换、移动端溢出均通过。

### Not changed

- 未修改现有网站 `情侣空间web` 的业务代码、部署配置或线上数据。
- 未修改任何服务器/域名/后端接口。
- 未新增 release 签名、商店配置或隐私政策。
- 未实现任何登录/相册/留言/纪念日等业务功能。
