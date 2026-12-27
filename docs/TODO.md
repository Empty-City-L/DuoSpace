# 待办与阻塞（TODO）

> 最后更新：2026-10-22 03:15（北京时间）  
> 优先级：P0 = 阻塞继续开发/发布；P1 = 首版必须；P2 = 后续增强。

---

## P0 — 立即要做的

- [ ] **选定 A/B 视觉方案**
  - 打开 `design\index.html`，对比 A 极光液态 / B 柔雾玻璃。
  - 阻塞：A/B 未定，最终 Compose UI 不开始。
  - 完成后：在 `DECISIONS.md` 记录选择，更新 `REQUIREMENTS.md` 状态。

- [ ] **修复 Lint error（1 个）**
  - 文件：`local.properties` 第 1 行。
  - 规则：`PropertyEscape`；盘符 `:` 需转义（lint 建议 `C\:/Users/...`）。
  - 注意：`local.properties` 是机器相关文件，修复后重新运行 `./gradlew lintDebug`；不要提交本机 SDK 路径。
  - 本轮按用户要求未擅自修改构建/本地配置。

- [ ] **连接 Android 设备并做占位 APK 冒烟**
  - `adb devices` 当前为空。
  - 安装命令见 `BUILD_GUIDE.md`。
  - 目标：确认 APK 能安装、启动、无崩溃、状态栏/导航栏/edge-to-edge 正常。
  - 阻塞：无设备 / 未授权安装。

- [ ] **实现会话与网络底座**
  - OkHttp + CookieJar；rememberToken 安全存储；统一错误映射（401/429/413/超时）。
  - 否则所有页面都会重复处理登录态，不能开工。

---

## P1 — 首版功能（全功能对齐网站）

- [ ] 登录 / 登录 2FA / 创建空间 / 邀请码加入 / 自动登录 / 退出
- [ ] 首页：天数、下一个纪念日、已经走过的日子、统计、最近照片/留言/清单
- [ ] 相册：全部/纪念日/日常/自建、按月分组、大图、删除
- [ ] 上传：普通压缩、原图、HEIC→JPEG、9MB/配额、413/失败提示
- [ ] 纪念日：列表、新建/编辑/删除、repeat、countMode、showOnHome、配图/原图/移除
- [ ] 留言：心情、发布、列表、删除自己的、草稿同步
- [ ] 清单：添加、完成/取消、删除、进度
- [ ] 设置：头像/昵称、邀请码、空间名/开始日期、存储、专属邀请页、改密、2FA 状态、退出
- [ ] 液态玻璃设计系统：导航、卡片、弹窗、登录；正文/输入/列表高不透明
- [ ] 北京时间统一展示
- [ ] 401 回登录 / 429 Retry-After / 413 提示
- [ ] 5 tab 信息架构（首页/相册/纪念日/心语/我的）最终确认与实现
- [ ] 真机逐项跑 `REQUIREMENTS.md` 第 4 节验收清单
- [ ] 应用图标/启动图定稿（当前是占位）
- [ ] 隐私政策（如果后续上架）

---

## P2 — 后续/可选

- [ ] 深链 `/for/<邀请码>` 的服务器 `assetlinks.json`（当前 Manifest 已声明，未验证）
- [ ] 生物识别锁、截屏保护、后台模糊（需用户确认）
- [ ] 推送通知（后端需要设备 token/推送服务）
- [ ] API 分页（照片量大后）
- [ ] Bearer token / multipart 上传（原生体验更好，但需要后端改动）
- [ ] 离线缓存 / 草稿冲突策略增强
- [ ] 深色模式 / 平板 / 横屏适配
- [ ] 无障碍与字号适配
- [ ] 上架资料、隐私政策、备案、商店截图

---

## 已完成

- [x] 工程迁移到 `C:\Users\foam\Desktop\ProjectsDuoSpace_App`
- [x] 拆除 WebView 壳，改为 Compose 原生骨架
- [x] minSdk 31 / target 36 / compile 36；包名 `icu.emptycity.couple`
- [x] debug 构建成功，APK 生成并验签
- [x] A/B 两套可点击液态玻璃预览 + 浏览器渲染/交互冒烟
- [x] 构建/测试/Lint 报告与开发文档

---

## 明确不做 / 不适用

- [x] 不做 WebView 套壳
- [x] 不做后台 `/admin`
- [x] 首版不做 iOS
- [x] 首版不做推送/离线/分页
- [x] 不修改现有网站业务代码来适配 App

---

## 阻塞列表

| 阻塞 | 影响 | 解除方式 |
| --- | --- | --- |
| A/B 未选 | 不能开始最终 UI | 用户看 `design/index.html` 选一套 |
| 无设备 | 不能做真机安装/权限/性能测试 | 连接小米 15 Pro，开 USB 调试 |
| 服务器未部署 assetlinks | App Links 不能自动验证 | 服务器侧加 `.well-known/assetlinks.json` |
| 注册模式开放 | 私密分发风险 | 后台改为创建码/关闭创建 |
| Release keystore 未配置 | 只能发 debug | 发布前生成并安全保存 |
| Lint error | `lintDebug` 失败 | 修 `local.properties` 转义 |
