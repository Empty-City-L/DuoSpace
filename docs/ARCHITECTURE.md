# 架构说明（ARCHITECTURE）

> 最后更新：2026-10-22 03:13（北京时间）  
> 本文同时描述 **当前已存在架构** 与 **目标架构**。未创建的目录/组件会明确标注 `planned`，不要误以为已经实现。

---

## 1. 当前真实架构（actual）

```
┌──────────────────────────────────────────────┐
│ Android App (debug APK)                      │
│                                              │
│ MainActivity : ComponentActivity             │
│  └─ enableEdgeToEdge()                       │
│     setContent {                             │
│       CoupleSpaceTheme (MaterialTheme)       │
│         PlaceholderScreen()                  │
│           ├─ 渐变背景                        │
│           ├─ 两个 blur 光斑                  │
│           └─ 一张半透明占位卡                │
│     }                                        │
│                                              │
│ 没有网络、没有登录、没有本地数据库、没有导航 │
└──────────────────────────────────────────────┘

design/（HTML/CSS/JS，不进入 APK）
└─ index.html + preview.html/css/js
   └─ A/B 两套可点击视觉预览
```

### 关键事实

- 单 Activity；`minSdk 31`、`targetSdk 36`、`compileSdk 36`。
- UI 使用 Jetpack Compose + Material3；没有 Fragment、没有 XML 布局。
- `app/build.gradle.kts` 已声明 OkHttp、Coil、Lifecycle、Coroutines，但源码尚未使用。
- `AndroidManifest.xml` 声明了 `INTERNET` 权限、HTTPS-only 网络安全配置、`/for/` 深链 intent filter。
- `allowBackup=false`；无 FileProvider；无推送；无后台服务。
- APK 内的 `MainActivity` 只显示占位卡，这是当前唯一原生界面。

---

## 2. 目标架构（planned）

### 2.1 分层

```
presentation (Compose)
├─ AppShell / Navigation
├─ screens (Home/Album/Dates/Heart/Settings/Auth)
├─ components (LiquidGlass, SolidCard, Input, Sheet, PhotoTile, ...)
├─ theme (colors/type/shape/glass tokens)
└─ viewmodels (StateFlow<UiState>, events)

data
├─ ApiClient (OkHttp + CookieJar + JSON)
├─ SessionStore (Cookie + rememberToken 安全存储)
├─ repositories (Auth/Home/Album/Note/Todo/Date/Space)
├─ models (User/Space/Photo/Album/Note/Todo/DateItem/HomePayload)
├─ ImageLoader (Coil + OkHttp，附带 Cookie)
└─ upload (Bitmap 解码/缩放/JPEG/base64)

app
├─ MainActivity
├─ CoupleSpaceApp (root composable)
└─ deep link handler
```

> 目录名/包名只是建议；实现时应以 `CODE_MAP.md` 同步更新为准。

### 2.2 导航信息架构（设计预览采用，待用户确认）

```
Bottom Navigation (5)
├─ 首页 Home
├─ 相册 Album
├─ 纪念日 Dates
├─ 心语 Heart
│  ├─ 留言 Notes
│  └─ 清单 Todos (segmented)
└─ 我的 Settings

AuthFlow (全屏，登录前)
├─ 登录
├─ 创建空间
├─ 邀请码加入
└─ 2FA challenge
```

设计理由：网站有 6 个入口，5 个 tab 更适合移动端；把“留言/清单”合并进“心语”，保留功能完整。此信息架构**尚未得到用户最终确认**。

---

## 3. 数据流

### 3.1 登录 / 自动登录

```
App 启动
  ├─ GET /api/auth/config      → 注册模式/2FA 开关
  ├─ GET /api/me               → 有 Cookie 则直接进首页
  ├─ 失败 → 读本地 rememberToken
  │         └─ POST /api/auth/remember
  │              ├─ 成功：保存新 Cookie + 新 rememberToken
  │              └─ 401：清除 token，显示登录页
  └─ 登录页
       ├─ POST /api/auth/login
       ├─ needs2fa → POST /api/auth/login-2fa
       └─ 成功 → 保存 Cookie/rememberToken → GET /api/me
```

Cookie 处理：

- OkHttp `CookieJar` 持久化（或 WebView 之外的等价系统 Cookie 存储）。
- 登录/注册/2FA/remember 后更新 Cookie。
- 退出时清 Cookie + rememberToken。
- 所有 API 与图片请求都带 Cookie；图片请求通过同一 OkHttp client，确保鉴权。

### 3.2 首页

```
HomeScreen → HomeViewModel → HomeRepository → GET /api/home
  → HomeData(space, partner, stats, photos, notes, dates, todos)
  → UiState.Success / Empty / Error
```

天数、下一次周年、`elapsed` 文案在客户端按北京时间/日期计算；服务端返回原始字段。

### 3.3 相册 / 上传

```
AlbumScreen → GET /api/photos + GET /api/albums
PhotoPicker → 读取 content Uri
  → 解码 Bitmap
  → 普通上传：最长边 1600px + JPEG 0.86
  → 原图：保持尺寸；HEIC 转 JPEG；检查 ≤ 9MB
  → base64 data URL → POST /api/photos
  → 成功后刷新列表；失败按 401/413/429/网络分类提示
```

图片显示：

```
/uploads/xxx → 拼 https://love.emptycity.icu → Coil 请求（同一 OkHttp CookieJar）
```

### 3.4 401 / 429 / 413

- 统一错误映射层：HTTP 状态 + JSON `error` → 中文用户提示。
- 401：清会话，导航到登录；避免多个并发请求重复弹登录。
- 429：解析 `Retry-After`，按钮禁用/倒计时，不自动重试。
- 413：区分“图片超过 9MB”与“空间配额已满”。
- 网络超时：保留表单内容，提供重试。

---

## 4. 状态管理

建议：

- 每个页面一个 `ViewModel`，暴露 `StateFlow<UiState>`；Compose 用 `collectAsStateWithLifecycle()`。
- `UiState` 明确区分 `Loading / Success / Empty / Error(message)`，不要用 null 糊弄。
- 一次性事件（Toast、导航）用 `Channel/SharedFlow`，不要塞进 state。
- 写操作采用“乐观更新 + 失败回滚”或“等待成功再刷新”，二选一并在页面内保持一致。
- 跨页面共享会话：`SessionRepository` 单例持有当前用户/空间；401 时清空。

当前尚未实现任何 ViewModel。

---

## 5. 安全架构

| 项 | 现状 | 目标 |
| --- | --- | --- |
| 传输 | HTTPS-only（manifest + network config） | 保持；不允许明文/关闭证书校验 |
| 登录态 | 未实现 | Cookie + rememberToken；token 使用 Android Keystore 加密 |
| 本地备份 | `allowBackup=false` | 保持 |
| 日志 | 未实现 | 不打印密码/Cookie/token/邀请码 |
| 截屏 | 未实现 | 可选 `FLAG_SECURE`；需用户确认（会影响截图/分享） |
| 生物识别 | 未实现 | P1；可选 App 锁 |
| 深链 | Manifest intent filter | 服务端补 `assetlinks.json` 后才可自动验证 |
| 后台密码 | 不写入 App | 保持 |

> 不要为了调试把 `cs_token`、`rememberToken`、密码、邀请码写入 Logcat 或文档。

---

## 6. 与现有后端的关系

- App 是现有网站后端的第二个客户端，不复制/不分叉业务规则。
- 现有 Cookie 认证对原生请求可用；不需要 CORS。
- 当前上传是 JSON + base64，不是 multipart；首版沿用。
- 当前无分页、无推送、无 Bearer token；首版不依赖。
- 网站与 App 共享数据模型；服务端字段变更时两者都要验证。
- 既有网站代码路径：`C:\Users\foam\Desktop\项目\情侣空间web`（不要在本工程里改它）。

---

## 7. 性能与体验约束

- 液态玻璃的 `blur` 在低端机上成本高；minSdk 31 保证了 RenderEffect 能力，但仍需在真机测试滚动帧率。
- 图片列表使用 Coil 缓存 + 合适尺寸；不要在主线程解码大图。
- 首页/相册首屏避免一次性加载全部原图；缩略图优先。
- 上传前压缩，避免 9MB 原图导致内存峰值。
- 所有网络请求在 `Dispatchers.IO`；Compose 不在主线程做 JSON/解码。
- 动效遵守系统“减少动态效果”设置（Compose 可用 `LocalMotionDurationScale`/系统设置判断）。

---

## 8. 可测试性设计（目标）

- Repository 接口化，便于用 fake 实现做单元测试。
- 时间计算抽成纯函数（daysSince、nextOccurrence、elapsed），可用固定时钟测试。
- API 错误映射抽成纯函数，覆盖 401/429/413/网络异常。
- 图片压缩逻辑独立于 UI，可在 JVM 测试（需要 Android Bitmap 时用 instrumented test）。
- 深链解析抽成纯函数。
- 当前没有这些代码，先记录为设计目标。

---

## 9. 架构待办

1. 选定 A/B 后，确定 Compose 设计 token 与玻璃组件 API。
2. 建立 `data/` 与 `ui/` 目录，替换占位屏。
3. 定义 Repository 接口与错误模型。
4. 完成登录闭环后再做页面，避免所有页面各自处理 Cookie。
5. 真机验证 blur 性能与输入法/edge-to-edge 行为。
