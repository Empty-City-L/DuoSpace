# 交接文档（情侣空间 / 小宇宙）

> 接手前请先读完本页。  
> 时点：2026-10-24（北京时间）｜App **v1.3.4 / versionCode 17**｜后端已上线生产  
> 本文只写「现在是什么样、为什么这样、下一步该做什么」。逐版本的历史在 `CHANGELOG.md`。

---

## 0. 一分钟看懂

一个情侣共用的空间产品，**网页和 App 两套前端 + 同一个自建后端**。
数据、账号、配对关系完全互通：手机上记的纪念日，网页刷新就能看到，反之亦然。

| 组成 | 位置 | 状态 |
| --- | --- | --- |
| App（本项目） | `C:\Users\foam\Desktop\Projects\DuoSpace_App` | v1.4.0，功能完整，可安装使用 |
| Web + 后端 | `C:\Users\foam\Desktop\Projects\DuoSpace_Web` | 已部署 `https://love.emptycity.icu` |
| 生产服务器 | 见 §5.5，配置本体不在仓库 | 运行中，有每日自动备份 |

**没有第三方云服务、没有 Firebase、没有 ORM、后端零 npm 依赖。** 全部数据在自己机器/自己服务器上。

---

## 1. 工程地图

### 1.1 App

- 语言/UI：Kotlin + Jetpack Compose + Material3，无 XML 布局
- 包名 `icu.emptycity.couple`，应用名「小宇宙」
- 工具链：**AGP 9.4.1（内置 Kotlin，已移除外部 `kotlin-android` 插件）**、Compose 编译器插件 2.2.10、Gradle wrapper **9.8.0**、JDK 21
- SDK：minSdk **31** / targetSdk **36** / compileSdk **36**
- 依赖只有三样实际在用：OkHttp 4.12.0、Coil 2.7.0、Lifecycle 2.9.4 + Coroutines 1.9.0（Compose 走 BOM 2026.06.01）

```
app/src/main/java/icu/emptycity/couple/
├─ MainActivity.kt              # 单 Activity 入口
├─ CoupleSpaceApplication.kt    # Coil ImageLoader、图片缓存清理
├─ data/
│  ├─ CoupleApi.kt              # 所有 HTTP 调用，唯一网络出口
│  ├─ SessionStore.kt           # PersistentCookieJar（:18）
│  ├─ Models.kt  Urls.kt  ImageEncoder.kt  ThemeStore.kt
├─ ui/
│  ├─ AppRoot.kt                # 导航 + 全局状态 + 开屏挂载点
│  ├─ theme/                    # 配色、玻璃质感
│  └─ screens/                  # Auth/Welcome/Home/Album/Dates/Heart/Settings/LaunchSplash
backups/                        # 源码快照（见 §9）
design/                         # 美术原图 + 生成脚本 + 早期 HTML 预览
release/                        # 各版本签名 APK
```

### 1.2 Web + 后端

- **原生 Node `http`，零 npm 依赖**；数据库用 Node 内置 `node:sqlite`（需 **Node ≥ 22.5**）
- 入口 `server.js`（约 2705 行，路由+业务+认证+上传+后台全在这一个文件）、`db.js`（建表/迁移/`get`/`all`/`run`）
- 默认 `127.0.0.1:4173`；`npm start` 或双击 `start.cmd`
- 前端 `public/`：`index.html` + `app.js`（SPA，无框架无打包）、`admin.*` 后台、`welcome.*` 专属邀请页
- 数据 `data/`（已 gitignore）：`couple.db`(+wal/shm)、`admin.json`、`uploads/`
- `tools/` 下约 20 个手写测试脚本，`node tools/test-xxx.js` 直接跑，靠环境变量指向临时实例

---

## 2. 接手后前三件事

1. **把后端跑起来**：`cd DuoSpace_Web && node server.js`（Node 22.5+）。要换端口用 `PORT=xxxx`。
2. **App 联调构建**（指向本机后端，注意端口用你自己起的那个）：
   ```bash
   ./gradlew assembleDebug -PapiBaseUrl="http://10.0.2.2:4199"
   ```
   `10.0.2.2` 是模拟器看到的宿主机。机制在 `app/build.gradle.kts:8` → `BuildConfig.API_BASE_URL` → `data/Urls.kt:6`。
3. **只读这三份文档**，其余先别信：`docs/CHANGELOG.md`、`docs/RELEASE.md`、`DuoSpace_Web/HANDOFF.md`。原因见 §6。

---

## 3. 硬约束（不可回退的决定，都付过代价）

| 约束 | 为什么 |
| --- | --- |
| **App 只调 HTTP 接口，绝不直连数据库** | 两端必须共用一套后端，数据双向互通。绕过接口会让网页侧看不到、配额算不准 |
| **用户、邀请码、2FA、配额沿用 Web 侧已有的那一套，不另建** | 曾经评估过在 App 侧做一套本地账号，结论是必然分叉。改动账号体系前先回去看 `DECISIONS.md` |
| **登录态是 Cookie（`cs_token`），App 自己持久化** | 后端 `SameSite=Lax` + HttpOnly，App 用 `PersistentCookieJar`（`SessionStore.kt:18`）。`/uploads/*` 下载同样要带 Cookie |
| **时间统一按北京时间显式展示**，不依赖浏览器/设备时区 | 跨端一致性；两端算法要一样 |
| **液态玻璃只用于导航/卡片/弹窗/登录，正文保持可读** | 早期整页玻璃版被否，可读性差 |
| **构建基线：0 条 `WARNING:`、0 条 `w:`、0 条 `e:`** | v1.2.4 专门清零过一次。新增代码不能把告警加回来 |
| **release 构建绝对不能带 `-PapiBaseUrl`** | 带了就把测试地址打进生产包。§10 的自检步骤会扫 dex 兜底 |
| **每次更新必须给：具体修改清单 + 修复了哪些问题 + `versionName`/`versionCode` 递增** | 写进 `CHANGELOG.md` 和 `RELEASE.md`，不递增版本号等于没交付 |
| **新 UI / 大改版先出本地预览，选定后再实现** | 直接改原生页返工成本太高，历史上返工过 |

---

## 4. App 侧要点

### 4.1 当前发布物

| 项 | 值 |
| --- | --- |
| APK | `release/DuoSpace-v1.4.0-release.apk` |
| 大小 / SHA-256 | 25,786,955 B / `eaaf6efd4c4b1720b007ba5497b659b5803a4f171c1f268f0a1a70e21c45b87f` |
| 内置 API | `https://love.emptycity.icu` |
| 请求头 UA | `CoupleSpaceApp/<versionName> (Android <系统版本>; <Build.MODEL>)`（v1.2.7 起）；后台「设备访问」靠它显示机型与安卓版本 |
| 签名 | 自签 `CN=DuoSpace`，证书 SHA-256 指纹 `a96f99f3b8d3105afa1b9a477cbb2633f603c45facba8a166f9016612c3514c9` |

v1.0.0～v1.4.0 同一证书，可直接覆盖升级。**非商店签名**：设备上装过 debug 版时，装 release 要先 `adb uninstall icu.emptycity.couple`（签名不同装不上，且会丢掉 debug 的登录态）。

> ⚠️ v1.4.0 的语音留言依赖后端：服务端要有 `notes.audio_url` / `audio_ms` 两列和 `/api/notes` 的语音分支。
> 线上后端未升级前，App 发语音会失败（文字留言不受影响）。

### 4.2 外观系统

外观组合（4 方案 / 5 背景 / 5 强调色 / 4 滑杆 / 2 开关 / 2 种首页布局 / 2 种纪念日列表 / 照片溶解），全部落在 `data/ThemeStore.kt`，SharedPreferences 键 `couple_theme_v1`。目录见 `docs/UI_OPTIONS.md`（这份是准的）。
注意「动效」开关不只控制页面转场，**也控制开屏动画**（关掉时开屏只静态停 220ms）。

### 4.3 图标与开屏（v1.2.5 定稿，含算法）

- 原图：`design/launcher-icon-src.webp`（1254²）、`design/splash-src.webp`（900×1600）
- 生成脚本：`design/tools/build-icon.js`、`design/tools/build-splash.js`（需 `npm i sharp`）
  重跑产出的 11 个资源文件与当前 APK 里逐文件 md5 一致，改素材直接改脚本参数重跑。
- **自适应图标安全区**：108dp 画布、66dp 保证可见圆（半径 0.306 画布）、72dp 常见遮罩。
  原图爱心离中心 0.388，直接贴必被切。解出 **S=0.95 / D=0.78 / OFF=0.075**（前景按 0.78 直径裁成圆盘，落在 0.95 缩放的场景上，整体下移 0.075），背景用同源放大 1.45 + σ=边长×0.11 的模糊满幅板。圆形窗口裁切同时消掉了原图白色圆角方块的四个角。
- monochrome 主题层是**手绘 SVG**（爱心 + 两个带耳朵的猫头），不是从原图提取的——试过亮度阈值和拉普拉斯两种自动提取，结果都不能看。
- 开屏分比例：`screenHeightDp/screenWidthDp >= 1.55` → `Crop` 铺满；否则 `Fit` + 预烘焙模糊底 `splash_backdrop.webp`（240×427，1.1KB）。**不要改成运行时 `Modifier.blur()`**，冷启动首帧多付一次模糊。
- 开屏只在冷启动出现一次：`AppRoot.kt:61` 的 `rememberSaveable splashShown`。调试时反复重启看不到，是因为状态被恢复了。
- 系统启动屏（Android 12+）在 `values-v31/themes.xml`：底色 `@color/splash_sky` = `#96B8FC`（取自插画天空），图标直接用 `@mipmap/ic_launcher`，`IconBackgroundColor` 透明。

### 4.4 语音留言（v1.4.0）

- 心语页三个标签：**留言 / 语音 / 清单**（`ui/screens/HeartScreen.kt`）。按 `note.audioUrl` 是否为空分流，
  文字列表里不混语音，首页统计仍把语音算进「N 条留言」。
- 录音：`ui/components/VoiceRecorder`（`MediaRecorder`，MPEG_4 + AAC、64 kbps、44.1 kHz，写 `cacheDir/voice-<ms>.m4a`）。
  上限 60 秒由 `LaunchedEffect` 每 100ms 轮询到点自动停止；麦克风权限在点「开始录音」时才申请，拒绝只提示不崩。
- 上传：整段读成 `data:audio/mp4;base64,...` 塞进 `POST /api/notes`（沿用图片那套 JSON base64，**不是 multipart**）。
  60 秒约 480 KB，base64 后约 640 KB，远低于 16 MB body 上限；服务端另有条内 4 MB 与 MIME 白名单。
- 播放：**不要把 `/uploads/...` 直接交给 `MediaPlayer`**。`/uploads` 需要登录凭证，原生播放器不带 Cookie，
  结果是 30 秒超时后 `error(1,-2147483648)`。现走 `AppViewModel.fetchVoiceFile()` → 用已登录的
  `CoupleApi.downloadMedia()` 下到 `cache/voice-cache/`（同名命中不重下）→ 本地文件播放。
- 删除：自己的语音在气泡右上「⋯」删除，服务端会连 `uploads/voice-*.m4a` 一起删掉。

---

## 5. Web 后端要点

### 5.1 接口分组（路由集中在 `server.js:1600-1694`）

- **免登录**：`/api/auth/config`、`register`、`login`、`login-2fa`、`remember`、`logout`、`GET /api/welcome?code=`
- **需登录**：`/api/me`、`/api/home`、`/api/profile`、`/api/space`、`/api/account/password`、`/api/account/2fa/setup|enable|disable`、`/api/photos`、`/api/albums`、`/api/notes`、`/api/draft`、`/api/todos`、`/api/dates`、`/api/welcome-page`、`POST /api/device-hint`
- **管理员**（`admin_token` Cookie）：`/api/admin/*`
- **`/uploads/*` 需要登录且校验文件归属空间**（`server.js:1712-1739`）——图片下载也是鉴权接口，不是静态目录

两个容易踩的返回约定：开了 2FA 时 `login` 返回 **200 但不下发 Cookie**，body 里是 `needs2fa + challenge`；`challenge` 存在进程内存 Map（`server.js:568`），**服务重启后所有待验证登录作废**，App 要能处理 `401 验证已过期`。

### 5.2 上传与配额

单图 **9MB**（`MAX_UPLOAD_BYTES`，`server.js:16`）、JSON body 上限 16MB（超出 413）。
**图片不是 multipart，是 JSON 里的 base64 data URL**（`server.js:1243-1246`）——想换 multipart 得两端一起改。
文件名 `<prefix>-<base36时间戳>-<16hex>.<ext>`，prefix 为 `photo`/`avatar`/`date`，只收 PNG/JPG/WebP。
语音走同一套：prefix `voice`，**单条 ≤ 4 MB**，MIME 白名单 mp4/m4a/aac/mpeg/ogg/webm（v1.4.0）。
配额按空间内被引用的文件实际字节汇总（15 秒缓存），默认 512MB，后台可调 1–10240MB。
> 新增一类可上传文件时，**`uploadOwnerSpace()` 和 `spaceUploadUrls()` 两处都要加**：前者决定 `/uploads/<文件>` 登录后能不能下载（漏了就 404），后者决定它算不算进已用容量（漏了就白占磁盘不计费）。v1.4.0 一开始就漏了 `notes.audio_url`。

### 5.3 数据边界（只说结构，不含任何真实值）

邀请码 = `spaces.invite_code`（6 位、去易混淆字符、UNIQUE）；TOTP = `users.totp_secret` + `totp_enabled`；
站点创建码 = `site_settings.site_creation_code`，可被环境变量 `SITE_CREATE_CODE` 覆盖（覆盖后后台禁止轮换）；
配额 = `spaces.storage_quota_mb`；管理员口令 = 文件 `data/admin.json` 的 `hash`（scrypt）。

### 5.4 手工初始化步骤（没有这些就没法从零重建）

1. 首个注册的账号**自动成为管理员**；
2. 之后要用该账号登录前台，再去 `/admin` 设后台密码；
3. `data/admin.json` 丢了只能重设，**每日自动备份不包含这个文件**；
4. 环境变量只有 `PORT` / `HOST` / `DATA_DIR` / `SITE_CREATE_CODE`，**没有 `.env` 机制**。

### 5.5 部署实况

Nginx（80→443 + 反向代理）→ `127.0.0.1:4173` Node → systemd 单元 `couple-space`。
**Nginx 配置、systemd 单元、备份脚本本体都只在服务器上，仓库里只有模板**：
`/etc/nginx/sites-available/love-emptycity.conf`、`/usr/local/bin/couple-backup.sh`、`/etc/cron.d/couple-backup`（每日 03:00 UTC 备份、03:20 UTC 推网盘；本地留 3 份、云端留 3 份、手机 30 份）。
部署方式是 **scp 覆盖 + `systemctl restart`**，没有 CI、没有 Docker、没有 `deploy.sh`。
`clientIp()` 取 `X-Forwarded-For` **最后一跳**，反代头写错会让限流和日志全部失真。

**线上现状（2026-11-05 起 = 阿里云香港）**：代码 `/opt/couple-space`，Nginx（80→443 + 反代）→ `127.0.0.1:4173` Node → systemd `couple-space`。登录方式变了：**同一把 key 只能用 `root@`**（`ubuntu@` 直接 Permission denied），`ubuntu`（uid 1000）只跑 cron 备份与 syncthing。
已含语音留言（`notes.audio_url` / `audio_ms`、`/api/notes` 语音分支、语音 MIME、`/uploads` 归属与配额纳入语音），资源戳 `?v=20261024a`。`sudo DOMAIN=love.emptycity.icu /usr/local/bin/couple-verify.sh` **17 项全过**；`users=10 photos=6 uploads=11`。
部署方式仍是 **scp 覆盖 + `systemctl restart`**。**不要在新机上跑 `deploy/install.sh`**：它 177 行会重写 nginx 站点配置，而新机现有 vhost 与证书是好的。

**换服务器踩到的两件事（都写进了 `DuoSpace_Web/更改清单.md` v2026.11.05-a）**
- **域名解析到未接入备案的大陆节点会被阿里云整段拦掉**：80 返回 `Non-compliance ICP Filing` 阻断页（`Server: Beaver`），443 是**带 SNI 的 TLS 握手被 RST**。网页看着正常是因为浏览器可能走代理/缓存，**App 用 OkHttp 必被拦**，表现为「网络好像走不通」。排查三板斧：`curl http://域名/api/auth/config` 看是不是阻断页 → 本机 `nslookup` 与 `nslookup 域名 223.5.5.5` 对比新旧 IP → `curl --resolve 域名:443:新IP` 单独验新机。
- **Syncthing 两端大版本必须一致**：服务器 1.30.0 + 手机 2.1.7 会每 ~9 秒 `reset by peer`，而 `connected=true`、`completion=100` 全都看着正常。判据 `journalctl -u syncthing | grep -cE "lost primary|reset by peer"`；2.x 只在 apt 的 **candidate** 通道。

---

## 6. 文档现状与可信度 ⚠️

**这是接手最容易翻车的地方**：`docs/` 里除本页与 `CHANGELOG.md`/`RELEASE.md` 外，多数文档停留在 v0.1.0 骨架期，写着「只有 PlaceholderScreen、未联网、lint 1 error/19 warning、没有 release 签名、真机未测」——**这些现在全部不成立**。

| 可信度 | 文档 | 说明 |
| --- | --- | --- |
| ✅ 入口 | `HANDOVER.md`（本页）、`CHANGELOG.md`、`RELEASE.md` | v1.3.3 时态，事实源 |
| ✅ 准 | `UI_OPTIONS.md`、`DECISIONS.md` | 专项清单/决策台账基本成立；`DECISIONS.md` 的 **D-014「只发 debug、release 签名后置」已被推翻** |
| 🟡 已校正 | `README.md` | 2026-10-23 已加过期声明、阅读顺序，快速事实表跟到 v1.2.6，并把 APK 路径/哈希那一行改成指向 `RELEASE.md`（少一份复制就少一处过期）；v0.1.0 原文保留并标注为历史 |
| ⚠️ 需求可用、状态列过期 | `REQUIREMENTS.md` | 条目与验收标准仍是权威，但状态列全是「未开始」 |
| ❌ 过期 | `PROJECT_OVERVIEW.md`、`ARCHITECTURE.md`、`CODE_MAP.md`、`DEPENDENCIES.md`、`BUILD_GUIDE.md`、`BUILD_LOG.md`、`TEST_REPORT.md`、`TODO.md`、`TASK_TIMELINE.md`、`TROUBLESHOOTING.md`、`sessions/CURRENT.md` | 全部 v0.1.0 快照。`CODE_MAP.md` 把整个 `ui/screens/*`、`data/*` 列成「尚不存在」；`DEPENDENCIES.md` 还写 AGP 8.13.2 + 外部 kotlin 插件；`BUILD_LOG.md` 四条结论（release 未构建、无签名、lint 1 error/19 warning、真机未测）现在全部不成立；`TASK_TIMELINE.md` 交付物停在 v1.0.0 的旧 SHA |

**建议动作**（按性价比排序）：
1. 给上表 11 份 ❌ 文档顶部各加一行「⚠️ 历史快照，现状见 `HANDOVER.md` + `CHANGELOG.md`」——10 分钟，先止住误导；
2. 重写 `CODE_MAP.md`（唯一该保留权威性的文件清单）和 `BUILD_GUIDE.md`；
3. 合并 `BUILD_GUIDE.md` + `BUILD_LOG.md`（内容高度重叠且都过期）；
4. `TASK_TIMELINE.md` 的「交付物核对」段删掉，改引 `RELEASE.md`（同一份 APK 事实现在被复制在 4 个文件里）；
5. `PROJECT_OVERVIEW §目标架构`、`ARCHITECTURE §2`、`CODE_MAP §5` 三处重复的架构树收敛到一处。

---

## 7. 待办与风险

### 7.1 安全 —— 建议最先处理

1. ⚠️ **邀请码曾以明文写进后端文档 —— 文档已脱敏，但线上还没换码。**
   2026-10-23 排查发现 `DuoSpace_Web` 的 `HANDOFF.md`、`README.md`、`交接说明.md`、`App开发交接文档.md` 及两个 `tools/` 脚本共 **15 处**明文写着那 6 位邀请码（能凭以加入这个私密空间的凭据）。
   已全部替换为占位符，脚本改读 `INVITE_CODE` 环境变量，工作树扫描 0 命中。
   **仍待处理**：① 线上邀请码尚未轮换——这是关键动作，去 `/admin` →「用户管理」→「换邀请码」，约 1 分钟；
   ② `git log` 历史里还有明文（该仓库无 remote、从未推送，目前只在本地磁盘，将来若要推送必须先重写历史）。
   完整步骤与连带影响见 `DuoSpace_Web/HANDOFF.md` 第 10 节第 0 条。
2. `users.totp_secret` 以 base32 **明文**入库（`server.js:941`），`sessions.token`、`admin_sessions.token` 也是明文（只有 `remember_tokens` 存了哈希）。数据库一旦泄漏，2FA 等于没有。
3. **业务写接口完全没有限流**：`rateLimit()` 的 10 个调用点全在认证类接口（`server.js:709/787/811/845/912/933/952/967/1784/1804`），`POST /api/photos|notes|todos|dates|draft|welcome-page` 一个都没有。而且限流桶在进程内存（`:120`），重启清零、多实例不共享。
4. `POST /api/account/2fa/setup` 会把密钥直接返回给客户端（`:944-948`）——**别把这个响应写进日志**；`/api/admin/reset-password` 会**静默关掉该用户的 2FA**（`:2466-2469`）。
5. 每日备份不含 `data/admin.json`；`pruneLogs` 只保留最近 1 万条访问日志，审计证据会自动消失。
6. 后台设备页会出网调 `http://ip-api.com/batch`（**明文 HTTP**，`:2164`）做归属地，ipapi 超时会拖慢 `/api/admin/devices`。

### 7.2 明确的小 bug

- ~~App 的 User-Agent 写死成 `CoupleSpaceApp/0.1.0 (Android)`，后台设备列表永远显示旧版本~~ —— **v1.2.6 已修**，改成拼 `BuildConfig.VERSION_NAME`（`data/CoupleApi.kt:415`）。
  留一条注意：后端设备指纹是 `deviceHash(IP + UA)`（`DuoSpace_Web/server.js:2088`），**UA 一变，同一台手机在后台「设备访问」里就是条新设备**，旧记录上手动起的名字不会跟过来。这次已因此产生一条新记录，属预期；别再往 UA 里塞会频繁变动的东西。
- 后端文档里的路径/默认值有残留：`HANDOFF.md:174` 指向已不存在的 `deepseek-harness/.../couple-space`；`tools/deploy-check.js:13` 仍默认旧 IP 前缀路由。

### 7.3 质量欠账

- **物理真机一次都没测过**（全部验证在 emulator-5554 1280×2856）。用户主力机是小米 15 Pro。
- release 包没装过模拟器（会连带卸掉已登录的 debug），运行时验证一直由同源码 debug 完成。
- **没有任何单元测试**（`NO-SOURCE`）。时间换算、错误映射、深链解析这几个纯函数最该先补。
- `lintDebug` 在 v1.2.4 后是 0 告警，但从未单独跑过 `lint` 全量报告。
- 无障碍（TalkBack、大字体）、平板/横屏适配、截屏保护、生物识别锁、推送通知、API 分页、离线草稿冲突处理 —— 全部未做。

### 7.4 上线前还差的（非代码）

隐私政策、注册模式改为创建码/关闭、备案、商店签名与截图描述。

---

## 8. 踩过的坑（新人最容易再撞一次）

**联调**
- 模拟器看宿主机只能用 `10.0.2.2`，不是 `127.0.0.1`；`localhost` 在 dex 扫描里必须 0 命中。
- release 与 debug 同包名不同签名，装 release 会卸掉 debug 并丢登录态 → 所以运行时验证一律用 debug。
- 冷启动验证看 `adb shell am start -W` 的 `LaunchState: COLD` / `TotalTime`，配合 `logcat -d -b crash`。
- 想知道**请求头/接口行为改没改**，别猜：装 debug 包跑一下，直接读本机测试后端 `data/couple.db` 的 `access_logs`（列只有时间/IP/方法/路径/状态/耗时/UA，不含任何凭据），
  修复前后的记录在同一张表里能对照出来。`node:sqlite` 用 `{readOnly:true}` 打开，不会跟服务抢写锁。
- **`/uploads/*` 不是公开静态目录**：要登录凭证或 `/api/media/sign` 的短时签名。所以任何不带头的播放器（`MediaPlayer`、原生 `Image`、`curl` 裸取）都会拿到 401/超时。
  App 侧要么走带 Cookie 的 OkHttp 下载后本地播（v1.4.0 语音就是这么做的），要么用签名地址。
- **新增一类可上传文件必须同时改两处**：`uploadOwnerSpace()`（不改→登录了也 404）和 `spaceUploadUrls()`（不改→不占配额，磁盘被白吃）。v1.4.0 两处都漏过一次。
- **备份链的静默断点**：`install.sh` 若把 `/etc/couple-space` 建成 root 700，cron 以 `ubuntu` 跑的 `upload-webdav.sh` 就读不到 `backup.env`，
  网盘同步从此每天失败一次而服务本身毫无异常（10-24 就这么断了 6 小时才发现）。跑 `couple-verify.sh` 要**带 sudo**，
  否则它自己也会误报「nginx -t 失败 / 没有证书 / 未启用网盘同步」——那三项都是权限读不到，不是真坏。

**UI 验证**
- `adb exec-out screencap` 的 raw 流**有 16 字节头**，之后才是 RGBA_8888；这台模拟器单次抓屏 500–1600ms，**根本抓不住 1 秒级的动画**。
- 要看动画，把 `adb shell settings put global animator_duration_scale 10`（Compose 的 `tween` 会跟随这个缩放），逐帧抓完**记得改回 1.0**。
- 设备侧循环抓屏比宿主机循环快：`adb shell "( for i in ...; do screencap -p /sdcard/x/cap_$i.png; done & ) ; am start ..."` 再整体 pull。
- **不要按 Read 工具显示的截图缩放去反推点击坐标**，一律 `uiautomator dump` 拿真实 bounds。
- 整屏均值/中心取色会被内容布局骗（首页中心正好落在渐变背景带上，多帧哈希会「看起来一样」）——判断有没有变化要看图，不要只看哈希。

**素材生成（sharp）**
- `.composite()` **会替换**整个 overlay 列表，多个叠加必须在一次调用里传数组。
- 输入比底图画布大会被直接拒绝，先 `extend` 加边距再 `extract` 开窗。
- `.blur(0)` 抛错（σ 最小 0.3）；`modulate()` 要 Int 不要 Long。
- Read 工具打不开 `.webp`，先转 PNG 再看。

**构建**
- `aapt` 在中文路径下报 Illegal byte sequence，复制到 ASCII 路径再跑。
- 首次构建不能 `--offline`。
- **dex 字符串扫描必须把 `classes.dex` 和 `classes2.dex` 一起扫**。本项目 App 代码（含 `https://love.emptycity.icu`、`CoupleSpaceApp/`）落在 `classes2.dex`，
  只扫 `classes.dex` 时四项检查会**全部 0 命中、看起来像通过**——这是假通过，比报错更危险。
  release 还开了 `optimizeReleaseResources`，`unzip -l` 看到的资源名是缩短过的，查资源要用 `aapt2 dump resources`。

---

## 9. 备份与回退

`backups/YYYYMMDD-HHMM-英文kebab描述/`（**北京时间、分钟级**），同级 `backups/README.md` 维护索引表。
每份含 `app-src/`、`docs/`、`design/`、四个 gradle 脚本。当前 19 个快照，最新 `20261024-1735-v1.4.0-voice-notes`。
**整个工程不在 git 里**（`DuoSpace_App` 无 `.git`），备份目录就是唯一的回退手段——重大改动前先做快照。

---

## 10. 发一个版本的标准动作

```bash
# 1. 先备份当前源码（无 git，靠目录快照）
#    backups/YYYYMMDD-HHMM-vX.Y.Z-描述/  +  backups/README.md 加一行

# 2. 升版本号：app/build.gradle.kts  versionCode +1 / versionName 更新

# 3. 联调构建 + 真机/模拟器验证
./gradlew assembleDebug -PapiBaseUrl="http://10.0.2.2:4199"

# 4. 生产构建（绝对不要带 -PapiBaseUrl）
./gradlew clean assembleRelease --console=plain
```

发布前自检，四项全过才算完成：

| 检查 | 命令 | 期望 |
| --- | --- | --- |
| 告警基线 | 看构建输出 | `WARNING:` 0、`w:` 0、`e:` 0 |
| 测试地址残留 | **合并所有 dex**：`for d in classes*.dex; do unzip -p app-release.apk $d; done > /tmp/all.dex`，再 `grep -aFo "10.0.2.2" / "localhost"` | 各 0 命中（**必须 `-F` 定长匹配**，正则里的 `.` 会假命中；**只扫 `classes.dex` 会假通过**） |
| 生产域名 | `grep -aFo "https://love.emptycity.icu" /tmp/all.dex` | 恰好 1 命中（裸 host 会有 2 处，另一处是深链的 host 常量，正常） |
| 签名未变 | `apksigner verify --print-certs` | 指纹等于 §4.1 那串 |

然后：拷到 `release/DuoSpace-vX.Y.Z-release.apk` → 算 SHA-256/大小 → 写 `CHANGELOG.md`（Added/Changed/Fixed/Verified 四段）→ 更新 `RELEASE.md` §1 全部字段 → 清理临时文件。

---

## 11. 敏感信息红线

以下内容**永远不要**写进文档、仓库、聊天、APK、日志：

- keystore 文件内容、`storePassword` / `keyPassword` / alias（凭据在 gitignored 的 `keystore.properties`，构建脚本条件读取）；
- 后台管理员密码、数据库密码、SSH 私钥（连**路径 + 公网 IP** 的组合也不要写）；
- Cookie、rememberToken、**邀请码**、站点创建码；
- 生产数据库文件。

签名证书的 SHA-256 指纹**不是**秘密，可以记录（用于确认覆盖升级兼容）。
测试后端地址与测试邀请码会出现在模拟器截图里，不要往文档和聊天里传播——`CHANGELOG` 里统一写「本机 4199 测试后端」。

---

## 12. 索引

| 想知道 | 看这里 |
| --- | --- |
| 逐版本改了什么 | `docs/CHANGELOG.md` |
| 当前包/签名/哈希 | `docs/RELEASE.md` |
| 外观有哪些选项 | `docs/UI_OPTIONS.md` |
| 为什么这么设计 | `docs/DECISIONS.md`（注意 D-014 已作废） |
| 需求与验收标准 | `docs/REQUIREMENTS.md`（状态列过期，条目仍权威） |
| 后端接口/表/部署实况 | `DuoSpace_Web/HANDOFF.md`（最全，但先处理 §7.1-1） |
| 后端怎么部署/运维 | `DuoSpace_Web/构建部署指南.md`、`维护手册.md` |
| 工时与历史 | `docs/TASK_TIMELINE.md`、`docs/BUILD_LOG.md`（**仅历史，勿当现状**） |
