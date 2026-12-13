<div align="center">

<img src="docs/assets/hero-banner.svg" alt="小岸 Xiao-An — 公考这一路，小岸陪着你" width="100%" />

<br />

<img src="server/portal/assets/xiaoan-mascot.jpg" alt="小岸拟人化图标" width="104" style="border-radius: 26px;" />

<h1>小岸 · Xiao-An</h1>

<p><strong>公考这一路，小岸陪着你。</strong></p>

<p>
  <strong>小岸 · 你的日常备考助手</strong>——面向已有主刷题平台（如粉笔等）的国省考备考者，专注每天 <strong>3 / 5 / 10 分钟</strong> 的速算热身、高频成语与个人记忆清单、带出处的政治理论每日精选、申论安徽三套卷与切页不中断专注计时，原生适配 <strong>Android 手机 / 平板</strong> 与 <strong>Web 在线版</strong>。
</p>

<p>
  <a href="https://kaogong.art"><img src="https://img.shields.io/badge/官方网站-kaogong.art-2563EB?style=for-the-badge&logo=googlechrome&logoColor=white" alt="官方网站" /></a>
  <a href="https://kaogong.art/app/"><img src="https://img.shields.io/badge/在线网页版-立即开刷-0EA5E9?style=for-the-badge&logo=react&logoColor=white" alt="在线网页版" /></a>
  <a href="https://github.com/daniei-chen/Xiao-An/releases/tag/v1.0.2"><img src="https://img.shields.io/badge/最新版本-v1.0.2-16A34A?style=for-the-badge&logo=android&logoColor=white" alt="最新版本 v1.0.2" /></a>
  <a href="https://kaogong.art/download"><img src="https://img.shields.io/badge/扫码下载-APK_直链-F59E0B?style=for-the-badge&logo=icloud&logoColor=white" alt="下载与更新" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/纯本地离线优先-零广告纯净版-38BDF8?style=flat-square" alt="离线纯净" />
  <img src="https://img.shields.io/badge/双端原生手感-Phone_%26_Tablet-6366F1?style=flat-square" alt="手机与平板双端" />
  <img src="https://img.shields.io/badge/启动自动检测更新-kaogong.art%2Fapi%2Frelease-10B981?style=flat-square" alt="自动更新检测" />
  <img src="https://img.shields.io/badge/Node.js-Zero_Runtime_Deps-339933?style=flat-square" alt="零依赖服务端" />
</p>

</div>

---

## v1.0.2 数据与体验巩固版 · 增量云同步 2.0 × 移动端减负 × 持久会话与 Android 安全校验

`v1.0.2` / `versionCode 52` 本地巩固版构建就绪（Release 非调试签名包，沿用原签名证书 `029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`）：
- **本地存储自愈与增量云同步 2.0**：`hydratePayload` 统一走 `migratePayload`，350ms 防抖写盘配超限/异常自动瘦身自愈；云同步补齐 23 桶、`bucketHashes` + `deltaOnly` 增量同步、`CompressionStream` gzip 上传、单飞锁与 `online` 断网重连退避。
- **移动端减负、分页与无障碍升级**：复盘错题本折叠推荐卡并移除重复四象限、历史时间轴 30 条分页；FSRS 雷达抢救队列置顶并合并处方清单；申论 6 页签可滚动、偏好页拆 3 组 + `role="switch"` 无障碍；记忆卡解除 30 张硬截断改分页。
- **服务端异步鉴权、持久会话与 Android 信任链**：密码验证迁至异步 `scrypt`，SQLite 事务包裹删号与快照，管理员会话落库持久化，自动快照 6 小时限频且零反序列化计数，收敛 `getClientIp` 与 `/api/health`；Android 接入 `network_security_config.xml` 并新增 APK 同证书签名指纹安装前校验。APK 大小 `11,063,358 B`，SHA-256 `49eaac0e680464dd85bc316590e929a2eded6a70d168105299ae8d921d4f1ad3`（`DEBUGGABLE_FLAG_COUNT=0`；本轮未连接物理真机/模拟器安装实测）；全量单测 `385/385`、Node 22 服务端 `40/40`、E2E `35 路径` 零报错、离线清单 `131 项 / 30,778,210 B`、首屏 gzip `179,034 B`。[完整发布说明](releases/release-notes-v1.0.2.md)

## v1.0.1 稳定性与安全加固版 · 选项无偏置洗牌 × 同步与迁移修复 × 拆包瘦身 × Android 15 合规

`v1.0.1` / `versionCode 51` 正式版构建发布（Release 非调试签名包，沿用原签名证书 `029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`）：
- **全局选项真洗牌与解析去剧透**：`shuffleDrillOptions` 同步重排 `optionAudit` 并接入全站刷题器/微专练；`buildReflexSprintPool` 消除 `60s` 冲刺同批重复题；清除申论/政经/判断/言语等 30+ 题解析中的字母与位置剧透。
- **FSRS 键值统一、墓碑同步与安全加固**：统一 `custom_card:` 键名，修复 `migratePayload` 漏保 `fsrsStates`/`customClozeNotes`，补齐 `mockExam`/`customIdiom` 删除墓碑与 `unknownTop` 原型污染防护；服务端关闭多人共用邀请码自助重置他人密码，加严限流与诊断脱敏并新增 4MB 存储上限。
- **架构性能与 Android 15 合规**：消灭全站 12 处动态整包导入并新增打包门禁；`sw.js` 取消安装抢占并复用未变哈希资源；外部化 `useFocusTimer` 状态订阅；完善根返回栈/键盘 `Esc`/`>` 导航与暖纸/OLED 主题卡片背景；Android 新增 24dp 单色图标 `ic_stat_xiaoan` 并切换 `mediaPlayback` 前台服务。APK 大小 `11,063,302 B`，SHA-256 `ce445f8c6ebdf2550f070217b2fa5ed28e94d9ee8161fdb48a35c64afd80599b`（`DEBUGGABLE_FLAG_COUNT=0`；本轮未连接物理真机/模拟器安装实测）；全量单测 `382/382`、Node 22 服务端 `39/39`、E2E `34 路径` 零报错、离线清单 `131 项 / 30,774,684 B`、首屏 gzip `178,013 B`。[完整发布说明](releases/release-notes-v1.0.1.md)

## v1.0.0 正式旗舰版 · 全模块闭环平权 × 13 项题库深耕 × 跨端墓碑同步 × 架构模块化收官

`v1.0.0` / `versionCode 50` 本地旗舰正式版构建就绪（Release 非调试签名包，沿用原签名证书 `029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`）：
- **全站刷题器与页面体验平权**：为片段阅读、政治组合、资料套组、资料三步、图推双图分流、申论划词转译、公文找茬、申论工坊、行测速算、判断推理、常识判断、数量母题全员统一接入勘误热补丁横幅（`<ErrataInlineBanner />`）、折叠式逐项判据（`<OptionAuditCollapse />`）与错因速记胶囊（`<QuickCauseTagPicker />`），补齐系统返回栈与离线状态/缓存诊断条。
- **13 项偏薄内容库体系化扩容**：法条场景微专练 `12→40`、数量秒杀题眼 `12→40`、数量母题专题 `24→36`、公文找茬病历 `12→24`、公文格式速测 `16→40`、申论辩证范文 `12→24`、申论材料划点 `20→40`、申论八维对策 `20→40`、政经理论选择 `15→40`、政治易混对比 `16→40`、图推特征触发 `24→40`、图推双图分流 `24→40`、资料分析程序化实时母题 `14→30` 类，言语病句与排序 `20→40`、定义要素拆解 `24→40`、坑点博物馆 `24→40`、真图表找数 `6→14`、言语 X 光 `8→20`，全站离线搜索索引扩至 **13,819 条**。
- **跨设备删除墓碑同步 × 里程碑与双模板战报**：云同步协议新增 `deletedTombstones`（180 天 TTL + 1,000 条上限）与 `lastBackupExportAt`（14 天备份提醒）；复盘上线 6 项学习里程碑卡与「阶段复盘 / 里程碑」双模板 Canvas 战报图；服务端 `server/index.mjs` 完成 `profileStore` / `serverUtils` / `authSyncRoutes` / `adminRoutes` / `portalStaticRoutes` 清晰拆分，官网下载页新增常见问题手风琴。[完整发布说明](releases/release-notes-v1.0.0.md)

## v0.9.0 大版本 · 商业级成熟与信任打磨版（新用户激活 × 勘误热修 × 脱敏诊断 × 同签名 release）

v0.9.0 / `versionCode 49` 已正式发布至 GitHub 与生产环境（同证书 `release` 包 APK 大小为 `10,792,601 B` 且已移除 `debuggable` 标记，SHA-256 为 `a81629541b747fd49834324793407e2d3a86584b62fa7dfd9bf936445619c65e`，签名保持 `029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`）：上线新用户 30 秒极简建档弹窗（支持跳过与一键载入 10 张精选起步记忆卡）及空白状态热身入口；打通全栈「纠错 → 轻量勘误热修补丁」闭环（仅同步已核单题勘误备注，保持零全量题库下发）；新增用户主动勾选的脱敏运行诊断上报与管理后台聚合视图；新增《隐私与数据主权说明》（含 38 题待核题库透明隔离说明）、账号同步状态透明度面板、Anki 卡包（`.tsv`）导出与复盘纯本地 Canvas 阶段战报图（`.png`）；补齐微信内置浏览器/iOS Safari 添桌面轻引导、服务端 `server/lib/*` 拆分、`appStoreHelpers.ts` 抽离、`scripts/sign-release-apk.mjs` 外部同证书签名与自动化 CI 模板 `deploy/ci-github-actions.yml`（待授予 GitHub `workflow` 权限后复制到 `.github/workflows/ci.yml` 启用）。离线清单 **128 项** / `30,040,991 B`（`28.65 MB`），首屏 5 文件 gzip `170,981 B`（`167.0 KiB`），全量单测 **366/366**、Node 22 服务端 **35/35**、无头 Chrome E2E **27 路径**零异常零溢出通过（注：本轮构建机 `adb devices` 无在线真机或模拟器）。[完整发布说明](releases/release-notes-v0.9.0.md)

## v0.8.0 大版本 · 备考阶段自适应教练 × 错题脱敏闭环 × 高阶肌肉专练 × 单手护眼架构升级

v0.8.0 / `versionCode 48` 已正式发布至 GitHub 与生产环境（APK 大小为 `12,808,747 B`，SHA-256 为 `0539b1b5e92265fe275730ad5dcc0e7a600ebf06a3e3e3ac64bf14e146f81c8e`，沿用原签名）：`v080CoachEngine` 上线基础/强化/冲刺三阶段动态配比、FSRS 雷达 3 步每日处方、错题红/黄牌/脱敏/归档四态演化（连对 3 次脱敏，红牌需填 >=6 字记忆锚解锁）与自动生成私人记忆草稿卡；新增四大高阶肌肉专练（言语一词一串考法链、资料三步速算串联 30 题、图推孪生母题对比分支 24 题、申论高光句规范词转译 30 题）及 `shuffleDrillOptions` 防位置记忆，全站离线索引扩至 **13,489 条**；上线 `<BottomSheet />` 单手抽屉、护眼暖纸色主题、通勤单手拇指模式、电台睡前极简 OLED 模式及粉笔/微信读书/Anki/通用笔记四格式导入；完成 `server/lib/*`、CSS 样式分片、Vite 懒分包（`data-v080-coach` / `data-v080-drills`）与 `NativeApkUpdaterHelper.java` 模块化重构，桌面小组件新增备考阶段标签。离线清单 **124 项** / `30,001,382 B`（`28.61 MB`），首屏 5 文件 gzip `168,607 B`，全量单测 **358/358**、Node 22 服务端 **33/33**、无头 Chrome E2E **24 路径**零异常零溢出通过。APK 需更新到 0.8.0 才能获得 Android 原生升级组件与桌面小组件阶段标签等全链路更新，网页版打开即可使用。[完整发布说明](releases/release-notes-v0.8.0.md)

## v0.7.0 大版本 · 个人记忆 OS 2.0 × 255 题条件反射 + 90 卡 × 电台 3.0 × 原生媒体通知控制

v0.7.0 / `versionCode 47` 已正式发布至 GitHub 与生产环境（APK 大小为 `12,723,597 B`，SHA-256 为 `169b04c565f6907d11248e4c9e47f226967d66927c0b2a4f4235fdb772956cd5`，沿用原签名）：`QuickFlashcardStream` 上线真蓝字逐项点击揭晓与反向自测、卡组/星标筛选、行内防坑口诀笔记及 A4 双栏口袋折页（`.html`）导出，全站 9 套刷题器与讲义全部打通一键收卡及 `? 犹豫(U)` / `S` 快捷键；新增 255 道 5 秒条件反射微专练（资料定性 45 题、论证杀招 45 题、集合谬误 35 题、片段排雷 40 题、申论采分词改写 50 题、带法律依据的法条数字 40 题）、60 张法条数字卡、30 张公文模板卡及 3 类资料程序化再生器；FSRS 雷达上线「今日黄金 5/10/15m 通关流」与考前冲刺，离线公考电台扩至 **6 频道**新增「法条数字 & 资料公式台」与单条循环/反向盲听；Android 新增通知栏媒体控制、开机/更新恢复闹钟、动态定量提醒与智能分享分类；言语离线索引拆分为双子片流式加载（全站 **13,405 条**），复盘上线「本周 vs 上周同环比」，导入 JSON 前新增 6 维差异对照确认。离线清单 117 项 / `29,783,652 B`（`28.40 MB`），首屏 5 文件 gzip `167,456 B`，全量单测 **351/351**、Node 22 服务端 **33/33**、无头 Chrome E2E 20 路径零异常零溢出通过。APK 需更新到 0.7.0 才能获得 Android 通知栏媒体控制、开机恢复每日闹钟、动态提醒、智能分享分类与上述全链路更新；网页版打开即可使用。[完整发布说明](releases/release-notes-v0.7.0.md)

## v0.6.0 大版本 · 个人记忆资产全链路 × 90 题 5 秒条件反射 × 复盘 3.0 × Android 原生 2.0

v0.6.0 / `versionCode 46` 已正式发布至 GitHub 与生产环境（APK 大小为 `12,526,426 B`，SHA-256 为 `976c566cb20993e554d1bfad23aa5d0c49cb44aa13198bc59cf8b0de7b3699e3`，沿用原签名）：新增云同步私人记忆卡库与 Markdown/CSV 批量导入导出，答题后支持一键「收进记忆卡」并打通 FSRS 临界抢救、3D 单手闪卡、离线公考电台第 5 频道「我的私人笔记台」与考前 7 天易错手册；新增 90 题考场「5 秒条件反射」微专练（资料 5 秒公式瞬识 32 题、言语语句排序首句与捆绑 30 题、判断朴素逻辑突破口秒锁 28 题），`GenesisLabPage` 全面接入全站错题/FSRS/每日目标且 `NumberSeriesPage` 补齐返回栈；复盘 3.0 新增 28 天热力图当日明细、全科「速度 × 正确率」四象限诊断卡与一键筛选错题听背；专注计时与电台接入 Wake Lock 与原生常亮，提前停止专注支持一键勾选关联计划；离线全站搜索扩至 **13,060 条 / 6 分片**并支持「预览/收起」行内展开；Android 新增 `values-night` 与冷启动主题色防白闪、原生常亮与纯本地每日提醒。离线清单 110 项 / `29,275,785 B`（`27.92 MB`），首屏 5 文件 gzip `165,946 B`，全量单测 **342/342**、Node 22 服务端 **33/33**、无头 Chrome E2E 零异常零溢出通过。APK 需更新到 0.6.0 才能获得 Android 夜间冷启动防白闪、原生常亮/本地每日提醒与上述全链路更新；网页版打开即可使用。[完整发布说明](releases/release-notes-v0.6.0.md)

## v0.5.1 极限打磨 · 每日目标闭环、流式搜索、全刷题器纠错与手册 2.0

v0.5.1 / `versionCode 45` 在 `v0.5.0` 基础上完成两轮全站细粒度打磨，已同步发布至 GitHub 与生产环境（APK 大小为 `12,467,879 B`，SHA-256 为 `7e9f46a8fd9e277ec665273d5413d280e76cd0e58a2d5ebb64068a9c6496b32f`，沿用原签名）：FSRS 驾驶舱与学习偏好正式打通每日定量目标进度条与 `10/20/30/50` 切换，计划页支持近 7 天逾期任务一键「顺延到今天」；6 学科搜索改为小分片优先流式加载并支持失败重试；全站 9 套刷题器全员接入「纠错」、全部微专练切入未刷优先队列并补齐申论错题/FSRS 写回与微专练答错就地打 `causeTag`；「考前 7 天专属易错手册」升级错因 Top 诊断、薄弱高频词与真实讲义标题，并支持复制全文与纯净打印隔离；单手闪卡新增撤回（`Ctrl+Z`/`Backspace`）与正背面朗读，离线电台新增 `0.85x` 与重听本条，讲义支持下个未翻、重点朗读与 `A-/A/A+` 字号；修复未定义 CSS 变量与 OLED 纯黑卡片层级，并补齐申论工坊返回栈与多刷题器快捷键。首屏 5 文件 gzip `164,562 B`（离线清单 109 项 / `29,128,410 B`），全量单测 **336/336**、Node 22 服务端 **33/33**、无头 Chrome E2E 零异常零溢出通过。APK 需更新到 0.5.1 才能获得上述客户端完整交互打磨、Android 返回栈与原生 TTS 全链路更新，网页版打开即可使用。[完整发布说明](releases/release-notes-v0.5.1.md)

## v0.5.0 100 分成熟打磨版 · 分片搜索、崩溃自救、题目纠错与考前易错手册

v0.5.0 / `versionCode 44` 为全面成熟度打磨正式版，已同步发布至 GitHub 与生产环境（APK 大小为 `12,461,784 B`，SHA-256 为 `9bcf0a0936bb31c16c2c7b8c754f7cef95fc15c1518dfd468390c44a174a45fe`，沿用原签名）：全站 **12,970 条** 离线搜索索引拆分为 6 大学科（言语/判断/常识/理论/申论/公式速查）按需懒加载分片并精简字段去重；新增 `AppErrorBoundary` 全局崩溃自救边界（支持清理缓存硬刷新与学习存档 `.json` 急救导出）、Service Worker `SKIP_WAITING` 顶部热更新条、左滑/3D 闪卡 `24px` 边缘防误触与 `10px` 方向锁；Android 原生 `TextToSpeech` 抽离至 `NativeTtsHelper.java` 并支持缺包秒回退；逻辑填空、片段阅读与微专练全面接入一键「纠错」弹窗（在线反馈+离线复制）及基于 `microSeenIds` 的「优先抽未刷 + 已刷进度」去重队列；FSRS 驾驶舱新增 15 秒每日目标轻引导，「我的」新增实时同步指示灯，复盘页上线「考前 7 天专属易错手册」打印预览与 `.md` 导出。首屏 5 文件 gzip `164,314 B`（离线清单 109 项 / `27.76 MB`），全量单测 **331/331**、Node 22 服务端 **33/33**、无头 Chrome E2E 零异常零溢出通过。APK 需更新到 0.5.0 才能获得 Android 原生 TTS 缺包秒回退、`24px` 边缘防误触及上述客户端完整更新，网页版打开即可使用。[完整发布说明](releases/release-notes-v0.5.0.md)

## v0.4.0 全架构升级 · 统一 FSRS 引擎、3D 闪卡、驾驶舱与 4 频道公考电台

v0.4.0 / `versionCode 43` 为全架构深度迭代正式版，已同步发布至 GitHub 与生产环境（APK 大小为 `12,691,610 B`，SHA-256 为 `35a8371a06bb717f74e0daea936d37c6a0166af03856cbfcdf3a2e87d7ecc855`，沿用原签名）：7 套刷题器与判断/常识/数量页内循环统一接入共享引擎（单题反应时、左滑 `>42px` + `×` 排雷划线、Combo 连击与全站 FSRS-5 自动评级写回），讲义薄弱/书签、公文通关、申论工坊草稿、速查置顶与刷题偏好等 8 项本地孤岛状态无损迁入云同步；新增 138 题高失分微专练（翻译推理 3 秒换算 40 题、削弱加强力度 PK 36 题、资料不动笔 10 秒速判 32 题、申论材料提炼小标题 30 题）、限时挑战/三色反应分布/「伪掌握」捕获及离线索引扩至 **12,970 条**；单手闪卡升级 3D 翻面透视、跟手倾角拖拽与 FSRS 写回，「我的 → 学习偏好」新增阅读排版密度（紧凑/舒适/大字）与深色纯黑 OLED 护眼模式；FSRS 雷达顶置「此刻开刷」三切片，复盘页上线「考场提分 & 省时账本」与错题跨模块跳转，讲义节末接入 3 题秒测，申论规范词可一键收进闪卡本，系统分享文本自动离线查 4,410 词典建卡，离线电台升级 4 频道 + 睡前定时 + 轻量白噪伴读 + Android 原生中文 `TextToSpeech`。全量单测 **326/326**、Node 22 服务端 **33/33**、无头 Chrome E2E 零异常零溢出通过。APK 需更新到 0.4.0 才能获得 Android 原生中文 TTS 及上述客户端完整更新，网页版打开即可使用。[完整发布说明](releases/release-notes-v0.4.0.md)

## v0.3.0 碎片小题细耕、极速流与单手闪卡闭环

v0.3.0 / `versionCode 42` 聚焦「小题做紧 · 做细做全 · 工作流闭环与视觉精修」，已同步发布至 GitHub 与生产环境（APK 大小为 `12,587,647 B`，SHA-256 为 `86cf2f42111a94c0ab77dac860956ee5c6846f24e233d820ce46d743a809f7cb`，沿用原签名）：新增 9 类细颗粒微专练（双词微差 40 题、主旨结构三色高亮 32 题、特征图 3 秒反应 24 题、类比二级辨析 36 题、定义成分四色拆解 24 题、资料 5 秒微表找坑 30 题与宽窄差截位分级、数量秒杀题眼 5 法 30 题、政治常识一字之差 48 题）与 12 份申论公文格式找茬（含通关存档与只看未通关）；打通全站 450ms `极速流`、选项排除划线（`.opt-elim-btn` / 右键）、单题配速胶囊、SVG 正确率环与「只重刷错题」；上线政治红蓝/常识卡/申论规范词点击与左右手势「单手闪卡流」，并在 FSRS 雷达接入「3 分钟碎片混刷」、在错题本接入「对症补漏微专练」；全局离线搜索扩至 **12,832 条**且构建零循环分包警告。全量单测 **317/317**、Node 22 服务端 **33/33**、无头 Chrome E2E 零异常零溢出通过。APK 需更新到 0.3.0 才能获得上述细颗粒微专练、极速流与单手闪卡客户端更新，网页版打开即可使用。[完整发布说明](releases/release-notes-v0.3.0.md)

## v0.2.0 八波次全科与原生深耕升级

v0.2.0 / `versionCode 41` 已完成 8 波次 / 40 工作包开发，正式发布至 GitHub 与生产环境（源码提交 `11b3e7b`，APK 大小为 `12,401,206 B`，SHA-256 为 `0aa38cf64eeaf2bd71c07ea078eeb70ff4dc21a4d7bed2fd278ac36a80d985f3`，沿用原签名）：新增跨科 FSRS-5 Pro（目标留存率幂律求解、7 类统一抢救、14 天遗忘预测、错题四象限与 90s 冲刺）、`TransferEngine v3`（209 项考点）、3D 六面体真折叠与三视图 / 24 条图推 / 6 类逻辑 Pro、理科 36 组 180 题资料分析 + 4 策略估算法教练 + 24 数量母题 + 速算闪记、申论 16 套真题病历与 50 题格子纸工坊、十年语料多维统计与 60 阅读微技、80 组政治红蓝辨析与 160 张常识卡、12,556 条支持拼音首字母与历史记录的全局搜索 v2、复盘周报 Markdown/UTF-8 BOM CSV 导出、25/5 番茄循环与双轨混音、Android 4 项桌面长按快捷方式、通知停止按钮、前后台 WAL 被动 Checkpoint 与存储监控、服务端云同步快照备注编辑与空间统计。全量单测 **306/306**（含 20,000 次生成器 Fuzz 与 10,000 条记录/错题压测）、Node 22 服务端 **33/33**、12 路径无头 Chrome E2E 零报错通过。APK 需更新到 0.2.0 才能获得上述原生快捷入口与客户端新增能力，网页版打开即可使用。[完整发布说明](releases/release-notes-v0.2.0.md)

## v0.1.0 五里程碑收官版（原生深耕 · 云同步 v2 · 全维度 QA）

v0.1.0 / `versionCode 40` 为 v0.1.0 五里程碑演进路线图 Wave 5–6 正式收官版，APK 大小为 `11,894,690 B`，SHA-256 为 `200a8b382b669fc804efdf13ae722c11fcd08bc3218d7e15ff1fbca408abff89`（沿用原签名）：新增 Android 原生 WAL SQLite 学习库（自动迁移旧存档并保留空值墓碑）、`FocusTimerService` 静默前台倒计时状态栏与系统音频焦点协调、`2×1` 考期与 `4×2` FSRS 桌面小组件及 `ACTION_SEND` 系统文本分享导入；服务端上线 `POST /api/account/sync/v2`（gzip 压缩与 9 分桶增量）与最多保留 5 份的「云端时光机」一键回滚快照；平板分屏新增全局 `?` 快捷键浮层（`Ctrl/Cmd+K` / `Alt+1~5` / `Alt+S` / `Esc`）；完成 10,000 次生成器 Fuzz、5,000 错题高压压测、无头 Chrome CDP 端到端测试及 Android 15 模拟器从 `v0.0.60` 覆盖安装实测。APK 需更新到 0.1.0 才能获得 Android 原生 SQLite 存档、前台专注计时通知、桌面 2×1/4×2 小组件、系统文本分享导入、云同步 v2 时光机快照与平板快捷键支持。网页版打开即可使用。[完整发布说明](releases/release-notes-v0.1.0.md)

## v0.0.60 语料与文科深度扩容

v0.0.60 / `versionCode 39` 为 v0.1.0 五里程碑规划的 Wave 4 语料与文科深度扩容，APK 大小为 `11,877,955 B`，SHA-256 为 `eed16fbc4f9b13b470714af1d5455a49a4ae94178a2931c1a947133932dfecf3`（沿用原签名）：新增 370 条 CSLD 词典实证词条使记忆词库增至 **4,410 词 / 221 组**，逻辑填空接入 `X-Ray 线索` 逻辑信号词透视与十年高频共现易混词图谱；稽核页公开 2025/2026 安徽省考 20 道逻辑填空与 18 道类比待核池隔离台账；申论大白话→规范词扩至 **200 组**（分页）、红线页新增 **50 例五大失分错因对照诊断**与 **20 题材料划点速练**、25×N 格子纸工坊扩至 **35 题**（5 类各 7 题）并支持 A4 纸一键打印；马克政治讲义新增正文段落检索、永久书签与薄弱待复背联动；常识判断新增 **60 张历史时间轴卡**与 **48 张高频对比卡**；离线全站搜索索引扩至 **10,328 条**。APK 需更新到 0.0.60 才能获得 4,410 词库扩容、言语 X-Ray 与共现图谱、申论 200 规范词/50 错因对比/35 格子纸工坊题、马克讲义全文检索书签与常识 108 张时间轴对比卡。网页版打开即可使用。[完整发布说明](releases/release-notes-v0.0.60.md)

## v0.0.50 理科极速提分引擎

v0.0.50 / `versionCode 38` 为 v0.1.0 五里程碑规划的 Wave 3 理科专项全面升级，APK 大小为 `11,745,278 B`，SHA-256 为 `9d4ab7842e3c284efb6953842b16df5de139e9a77296fc87d01d1775c577a9be`（沿用原签名）：新增速算三维诊断（准确率 / 单题均速 / 误差容限）与一键「自适应配速练 (10题)」；资料分析固定短材料扩至 **20 组共 100 题**、8 主题套组接入分项对比柱状图，并新增 5 类「10 秒找数与陷阱特训」；数量关系母题翻倍至 **16 大高频母题**并配齐三步递进引导脚手架；图形推理 SVG 程序化引擎由 6 条扩至 **16 条考场规律**，全科防背答案迁移考点同步扩展至 **148 项**。APK 需更新到 0.0.50 才能获得理科极速提分引擎（速算三维诊断、20 组固定资料材料、10 秒找数陷阱特训、16 大数量母题与 16 条图推 SVG 规律），网页版打开即可使用。[完整发布说明](releases/release-notes-v0.0.50.md)

## v0.0.40 全科反背答案隔天迁移复测引擎 TransferEngine v2

v0.0.40 / `versionCode 37` 为 v0.1.0 五里程碑规划的 Wave 2 核心升级，APK 大小为 `11,728,176 B`，SHA-256 为 `3e9b9c34ecd1c05a98d1075f774247999ecd1cf4286e218be6b4dd6451e9c27b`（沿用原签名）：构建全科统一隔天迁移复测引擎 `TransferEngine v2`，以 24 小时冷却机制覆盖 **130 个精细考点**（言语理解与表达 60 组 + 判断推理 40 考点 80 道独立变式 + 30 类数资/图推 SVG/数推程序化换数出题）；新增 40 组共 120 道言语考点精练题使正式逻辑填空增至 1,877 道、离线搜索索引同步扩展至 9,808 条；错题本新增全科筛选标签，复测器支持矢量图推与双选/四选自动适配。APK 需更新到 0.0.40 才能获得全科 130 考点反背答案隔天复测引擎与新增 120 道言语考点精练题，网页版打开即可使用。[完整发布说明](releases/release-notes-v0.0.40.md)

## v0.0.30 离线搜索索引、页面模块化与 PWA 离线缓存

v0.0.30 / `versionCode 36` 为 v0.1.0 五里程碑规划的首轮架构升级，APK 大小为 `11,637,576 B`，SHA-256 为 `fdaa40ad94af9ca3119c3b97c605ef7af9373d1a8ea7a559988ac2fc2e9a2677`（沿用原签名）：新增全站预编译离线搜索索引（9,768 条覆盖全科题库、55 个马克讲义专题与 15 道申论工坊题）并接入单条直达；彻底模块化拆分 `IdiomStudyPage` / `ProfilePage` / `ReviewPage` 与公共 UI 原语；将启动遮罩、申论方格纸与动画卡片样式拆离首屏 CSS；并在个人中心上线 Web / iPad PWA 分模块离线缓存管理器。APK 需更新到 0.0.30 才能获得本版架构优化与离线索引升级，网页版打开即可使用。[完整发布说明](releases/release-notes-v0.0.30.md)

## v0.0.25 体验闭环、跨科直达与快照瘦身

v0.0.25 / `versionCode 35` 已完成构建与门禁核验，APK 大小为 `9,927,875 B`，SHA-256 为 `0d822cea1abeb22b4a7db90088be7e31757c803d22d181b3d770947c4b2155b2`（沿用历史签名）。全局搜索补齐逻辑填空与片段阅读索引、键盘上下键/回车选搜，以及成语、易混词、常识卡片与错题单条直达定位；考前 5 分钟急救包接入速查弹窗、雷达页与全局搜索；修复 `.chip--active` 全局高亮、320px 首页眉行拥挤、雷达图边缘文字裁切与 FSRS 空队列占位；已掌握错题支持一键精简题目快照，多端同步保留防重与复测统计；Service Worker 缓存桶改为随版本号自动生成与清理。APK 需更新到 0.0.25 才能获得本版体验优化与快照精简功能，网页版打开即可使用。[完整发布说明](releases/release-notes-v0.0.25.md)

## v0.0.24 考点精练与隔天复测

v0.0.24 / `versionCode 34` 已发布到 GitHub 与生产环境。内容含 4,040 个学习词条、1,837 道正式逻辑填空、633 组辨析和 20 个可复测考点。Android 15 模拟器已完成从 v0.0.23 的线上应用内更新、覆盖升级、离线存档读取与续做核验。APK 为 `9,924,200 B`，SHA-256 为 `c5054787a61937e6eebd43ee634d2d3616e0e09d690efbe8706665d6f3843fa4`。APK 需更新到 0.0.24 才能看到随包新题与词条。 [完整发布说明](releases/release-notes-v0.0.24.md) · [迭代与验收记录](docs/MAJOR-UPGRADE-20261210-V0.0.24.md)

## v0.0.23 题库扩充与错题复盘

本版达到 **4,000 个学习词条**和**净增 500 道可练题**。本轮增加 200 道逻辑填空、80 组双语境辨析、40 道阅读、90 道判断、110 道常识、25 道政治组合和 35 道资料分析固定材料题。国考词频的答案频次、年份和来源按国考卷重算。错题本按 8 条分页，原题重练逐题回写并可恢复。

v0.0.23 / 33 已发布至官网与 GitHub。官网和 GitHub 的 APK 完整下载均通过 SHA-256 校验，线上 Web 练习与复盘已验收。APK 需更新到 0.0.23 才能看到随包新题。实际审核范围与验收见 [v0.0.23 执行记录](docs/MAJOR-UPGRADE-20261210-V0.0.23.md)。

## v0.0.22 题目质量、练习闭环与移动体验升级

2026-12-10 正式发布 v0.0.22 / `versionCode 32`。内容包括 2500 个学习词条、1617 道正式逻辑填空、553 组辨析、413 道阅读、526 道类比（508 道可练、18 道待核）、600 道定义、1083 道常识和 204 道政治组合。20 道逻辑填空与 18 道类比待核资料继续隔离。

本轮新增 24 道带语境线索和逐项判据的逻辑填空、12 组带语境辨析、8 道法律和 4 道政治组合专项。内容核验页展示 48 条本轮精编记录，每页 8 条，手机端题干折叠最多三行，进入后再展开解析与来源。练习已验证错题即时保存、完整快照、返回续做、选项顺序恢复、部分成绩和连点防重。

类比题本去重后 44 道完成本批复核，18 道待核题继续隔离。手机入口采用短列表与有限分页，首页继续保留 FSRS 抢救与雷达。

`npm test` 为 251/251，Node 22 服务端测试为 31/31，十年语料检查通过，Web 首屏 gzip 为 152,510 B。官网和 GitHub 的 APK 完整下载均为 9,376,617 B，SHA-256 为 `94a696b384a6dda691b16547d20915666a9dcad1a9c1eeec9984f5b1312b0f31`。线上浏览器复测六类练习与三个屏宽的深浅色专项入口，未发现运行时异常。APK 需更新到 0.0.22 才能看到随包新题，网页版打开即可使用。[完整发布说明](releases/release-notes-v0.0.22.md) · [内容审核与验收](docs/MAJOR-UPGRADE-20261209-V0.0.22.md)

## v0.0.21 题库质量、存档稳定性与移动性能升级（已发布与线上验收）

v0.0.21 / `versionCode 31` 已发布到 GitHub 与生产环境。该版随包内容为 2500 个学习词条、1593 道逻辑填空、541 组辨析、413 道阅读、526 道类比、600 道定义、1075 道常识与 200 道政治组合。新增题目按来源题号、参考答案、解析和复核状态入账。

本轮新增 13 道片段阅读、200 道定义判断、75 道常识和 123 组易混词。逻辑填空保持原有高质量正式题与待核隔离，新增稳定性改为在移动端切后台、锁屏和 `pagehide` 时补写最新练习存档，答错即时错题快照和按需展开解析继续保留。

本地核心测试为 248/248，Node 22 服务端测试为 31/31，Web 构建通过，首屏 gzip 为 152,498 B。APK 大小为 9,352,954 B，SHA-256 为 `f32d91677ac0a043a003663c4eabebb1e89af39192451a82cd1588f2a633a69c`，官网和 GitHub 下载摘要一致。线上 `/api/health` 与 `/api/release` 已确认 `apkReady=true`、`releaseMismatch=false`、`strictMode=true`、`storageEngine=sqlite`。详细范围见 [v0.0.21 升级计划](docs/MAJOR-UPGRADE-20261209-V0.0.21.md) 与 [v0.0.21 发布说明](releases/release-notes-v0.0.21.md)。

## v0.0.20 题库质量与多科扩充（已发布与线上验收）

本版扩充至 2500 个学习词条、1593 道正式逻辑填空、418 组辨析、400 道阅读、526 道类比、400 道定义、1000 道常识与 200 道政治组合。公开回忆资料、组合改编、词典引用与独立精编分别保留来源身份及审核范围，20 道待核资料保持隔离。数量、来源与限制见 [验收说明](docs/MAJOR-UPGRADE-20261209-V0.0.20.md)。

逻辑填空正式题继续保留四项判据和原句线索。练习逐题保存错题和部分成绩，刷新可恢复完整题文及选项顺序，支持各科错因、答对但不确定与同考点补练。词条可以进入相关语境题和辨析，来源详情按需加载。手机入口、分页和解析折叠沿用现有结构。

`npm test` 为 247/247 通过，Node 22 服务端 31/31 通过，Web 构建通过，首屏 gzip 为 152,442 B，10 项真实文件变异均被拦截。Android 学习数据与练习存档增加原生同步保存，模拟器已通过 v0.0.18 覆盖升级、旧数据保留、强制结束后续做和完成后防重验证。v0.0.20 / versionCode 30 已完成版本源、发布清单、GitHub Release 与生产验收，预览继续使用 5174 端口。

### v0.0.20 发布回执

发布源码提交为 `b1ed1428a0d9d92de65c03e47806df33a9a8ef27`，历史 GitHub Release v0.0.20。生产 `https://kaogong.art/api/health` 已确认 v0.0.20 / versionCode 30、`apkReady=true`、`releaseMismatch=false`、`strictMode=true`、`storageEngine=sqlite`。官网首页、下载页与 `/app/` 返回 HTTP 200，官网与 GitHub 完整下载包已逐字节核对。

APK 为 `9,057,875 B`，SHA-256 为 `c06574521f86157620d854c31f03ac57e5a3c3c2ac4ba81a3d730fc34f1bd0b2`，签名摘要沿用历史证书。生产发布前回退包位于 `/opt/xiaoan/.release-backups/v0.0.20-pre-20261209-b1ed142/pre-release.tar.gz`，不含 `server/data`。本地证据与恢复清单位于工作区 `历史归档/本地回退存档/20261209-v0.0.20-release/`。APK 需更新到 0.0.20 才能看到新题，网页版随生产部署更新。

## v0.0.18 首批内容验收

200 个新词已进入正常记忆词库，第 75—84 组可直接浏览。逻辑填空增加 100 道首批精编，每题提供语境线索、四项判据、当前词对辨析及复核修订号。言语右上角核验可按页查看本批内容，另新增 20 组辨析阅读卡与 22 道各科样板。来源清单与审核范围见 [本批审核记录](docs/CONTENT-REVIEW-20261208.md)。

逻辑填空练习页按范围和题量开始组题。答错即保存完整题目快照，中途返回记录已答题量与得分，最后一题即时结算。逐项解析、易混词辨析和来源依据默认收起；旧题缺少结构化判据时仍可展开其完整文字解析。结果页优先显示错题，并按每页 5 条展开复盘。该版本另将待核答案资料与正式组卷分开。

## 界面实拍预览

### 1. 液态玻璃多页官网 & 离线扫码发布中心

> 采用 iOS 26 / 澎湃 OS 质感**液态玻璃悬浮胶囊滑动指示导航栏**（支持点击弹性滑行与按住横向拖动切页），独立拆分为 **首页 / 试刷一题 / 下载更新 / 更新日志** 四页，零外链 CDN、本地生成嵌有「小岸」图标的 SVG 二维码。

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/preview-portal-hero.png" alt="小岸官网首页" width="100%" /><br />
      <sub><strong>官网首页</strong> · 拟人化小岸互动陪伴 + 实时考期倒计时</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/preview-portal-download.png" alt="小岸下载更新页" width="100%" /><br />
      <sub><strong>下载更新页</strong> · SHA-256 校验 + 离线 SVG 扫码下 APK</sub>
    </td>
  </tr>
</table>

### 2. 平板 & 手机双端原生学习体验

> 平板端配备**默认展开且支持一键折叠的 Liquid Glass 侧边导航**与双栏 Bento 首页；手机端配备悬浮胶囊底部滑动导航、触控笔防误触草稿板、悬浮自由拖拽缩放键盘及 OLED 纯黑护眼模式。

<table>
  <tr>
    <td width="72%" align="center">
      <img src="docs/assets/preview-tablet-home.png" alt="小岸平板端首页" width="100%" /><br />
      <sub><strong>平板横屏双栏 Bento 首页</strong> · 侧边栏默认展开且可折叠为图标栏</sub>
    </td>
    <td width="28%" align="center">
      <img src="docs/assets/preview-phone-home.png" alt="小岸 Android 手机端" width="100%" /><br />
      <sub><strong>Android 手机真机</strong> · 悬浮胶囊底栏</sub>
    </td>
  </tr>
</table>

### 3. 政治理论每日精选 & 诚实轻量「本周变化」

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/preview-theory-card.png" alt="政治理论原文对照卡" width="100%" /><br />
      <sub><strong>政治理论精选（24 篇）</strong> · 原文依据与说明严格区隔 + 区别对照 + 回忆小测</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/preview-review-weekly.png" alt="复盘本周变化" width="100%" /><br />
      <sub><strong>复盘 · 本周变化</strong> · 同规格耗时/正确率前后对比 + 客观测验与自评分开统计</sub>
    </td>
  </tr>
</table>

### 4. 申论提分宝库 · 公文答题卡样板 & 安徽 A/B/C 三套卷

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/preview-shenlun-anhui.png" alt="申论安徽三套卷素材" width="100%" /><br />
      <sub><strong>安徽 A/B/C 三套卷</strong> · 大作文框架 + 本土硬核案例与规范词翻转</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/preview-shenlun-formats.png" alt="16 类高频公文格式样板" width="100%" /><br />
      <sub><strong>16 类高频公文格式</strong> · 拟真答题卡排版样板 + 1 分钟避坑快测</sub>
    </td>
  </tr>
</table>

---

## 核心功能亮点

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>📊 行测资料分析 & 速算专项</h3>
      <ul>
        <li><strong>一表通算</strong>：13 项高频指标联动训练（现期/基期/增长量/增长率/比重/平均数/百化分），支持填空与四选一双模式。</li>
        <li><strong>18 项基础速算（含考场进阶）+ 10 类数字推理</strong>：提供标准/考场进阶双难度、精算/标准/速估三档容差与极简偏差率复盘卡。</li>
        <li><strong>哒哒机械音效键盘 &amp; 小岸互动动画</strong>：悬浮自由拖拽缩放键盘按下即触发清脆「哒哒哒」敲击声与 <code>EFFECT_TICK</code> 轻震；答对连击递增和弦 + 小岸弹跳撒花，答错温暖「噔-噔」+ 小岸歪头打气。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>📝 申论提分宝库（安徽 A/B/C + 4 张公文底牌）</h3>
      <ul>
        <li><strong>提出对策积累</strong>：4 步审题踩分框架 + 20 组八维万能对策，支持关键词搜索与<strong>一键填空回忆模式</strong>。</li>
        <li><strong>16 种考场公文格式 + 4 张 10 秒判定底牌</strong>：覆盖标准全格式、讲话发言、调研方案与简报提纲，附拟真答题卡样板与 <strong>16 题</strong>避坑快测。</li>
        <li><strong>安徽三套卷专属库</strong>：A 卷（省市综合）/ B 卷（县乡基层）/ C 卷（行政执法）本土案例、金句、大作文模板与 <strong>46 组</strong>大白话转规范词。</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>⚔️ 本地 1837 道逻辑填空与 4040 个学习词条</h3>
      <ul>
        <li><strong>1837 道正式逻辑填空</strong>，另有 20 道答案待核资料。作答后按需展开词义、语境线索与逐项判据，完整解析保留到错题快照和续做存档。</li>
        <li>词库共 <strong>206 组 4040 个</strong>成语、四字表达与双字实词，另有 633 组易混词辨析，支持个人词条查重、间隔复习和相关题目跳转。</li>
        <li>十年词频检索覆盖 2017—2026 年 392 套国考、省考公开题卷样本，2,012 道去重题、7,492 个统计词形，附年度频次和来源。新增 40 道语料选词原创练习，原有 24 道讲义框架题同步重审。</li>
        <li>学习首页以 <strong>8 个核心入口</strong>直达六科、硬核小题实验室与 FSRS 抢救雷达，言语理解与表达入口显示逻辑填空题数与成语词量，常识入口显示实际题库题数。</li>
        <li>言语、常识、判断科目采用简洁专项入口，进入专项后选择题型与题量。词库和考点目录按 6～8 条分页，进入单条后阅读辨析或解析。行测速算移除高频专项直达卡片，下方速查与热身内容上移。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🧭 马克蓝字填空讲义 · 原文对照卡 &amp; 账号云同步</h3>
      <ul>
        <li><strong>马克 2026–2027 政治理论讲义（55 专题 / 1,817 处考点）</strong>：完整收录 14 部分（含《政治经济学》选学 + 15 题随堂测），点一下翻出答案、再点隐藏；另含 <strong>原文对照卡</strong>（<code>/api/content/theory</code>）。</li>
        <li><strong>个人头像昵称自定义 &amp; 跨设备云同步</strong>：支持相册裁剪上传头像 / 6 款预设头像、小岸账号注册登录跨设备无损云同步，并内置标准微信 OAuth 2.0 后端接口（配置环境变量即可启用）。</li>
        <li><strong>真 IPv4 优先直连原生更新器</strong>：Android 端内置直连 Socket+TLS IPv4 优先下载引擎，强制域名白名单与 64 位 SHA-256 校验（弹窗明示校验码）。</li>
      </ul>
    </td>
  </tr>
</table>

---

## 技术架构

<div align="center">
  <img src="docs/assets/architecture.svg" alt="小岸多端与自动更新系统架构图" width="100%" />
</div>

```text
Xiao-An/
├── packages/core/       # 核心题库、资料评分、百词斩成语 SRS、申论素材与本地存储（TypeScript）
├── apps/web/            # React 19 + Vite 前端应用 + Capacitor Android 工程（手机/平板双端）
├── apps/mp-weixin/      # 微信小程序同步核心与页面
├── server/              # 零第三方依赖 Node.js 服务（四页液态玻璃官网 + /app/ + /api/release + 206 APK 分发）
│   ├── portal/          # 官网静态页、液态玻璃胶囊脚本、纯本地离线 SVG 二维码生成器
│   └── releases.json    # 动态发布清单与历史更新日志
├── deploy/              # 生产环境 systemd、Nginx HTTPS 配置与免重启热发包脚本
├── docs/assets/         # README 矢量图与多端实机截图
└── scripts/             # 核心同步与图标生成脚本
```

---

## 下载与快速开始

### 直接使用（无需配置环境）
- **访问官网与扫码下载**：[https://kaogong.art/download](https://kaogong.art/download)
- **GitHub Releases 下载 APK**：[GitHub Releases 下载 APK](https://github.com/daniei-chen/Xiao-An/releases)（应用内更新包含 SHA-256 校验，历史版本用户可覆盖升级）
- **v0.0.30 更新要求**。APK 更新到 v0.0.30 才能获得本版架构优化与离线索引升级，网页版打开即可使用。
- **浏览器 / iPad 免安装在线刷题**：[https://kaogong.art/app/](https://kaogong.art/app/)

### 本地开发与自行构建

> **版本号只有一个权威源：仓库根目录的 `version.json`**（`version` + `versionCode`）。
> Gradle（`apps/web/android/app/build.gradle`）与前端派生文件 `apps/web/src/utils/version.generated.ts` 都读它；
> `npm test` 开头会跑 `version:check`，派生文件与 `version.json` 不一致即失败。
> 发版时改 `version.json` → `npm run build:apk` → `deploy/publish-apk.sh`；
> **不要**在 `build.gradle` 里写死 `versionCode` / `versionName`，也不要手改 `version.generated.ts`
> （历史上这三处字面量各自漂移过）。

```bash
# 1. 克隆仓库并安装依赖
git clone https://github.com/daniei-chen/Xiao-An.git
cd Xiao-An
npm install

# 2. 运行全量门禁（263 项测试，含 core、排版、对比度、服务端与版本校验）
npm test

# 3. 构建 Web 生产包并启动本地全栈服务（官网 / + 在线版 /app/ + 发布接口）
npm run build:web
npm run dev:server
# 访问 http://localhost:3870/app/

# 4. 构建 Android 客户端 APK（需配置 JDK 17 与 Android SDK）
npm run build:apk

# 5. 发版前一键核验（生成 APK 并验证签名清单后执行）
node scripts/release-xiaoan.mjs --check-only
```

---

## 协作约定（多 Agent 开发与文档延续）

> **改代码前先读 [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md)**（工作区环境下同时阅读工作区根目录的 `AGENTS.md`、`DEV_LOG.md` 与 `服务器与GitHub运维手册.md`）。

### 开发文档与日志延续规则（强制）

**每次功能迭代、UI/架构调整或发版上线，必须同步维护开发文档，缺失文档更新的提交视为未完成：**

1. **随仓规范文档**：同步更新 [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) 中的版本基线、产品边界、门禁规则与发版流程（禁止写入服务器 IP、私钥、Token 或个人本机绝对路径）。
2. **开发日志**：工作区根 `DEV_LOG.md` 顶部必须追加一条，重点写「为什么」「认知修正」与「被门禁抓到的坑」。

理由：不同 Agent 不断接手时，代码只能告诉下一个 Agent「是什么」，只有同步维护的开发文档与日志能告诉它「产品边界、为什么这样取舍、以及别再踩哪个坑」。

### 三条最容易出人命的硬约束

1. **不换 Android 签名** —— 换签名 = 用户无法覆盖安装 + 丢本地记录
2. **`capacitor.config.ts` 的 `androidScheme` 必须保持 `'http'`** —— 改 https 会让
   WebView origin 变化、localStorage 读不到，**所有用户本地数据凭空消失**
3. **`storage.ts` 绝不能 import `markLecture.js`** —— 会把 32 万字讲义拖进首屏

### 门禁与随仓文档

`npm test`（**262 项**）必须全绿，且 `npm run build:web` 须通过文案白名单、板块命名守卫与首屏 gzip `≤ 252,036 B` 校验。新增测试文件要同时接进**两处**入口（根 `package.json` 与 `packages/core/package.json`），否则门禁自检会红。

完整多 Agent 协作边界、产品定位延续规则、发版 preflight 与踩坑清单见 [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md)。

---

<div align="center">
  <sub><strong>道阻且长，行则将至。公考这一路，小岸陪着你。✦</strong></sub><br />
  <sub><a href="https://kaogong.art">kaogong.art</a> · <a href="https://kaogong.art/app/">在线网页版</a> · <a href="https://kaogong.art/changelog">更新日志</a></sub>
</div>
