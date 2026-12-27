# 小宇宙 · 情侣空间 App — 开发文档

> 这是 `DuoSpace_App` 这个 Android 原生工程的文档入口。  
> 最后更新：2026-10-23（北京时间）  
> 文档语言：中文；时间统一按北京时间（UTC+8）记录。

---

## ⚠️ 先从这里开始

**接手本项目请直接读 [`HANDOVER.md`](HANDOVER.md)。** 它核对了 App 与共用后端的现状，并列出本目录里哪些文档已经过期。

下面这一段「先看这一行」以及本目录大多数文档，写于 v0.1.0 骨架期（2026-10-22 03:1x），
其中「业务功能尚未实现」「lint 未通过」「没有 release 签名」等结论**早已被推翻**
（当前为 v1.3.4 / versionCode 17，功能完整，release 已签名并多次构建，构建 0 告警）。
现状事实一律以 `CHANGELOG.md` 与 `RELEASE.md` 为准。

## 历史说明（v0.1.0 时点原文，保留备查）

**当前 APK 是原生工程骨架 + 占位屏，不是完整 App。**  
登录、首页、相册、纪念日、留言、清单、设置等业务功能尚未实现；`design/` 下有两套可点击的液态玻璃 HTML 视觉预览，等用户选定 A/B 后再进入正式 UI 实现。

- 构建结果：`BUILD SUCCESSFUL`，debug APK 已生成并确认存在。
- 单元测试：`testDebugUnitTest` 为 `NO-SOURCE`（仓库里没有单元测试源码）。
- Lint：**未通过**；1 个 error（`local.properties` 的 Windows 路径转义）+ 19 个 warning。详见 `TEST_REPORT.md`。
- 真机测试：未执行（本轮 `adb devices` 为空）。
- 视觉方案：A/B 尚未选定，见 `design/index.html`。

---

## 新对话 / 新接手者的阅读顺序

1. **`HANDOVER.md`** — 交接总纲：现状、硬约束、两端工程地图、待办与风险、踩过的坑。
2. **`CHANGELOG.md`** — 逐版本实际变更（Added/Changed/Fixed/Verified），现状事实源之一。
3. **`RELEASE.md`** — 当前版本号、APK 路径/大小/SHA-256、签名、发布前检查。
4. **`DECISIONS.md`** — 为什么这么设计（D-001…D-014；注意 D-014 已被推翻）。
5. **`REQUIREMENTS.md`** — 功能条目与验收标准仍权威；**完成状态列已过期**。
6. **`UI_OPTIONS.md`** — 外观选项目录，基本准确。
7. 后端侧看 `DuoSpace_Web/HANDOFF.md`（最全）、`构建部署指南.md`、`维护手册.md`。

以下 12 份是 **v0.1.0 骨架期的历史快照，内容大多已不成立**，只在追溯历史时看：
`PROJECT_OVERVIEW.md`、`ARCHITECTURE.md`、`CODE_MAP.md`、`DEPENDENCIES.md`、`BUILD_GUIDE.md`、
`BUILD_LOG.md`、`TEST_REPORT.md`、`TODO.md`、`TASK_TIMELINE.md`、`TROUBLESHOOTING.md`、`sessions/CURRENT.md`。
其中 `CODE_MAP.md` 本该是文件清单权威，但目前漏掉了全部业务源码与 v1.2.5 新增文件，**优先重写它**。

---

## 快速事实表（v1.3.4）

| 项目 | 值 |
| --- | --- |
| 应用名 | 小宇宙（`app_name`） |
| 工程名 | CoupleSpaceApp / DuoSpace_App |
| 包名 / applicationId | `icu.emptycity.couple` |
| 版本 | `1.3.4`（versionCode `17`） |
| 构建类型 | release（已签名）；联调用 debug |
| minSdk / targetSdk / compileSdk | 31 / 36 / 36 |
| 技术栈 | Kotlin + Jetpack Compose + Material3 + AndroidX |
| Gradle / AGP / Kotlin | 9.8.0 / 9.4.1（内置 Kotlin）/ 2.2.10 |
| Compose BOM | 2026.06.01 |
| 告警基线 | `WARNING:` 0、`w:` 0、`e:` 0 |
| 当前发布 APK | **不在这里抄** —— 路径 / 大小 / SHA-256 只写在 `RELEASE.md` §1，避免同一事实散在多个文件里过期 |
| 设计预览入口 | `design\index.html`；图标/开屏生成脚本在 `design\tools\` |
| 服务端（共用后端） | `https://love.emptycity.icu`，工程在 `C:\Users\foam\Desktop\Projects\DuoSpace_Web` |

> APK 的路径、大小、哈希会随下一次构建变化；以 `RELEASE.md` 的最新记录为准。  
> 本套文档不记录任何密码、Cookie、邀请码、站点创建码、SSH key、keystore 或签名口令。

---

## 工程根目录

```
C:\Users\foam\Desktop\Projects\DuoSpace_App
├─ app/                  Android 应用模块
├─ backups/              源码快照（本工程不在 git 里，这是唯一回退手段）
├─ design/               美术原图、HTML 预览、图标/开屏生成脚本（design/tools/）
├─ docs/                 本套开发文档
├─ keystore/             release 签名库（已被忽略，不进仓库）
├─ release/              各版本签名 APK
├─ build.gradle.kts
├─ settings.gradle.kts
├─ gradle.properties
└─ local.properties      本机 SDK 路径（不提交、不写进文档内容）
```

共用后端与网页工程在 `C:\Users\foam\Desktop\Projects\DuoSpace_Web`（早期路径 `Desktop\项目\情侣空间web` 已不存在）。
App 只复用它的后端 API，不要为了适配 App 去改它的业务逻辑，也不要在 App 侧另建一套账号/配额。

---

## 文档维护约定

- 每次**构建、测试、修复、改依赖、改架构、改发布配置**后，更新对应文档。
- 未完成 / 未运行 / 失败的内容必须明确写出来，不能写成通过。
- 构建进行中写“进行中”，成功后才写“成功”；APK 必须确认文件存在后才写“已生成”。
- 路径用反引号；时间用北京时间；不要写敏感数据。
- 设计相关变更要同时更新 `DESIGN` 说明（目前放在 `REQUIREMENTS.md` 的 UI 约束和 `DECISIONS.md`）。
