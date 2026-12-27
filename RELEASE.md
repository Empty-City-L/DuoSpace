# RELEASE

> 2026-10-24 ｜ v1.2.3（versionCode 6）

## 1. 当前发布物

| 项 | 值 |
| --- | --- |
| APK | `release/DuoSpace-Admin-v1.2.3-release.apk` |
| 交付副本 | `Desktop/正式版APK/20261024-小宇宙v1.3.3-后台v1.2.3/DuoSpace-Admin-v1.2.3-release.apk` |
| 大小 | 24,312,034 B |
| SHA-256 | `c67ab791a5a55464e5779acc863525ed775834dfdf0ecce9e940c72df13b026c` |
| 包名 | `icu.emptycity.couple.admin` |
| 版本 | 1.2.3（6） |
| 内置默认 API | `https://love.emptycity.icu` |
| 请求头 UA | `DuoSpaceAdmin/<versionName> (Android)` |
| 签名证书 | 自签 `CN=DuoSpace Admin` |
| 证书 SHA-256 | `d2e29bbef7a4806d343d5c3a035025061d05731dd39bd3c37b0b0e363b974369` |
| minSdk / targetSdk | 31 / 36 |

> 管理端与用户端是不同包名、不同证书，可共存。安装过 debug 版时，装 release 前需先 `adb uninstall icu.emptycity.couple.admin`（签名不同，且会清掉 debug 的登录态）。v1.0.0 起证书未变，1.2.3 可直接覆盖升级旧正式版。

## 2. 本版变更

- 后台 App 移除「给 TA 的专属启动页」整张卡片和相关 API 调用
- 网页后台同步移除专属页标签；`/api/admin/welcome` 已删除（访问返回 404）
- 用户端「设置 → 专属邀请页」、`/for/<邀请码>`、`/api/welcome`、`/api/welcome-page` 保留，分享和打开不受影响

## 3. 构建与自检

```bash
./gradlew clean assembleRelease --console=plain
```

发布前检查：

| 检查 | 期望 |
| --- | --- |
| 构建输出 | `WARNING:` 0、`w:` 0、`e:` 0 |
| dex 测试地址 / 测试凭据（合并所有 dex） | 均 0 命中 |
| dex 旧接口 | `/api/admin/welcome` 0 命中 |
| 明文开关 | `aapt2 dump xmltree` 中 `usesCleartextTraffic=false` |
| 签名 | `apksigner verify --print-certs` 指纹等于上表 |

## 4. 签名材料

- keystore：`keystore/duosuite-admin.jks`（alias `duosuite-admin`）
- 口令：只在 gitignore 的 `keystore.properties`，不进入文档、仓库或聊天
- 升级必须继续使用同一 keystore，否则无法覆盖安装

## 5. 发布记录

| 日期 | 版本 | APK SHA-256 | 说明 |
| --- | --- | --- | --- |
| 2026-10-24 | 1.2.3 | `c67ab791…` | 后台专属页编辑下线，用户端保留 |
| 2026-10-24 | 1.2.2 | `dc944a2b…` | 对齐新版后台：用户删除/恢复、信封完整详情 |
| 2026-10-23 | 1.2.1 | `61fe36ad…` | 信封详情二级 |
| 2026-10-23 | 1.2.0 | — | 信封列表 |
| 2026-10-23 | 1.1.0 | `537fc9d9…` | 三套外观切换 |
| 2026-10-23 | 1.0.0 | `2eb1a14f…` | 首个版本 |
