# 发布说明（RELEASE）

> 最后更新：2026-10-24 17:29（北京时间）  
> 当前版本：**1.4.0（versionCode 18）**  
> 当前发布物：**release APK（自签，指向生产 API），可本地安装使用。**

---

## 1. 当前版本信息

| 项 | 值 |
| --- | --- |
| 应用名 | 小宇宙 |
| 包名 / applicationId | `icu.emptycity.couple` |
| versionName | `1.4.0` |
| versionCode | `18` |
| 构建类型 | **release（已签名）** |
| AGP / Kotlin | AGP 9.4.1 + 内置 Kotlin（已移除外部 `kotlin-android` 插件）；构建 0 告警 |
| minSdk / targetSdk / compileSdk | 31 / 36 / 36 |
| 内置 API | `https://love.emptycity.icu`（生产；对两个 dex 逐串扫描，`10.0.2.2`、`127.0.0.1`、`localhost` 均 0 命中，`https://love.emptycity.icu` 恰好 1 命中） |
| 权限 | `INTERNET`、`RECORD_AUDIO`（v1.4.0 语音留言，首次录音时才弹窗申请） |
| 构建时间 | 2026-10-24 17:29 +0800 |
| APK 路径 | `C:\Users\foam\Desktop\Projects\DuoSpace_App\release\DuoSpace-v1.4.0-release.apk` |
| 交付副本 | 尚未交付（未拷到 `Desktop\正式版APK`，未发微信；等点名） |
| APK 大小 | 25,786,955 bytes（约 24.6 MiB） |
| SHA-256 | `eaaf6efd4c4b1720b007ba5497b659b5803a4f171c1f268f0a1a70e21c45b87f` |
| 签名 | release 自签证书 `CN=DuoSpace`（证书 SHA-256 `a96f99f3b8d3105afa1b9a477cbb2633f603c45facba8a166f9016612c3514c9`）；与 v1.0.0～v1.3.4 同证书，可直接覆盖升级 |
| 分发状态 | 本地构建完成；未上架商店、未推送真机 |

> ⚠️ **v1.4.0 依赖后端**：语音留言要服务端已有 `notes.audio_url` / `audio_ms` 两列和 `/api/notes` 的语音分支。
> 线上若还是旧版 `server.js`，App 发语音会报错（普通文字留言不受影响）。上线顺序见 `DuoSpace_Web/更改清单.md` 的 v2026.10.24-a 条。

> v1.4.0 变更：心语拆成「留言 / 语音 / 清单」三个标签；语音标签可录最长 60 秒、试听、重录、发送，语音列表点气泡播放/暂停、自己的可删除；首页「最近心事」把语音显示成 `🎤 语音留言 · 0:03`。语音走登录态 OkHttp 下载到缓存再本地播（`/uploads` 需凭证，MediaPlayer 直连会被拒）。release 仍为 0 告警 0 错误。  
> v1.3.4 变更：设置新增「界面与布局 → 首页风格」，可选 `经典 1.0`（顶栏卡 + 独立天数卡 + 2×2 统计）或 `紧凑现行`（合并大卡 + 四列统计），选择落盘、重启保持；同时把原「外观与质感」一页拆成 界面与布局 / 主题方案 / 背景与强调色 / 玻璃与动效 四个二级页。release 仍为 0 告警 0 错误。  
> v1.3.1 变更：修周年纪念两个计算 bug——① 纪念日日期在未来且开「每年」时，倒计时会指向事件之前的那一年（现改为不能早于纪念日本身）；② 2 月 29 日的周年在网页滚到 3 月 1 日、App 是 2 月 28 日，现统一夹到 2 月 28 日。release 仍为 0 告警 0 错误。  
> v1.3.0 变更：App「我的」新增「信封」——写一封信，生成 `/l/<短码>` 链接并自动复制；9 种样式、已读状态、打开与收回，全部复用网页后端的信件接口。纪念日新增「把起始日算作第 1 天」（仅「已经过去」生效）。release 仍为 0 告警 0 错误。  
> v1.2.7 / v1.2.8 变更：UA 里带上安卓版本与机型（后台设备列表能认出型号）；冷启动上报 `/api/app-open`，登录日志记「打开 App」；后台在线判定收紧到 1 分钟。  
> v1.2.6 变更：只修一处——请求头 User-Agent 从写死的 `CoupleSpaceApp/0.1.0 (Android)` 改成跟随版本的 `CoupleSpaceApp/${BuildConfig.VERSION_NAME} (Android)`，后台「设备访问」从此能看到 App 的真实版本。功能、UI、接口都没动。注意升级后该设备在后台会作为一条新设备记录出现（设备指纹含 UA）。release 仍为 0 告警 0 错误。  
> v1.2.5 变更：开屏动画 + 启动图标换成插画素材。图标重做为三档密度 PNG 自适应层（前景圆形窗口 S=0.95/D=0.78、同源模糊底板、手绘 monochrome），修掉爱心被安全区切掉和白角问题；新增 `LaunchSplash` 插画开屏（1150 ms 缩放淡入回落，按屏幕比例在 Crop 与 Fit+预烘焙模糊底之间切换，跟随设置里的动效开关），并把 Android 12+ 系统启动屏底色统一到插画天空色 `#96B8FC`。release 仍为 0 告警 0 错误。  
> v1.2.4 变更：构建告警清零——迁移到 AGP 9 内置 Kotlin、精简 `gradle.properties` 里 8 项绕道开关、剪贴板换用非弃用 API（5 处）、箭头图标改 AutoMirrored、Coil 实验 API 补 OptIn。debug 与 release 均为 0 告警 0 错误。  
> v1.2.3 变更：设置 → 外观与质感 新增「柔化溶解」开关，可在纪念日照片卡的磨砂溶解版与直角截断的经典版之间切换，默认新版，只影响纪念日卡片。  
> v1.2.2 变更：纪念日照片卡改为双层「磨砂溶解」——清晰照片先化进同图的模糊副本，模糊副本再淡出进卡片，照片高度 104dp→146dp，标题移入溶解区。修掉了 v1.2.1 底部仍可见的横向硬边。  
> v1.2.1 变更：纪念日照片卡底部加了渐隐过渡，不再硬切进卡片。  
> v1.2.0 变更：修复背景渐变的色阶断层（新增细颗粒抖动层）；首页顶部两张卡合并、统计改为单卡四列、纪念日卡排版收紧；启动图标整套重做并补上 monochrome 主题图标层。详见 `docs/CHANGELOG.md`。
> 该 release 包为**自签证书**（非商店签名），首次安装需卸载同包名的 debug 版；换正式签名需重新生成 keystore 并升 versionCode。

---

## 2. 本地安装（可选，需设备授权）

前提：

- Android 12（API 31）及以上；
- 开启开发者选项/USB 调试；
- 电脑已安装 platform-tools。

```bash
adb devices
adb install -r "C:/Users/foam/Desktop/Projects/DuoSpace_App/release/DuoSpace-v1.4.0-release.apk"
```

> 若设备已装同包名 debug 版，release 签名不同会失败：先 `adb uninstall icu.emptycity.couple` 再安装。

---

## 3. 发布前检查清单（未来 release）

### 3.1 功能

- [ ] A/B 视觉已选定并实现
- [ ] 登录/2FA/注册/邀请码加入/自动登录/退出
- [ ] 首页、相册、纪念日、留言、清单、设置全部可用
- [ ] 上传普通/原图、9MB/配额/413 处理
- [ ] 401/429/超时/断网处理
- [ ] 北京时间显示
- [ ] `/for/<邀请码>` 深链（assetlinks 已部署）
- [ ] 运行 `REQUIREMENTS.md` 第 4 节全部验收项

### 3.2 质量

- [ ] `assembleDebug` + `assembleRelease` 均成功
- [ ] `lintDebug` 无 error（当前 1 error）
- [ ] 单元测试覆盖时间/错误映射/深链解析等纯函数
- [ ] 真机测试：至少小米 15 Pro + 一台 Android 12 设备
- [ ] 性能：滚动帧率、内存、上传大图不 OOM
- [ ] 无障碍：TalkBack、字号放大
- [ ] 截图确认玻璃只用于导航/卡片/弹窗/登录，正文可读

### 3.3 安全/合规

- [ ] HTTPS only；不关闭证书校验
- [ ] 不在包内写后台密码/SSH/生产数据库
- [ ] 不记录 Cookie/token/邀请码日志
- [ ] `allowBackup=false`；必要时补 `dataExtractionRules`
- [ ] 隐私政策：收集账号、昵称、照片、留言、设备信息的用途/存储/删除
- [ ] 注册模式改为创建码/关闭（私密 App）
- [ ] 应用图标/名称/商店截图/描述
- [ ] 如需上架：备案、签名、商店审核资料

### 3.4 签名/版本

- [x] 生成 release keystore（`keystore/duospace-release.jks`，已被 `.gitignore` 忽略，不进仓库）
- [x] 配置 release signing（口令在 `keystore.properties`，同样被忽略；构建脚本按需读取）
- [x] 提升 versionCode/versionName（→ 2 / 1.0.0）
- [x] 保存构建产物并校验 SHA-256（见 `release/` 与本文件第 1 节）
- [ ] 备份服务器数据库与 uploads（发布前，属运维动作）

> ⚠️ 口令只存在本机 `keystore.properties`，未写进任何文档/仓库/聊天。换正式签名前请自行迁移 keystore 到安全位置并记录口令。

---

## 4. 发布流程建议

```
1. 选定 A/B → 完成功能
2. 修 lint error / 补测试 / 真机回归
3. 确认注册模式、隐私政策、invite 链接
4. 生成 release keystore + 配置签名
5. assembleRelease
6. 真机安装 release 包，跑完整验收
7. 备份线上数据库/uploads
8. 分发 APK / 上架
9. 在本文件记录版本、时间、APK 哈希、变更
```

---

## 5. 敏感信息红线

以下内容**永远不要**写进本文件、仓库、聊天或 APK：

- keystore 文件内容、storePassword/keyPassword/alias；
- 后台管理员密码、数据库密码、SSH 私钥；
- Cookie、rememberToken、邀请码、站点创建码；
- 生产数据库文件。

release keystore 在本机 `keystore/`（口令在 `keystore.properties`），两者都被 `.gitignore` 忽略，不进仓库、不进文档。
签名证书指纹 `a96f99f3…14c9` 不是秘密，可以记录，用于确认覆盖升级不会被拒。
