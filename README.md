# 小宇宙 · 情侣空间 Android 客户端

「小宇宙 · 情侣空间」的原生 Android 客户端，使用 Kotlin、Jetpack Compose Material3 构建，与网页版、管理端和微信小程序共用同一套后端 API。

> 当前源码版本：1.4.0；包名 `icu.emptycity.couple`；minSdk 31 / targetSdk 36。

## 功能

- 在一起天数、纪念日倒计时、已走过日子与首页概览
- 情侣相册、纪念日相册、头像上传与全屏预览
- 每日留言、心情、恋爱清单与跨设备草稿
- 可寄送、可收回的网页信封与专属邀请页
- 账号注册/登录、邀请码加入、2FA、改密与登录态恢复
- 液态玻璃视觉、多套主题、开屏与桌面图标资源

## 技术栈与目录

- Kotlin + Jetpack Compose + Material3 + AndroidX
- `app/src/main/java/icu/emptycity/couple/`：界面、ViewModel、网络、会话与本地主题存储
- `design/`：图标、开屏与可交互 UI 预览
- `docs/`：需求、架构、变更、发布与测试记录（早期文档保留历史状态，当前功能以源码和 `CHANGELOG.md` 为准）

## 构建

需要 JDK 17 与 Android SDK。发布签名从根目录 `keystore.properties` 读取，该文件及签名库不随仓库发布；未配置时只构建 debug 包或未签名 release 包。

```bash
./gradlew :app:assembleDebug
./gradlew :app:assembleRelease
```

## 说明

仓库只包含源码、设计与技术文档。签名证书、发布 APK、本机 SDK 路径、备份快照、生产数据库及账号凭据均不纳入版本控制。
