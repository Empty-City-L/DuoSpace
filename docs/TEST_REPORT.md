# 测试报告（TEST REPORT）

> 最后更新：2026-10-22 03:15（北京时间）  
> 测试对象：当前工作区 + 已生成的 debug APK + `design/` HTML 预览  
> 结论一句话：**构建通过；APK 存在且可验签；Lint 未通过；单元测试无源码；业务功能未实现、未做真机/API 测试。**

---

## 1. 测试环境

| 项 | 值 |
| --- | --- |
| OS | Windows 11（10.0.26200） |
| JDK | 21.0.12.1 LTS |
| Gradle | 8.13（wrapper） |
| AGP / Kotlin | 8.13.2 / 2.2.10 |
| Android SDK | platform 36、build-tools 35.0.0/36.0.0 |
| 设备 | **无**（`adb devices` 列表为空） |
| 浏览器 | 本机 Chrome（headless，430×900 / 1440×1100） |
| 时间基准 | 北京时间（UTC+8） |

---

## 2. 构建与静态检查

| 测试 | 命令 | 结果 | 证据 |
| --- | --- | --- | --- |
| Debug 构建 | `./gradlew assembleDebug --console=plain` | **PASS** | `BUILD SUCCESSFUL in 55s`；APK 生成 |
| APK 存在性 | `ls -lh app/build/outputs/apk/debug/app-debug.apk` | **PASS** | 30,621,602 bytes，2026-10-22 02:59:57 |
| APK 元数据 | `aapt dump badging`（复制到 ASCII 路径） | **PASS** | package `icu.emptycity.couple`；version `0.1.0`/`1`；minSdk 31；targetSdk 36；label 小宇宙 |
| APK 签名 | `apksigner verify --verbose` | **PASS** | `Verifies`；v2 scheme true；debug 签名 |
| 依赖解析 | `./gradlew :app:dependencies --configuration debugRuntimeClasspath` | **PASS** | 实际解析：Compose UI 1.11.4、Material3 1.4.0、Activity 1.9.0、Lifecycle 2.9.4、Coroutines 1.9.0、OkHttp 4.12.0、Coil 2.7.0 |
| 单元测试 | `./gradlew testDebugUnitTest` | **NO-SOURCE** | 没有测试源码；不是“通过” |
| Lint | `./gradlew lintDebug` | **FAIL** | 1 error + 19 warnings；报告见下 |

### 2.1 Lint 详情

报告路径：

- `app\build\reports\lint-results-debug.txt`
- `app\build\reports\lint-results-debug.html`
- `app\build\reports\lint-results-debug.xml`

**Error（1）**

| 位置 | 规则 | 内容 |
| --- | --- | --- |
| `local.properties:1` | `PropertyEscape` | `sdk.dir=C:/Users/...` 的盘符冒号未转义；lint 建议 `C\:/Users/...` |

> 该错误只影响 `lintDebug`；`assembleDebug` 成功。本轮**未擅自修改** `local.properties`（用户要求不要因文档改构建配置）。修复见 `TODO.md`。

**Warnings（19）**

| 类别 | 数量 | 说明 |
| --- | --- | --- |
| `OldTargetApi` | 1 | targetSdk 36 不是本机最新 platform（存在 37） |
| `UnusedAttribute` | 1 | `enableOnBackInvokedCallback` 需要 API 33+，当前 minSdk 31 |
| `AndroidGradlePluginVersion` | 1 | 有更新 Gradle 8.14.6；当前刻意用 8.13 |
| `NewerVersionAvailable` | 2 | coroutines 1.9.0 → 1.11.0；OkHttp 4.12.0 → 5.5.0 |
| `DataExtractionRules` | 1 | Android 12+ 建议补 `dataExtractionRules` |
| `ObsoleteSdkInt` | 2 | `mipmap-anydpi-v26`、`values-v31` 在 minSdk 31 下可合并 |
| `UnusedResources` | 9 | 4 个颜色、5 个字符串未使用（含早期 WebView 文案） |
| `MonochromeLauncherIcon` | 2 | 图标缺少 monochrome（主题图标） |

> 这些警告不影响当前 debug APK 运行，但正式发布前应逐项处理。

---

## 3. APK 实测记录

| 项 | 结果 |
| --- | --- |
| 路径 | `app\build\outputs\apk\debug\app-debug.apk` |
| 大小 | 30,621,602 bytes |
| 版本 | 0.1.0（1） |
| 构建类型 | debug |
| SHA-256 | `68390c0e5a9d60957f9d58fd942d843fd8d5f1caaf0ee0739beec6880a0052bc` |
| 安装到设备 | **未执行**（无设备） |
| 启动 App | **未执行** |
| 真机 UI 检查 | **未执行** |

**因此不能声称“APK 已安装可用”或“界面正常”。** 只能确认“文件生成、包信息正确、签名有效”。

---

## 4. HTML 设计预览测试（不是 Android 功能测试）

预览入口：`design\index.html`  
测试方式：Chrome headless 真实渲染 + CDP 交互脚本。  
重要：**这些测试只验证预览 HTML，不代表 Compose 原生实现。**

### 4.1 视觉渲染检查

| 视口 | 检查内容 | 结果 |
| --- | --- | --- |
| 1440×1100 | 对比页、A/B 缩略图、说明、表格 | PASS（截图检查） |
| 430×900 | 预览页移动布局、状态栏、导航、滚动 | PASS（修复后复核） |
| 430×900 | 首页 A / B | PASS |
| 430×900 | 相册、纪念日、留言、清单、设置、登录 | PASS |
| 430×900 | 上传弹层、日期弹层、大图 | PASS |
| 430×900 | 横向溢出 | PASS：`innerWidth=430`，`scrollWidth=430`，`screen=414`，`navRight=408` |

检查中发现并已修复：

1. 移动端预览头部/内容横向溢出 → 压缩 A/B 切换按钮、限制头部宽度。
2. 底部导航过于透明，内容文字透过导航导致看不清 → 提高导航磨砂白不透明度、加深图标/文字。
3. 首页玻璃过于均匀、液态感不足 → 增加背景光斑/光环、调整玻璃透度与静态高光。
4. 设置页和长页面在导航下方内容穿透 → 导航改为近不透明磨砂，保留玻璃边界与高光。

### 4.2 交互冒烟测试（CDP）

脚本结果（2026-10-22 03:15 左右）：

| 用例 | 预期 | 实际 | 结果 |
| --- | --- | --- | --- |
| 切到“心语 → 清单” | 显示清单视图 | 显示 | PASS |
| 添加清单项 | 数量 +1，文本正确 | 7 → 8；“冒烟测试：一起去看极光” | PASS |
| 打开“添加日子”并保存 | 日期卡 +1，弹层关闭 | 6 → 7；“冒烟测试纪念日”；sheet closed | PASS |
| 打开“上传照片”并保存 | 照片卡 +1，副标题更新 | 5 → 6；副标题“一共收集了 7 个瞬间” | PASS |
| 设置 → 登录页预览 | 进入 auth 页 | active page = auth | PASS |
| 登录按钮 | 回首页 | active page = home；tabbar 恢复 | PASS |
| 切换 B 风格 | `data-style=b`，URL `?style=b` | 一致 | PASS |
| 移动端无横向滚动 | `scrollWidth == innerWidth` | 430 == 430 | PASS |

> 以上均为预览 DOM 的交互，不涉及真实登录、真实上传、真实 API 或 Android 权限。

### 4.3 预览截图

- `design/assets/preview-a-home.png`（A 首页）
- `design/assets/preview-b-home.png`（B 首页）
- 其他页面截图在本轮临时目录中用于检查，**未纳入工程**；需要时重新生成。

---

## 5. 未覆盖 / 未执行

以下全部**没有**测试：

- Android 真机安装、启动、崩溃、返回键、输入法、edge-to-edge 安全区
- 原生液态玻璃的渲染/滚动性能
- 登录、2FA、注册、邀请码加入、自动登录、退出
- Cookie 持久化、rememberToken 安全存储
- 首页天数/纪念日计算、北京时间
- 相册列表/大图/删除
- 图片选择、HEIC 转码、压缩、base64 上传、9MB/配额/413
- 401 → 登录页、429 → Retry-After、网络超时
- 深链 `/for/<邀请码>`（assetlinks 未部署）
- 401 后图片鉴权、Coil Cookie 注入
- 无障碍（TalkBack/字号）、深色模式、横屏/平板
- release 构建、混淆、签名、上架合规
- 服务端 API 联调（本轮未启动本地服务）

---

## 6. 测试结论

| 结论 | 状态 |
| --- | --- |
| 工程能编译出 debug APK | ✅ 已验证 |
| APK 包信息/签名正确 | ✅ 已验证 |
| Lint 通过 | ❌ 未通过（1 error / 19 warnings） |
| 单元测试通过 | ❌ 无测试源码（NO-SOURCE） |
| 原生功能可用 | ❌ 未实现 |
| 真机可用 | ❌ 未验证 |
| 视觉预览可点击/可读 | ✅ 已验证（HTML） |

**下一步测试优先级**：修 lint error → 连接设备安装占位 APK 冒烟 → 实现登录后做真实 API/上传测试 → 逐页视觉与交互验收。
