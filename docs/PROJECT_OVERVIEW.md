# 项目概览（PROJECT OVERVIEW）

> 最后更新：2026-10-22 03:13（北京时间）  
> 状态：原生工程骨架已可构建；业务功能未实现；视觉方案待选。

---

## 1. 项目是什么

“小宇宙 · 情侣空间”是一个只给两个人使用的私密空间网站（已有线上站点）。本项目是它的 **Android 原生客户端**，目标是把网站现有能力完整迁移到原生 App，并采用类似 iOS 26/27 的液态玻璃视觉。

计划覆盖的能力：

- 在一起天数、下一个纪念日、已经走过的日子
- 相册：全部 / 纪念日 / 日常 / 自建相册、上传、预览、删除
- 纪念日：新建/编辑、每年重复、倒计时/已经过去、首页展示开关、配图
- 留言：心情、发布、删除自己的留言、跨设备草稿
- 清单：添加、完成/取消、删除、进度
- 设置：头像/昵称、邀请码、空间名/开始日期、存储空间、专属邀请页、改密、2FA 状态、退出
- 专属邀请页深链（`https://love.emptycity.icu/for/<邀请码>`）

**不包含**：网站后台 `/admin`、公开注册广场、支付、第三方登录。

线上站点：`https://love.emptycity.icu`（公开地址，不含账号/密钥）。  
后端架构：Node.js + SQLite + HttpOnly Cookie；App 复用现有 API，不另建服务器。

---

## 2. 当前真实状态（不要误读）

| 模块 | 状态 | 说明 |
| --- | --- | --- |
| Android 工程 | 可构建 | Gradle + Kotlin + Compose，单 Activity |
| 原生 UI | **占位屏** | 只有一个“原生版工程已就绪”的卡片，不是业务页面 |
| 液态玻璃设计 | 预览完成 | `design/index.html` 两套 A/B 可点击 HTML |
| 设计定稿 | **未定** | 用户尚未选择 A/B |
| 网络/API | 未实现 | OkHttp 已声明但未使用 |
| 登录/会话 | 未实现 | 还没有 CookieJar / rememberToken 存储 |
| 图片加载/上传 | 未实现 | Coil 已声明但未使用 |
| 单元测试 | 无 | `testDebugUnitTest` = NO-SOURCE |
| Lint | 失败 | 1 error + 19 warnings；详见 `TEST_REPORT.md` |
| 真机运行 | 未验证 | 本轮无连接设备 |
| 发布签名 | 未配置 | 只有 debug APK |

**结论：当前 APK 只能证明工程链路可编译、可打包，不能用于真实情侣空间业务。**

---

## 3. 技术栈（实际配置）

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 语言 | Kotlin 2.2.10 | JVM target 17 |
| UI | Jetpack Compose（BOM 2026.06.01） | Material3；本机缓存对应 Compose UI 1.11.4、Material3 1.4.0 |
| 宿主 | `ComponentActivity` + `activity-compose` 1.9.0 | 单 Activity；`enableEdgeToEdge()` |
| 生命周期 | lifecycle-runtime/viewmodel-compose 2.9.4 | 已声明，尚未使用 |
| 异步 | kotlinx-coroutines-android 1.9.0 | 已声明 |
| 网络（计划） | OkHttp 4.12.0 | 已声明，未使用；计划用 CookieJar |
| 图片（计划） | Coil Compose 2.7.0 | 已声明，未使用 |
| 构建 | Gradle 8.13 + AGP 8.13.2 | wrapper 已就绪 |
| SDK | minSdk 31 / targetSdk 36 / compileSdk 36 | 用户选择 Android 12+，为了真实背景模糊 |
| 包名 | `icu.emptycity.couple` | 默认值，发布前可改 |
| 应用名 | 小宇宙 | 占位品牌名，可改 |
| 后端 | 现有 HTTPS API | Cookie 登录；无 CORS 需求（原生请求不受同源限制） |

---

## 4. 架构概览（当前 vs 目标）

### 当前实际架构

```
MainActivity (ComponentActivity)
└─ setContent
   └─ CoupleSpaceTheme (MaterialTheme)
      └─ PlaceholderScreen
         ├─ 渐变背景 + 两个模糊光斑
         └─ 一张半透明占位卡

design/ (HTML/CSS/JS) —— 独立视觉预览，不进入 APK
```

### 目标架构（计划，尚未实现）

```
MainActivity
└─ CoupleSpaceApp (Compose)
   ├─ AppShell / 5-tab navigation
   │  ├─ 首页 HomeScreen
   │  ├─ 相册 AlbumScreen
   │  ├─ 纪念日 DatesScreen
   │  ├─ 心语 HeartScreen（留言 / 清单 segmented）
   │  └─ 我的 SettingsScreen
   ├─ AuthFlow（登录 / 注册 / 邀请码加入 / 2FA）
   ├─ ui/components（LiquidGlass / SolidCard / Input / Sheet ...）
   └─ ui/theme（颜色、字体、圆角、玻璃 token）

data/
├─ ApiClient（OkHttp + CookieJar + JSON）
├─ SessionStore（rememberToken + Cookie 持久化）
├─ Repositories（auth/home/album/notes/todos/dates/settings）
└─ models（User/Space/Photo/Album/Note/Todo/DateItem/...）

domain/（可选，按实际复杂度决定是否拆）
```

> 目标架构是计划，不代表已存在对应文件。以 `CODE_MAP.md` 为准。

---

## 5. 关键外部约束

- **认证**：现有后端是 HttpOnly Cookie（`cs_token`），不是 JWT/Bearer；App 需要系统 Cookie 存储或 OkHttp CookieJar。
- **自动登录**：登录 `remember:true` 返回 `rememberToken`，需要安全存储；180 天有效。
- **上传**：现有接口接收 base64 data URL（JSON），不是 multipart；单张上限 9MB；客户端应先压缩到约 1600px / JPEG 0.86。
- **图片读取**：`/uploads/...` 需要登录 Cookie；未登录 401 是隐私保护，不是 bug。
- **时间**：留言/登录等 `createdAt` 是 UTC ISO；App 统一显式按 `Asia/Shanghai` 展示。照片/纪念日日期是不带时区的 `YYYY-MM-DD`。
- **限额**：一个空间最多 2 人；相册最多 50 个；单图 9MB；默认空间配额 512MB。
- **格式**：后端只接收 JPG/PNG/WebP；HEIC 需要客户端转码。
- **注册模式**：线上当前为完全开放；私密 App 发布前建议改为“需要创建码”或“关闭创建，只能加入”。
- **2FA**：后台总开关当前关闭；App 仍应能处理 `needs2fa` challenge，以兼容以后开启。
- **没有**：推送、API 分页、Bearer token、multipart 上传。首版不依赖这些。

---

## 6. 非目标（本版明确不做）

- 不做 WebView 套壳（已按用户要求改为纯原生）。
- 不做后台管理端。
- 首版不做 iOS。
- 首版不做推送、离线缓存、App 内后台任务。
- 首版不做多空间/多人/公开社区。
- 不修改现有后端接口（除非后续明确决定）。
- 不把任何账号密码、Cookie、邀请码、站点创建码、签名密钥写入 App 或文档。

---

## 7. 相关工程与文档

| 位置 | 用途 |
| --- | --- |
| `C:\Users\foam\Desktop\项目\情侣空间web` | 现有网站源码（Node.js + Web 前端），App 的需求与 API 参考 |
| `C:\Users\foam\Desktop\项目\情侣空间web\App开发交接文档.md` | API、认证、限制、验收清单的原始交接文档 |
| `C:\Users\foam\Desktop\项目\情侣空间web\交接说明.md` | 网站背景、部署、数据红线 |
| `design\index.html` | 两套液态玻璃视觉预览 |
| `docs\REQUIREMENTS.md` | App 功能范围与验收标准 |
