# 小岸 (Xiao-An) · 多 Agent 开发迭代与发版规范文档

> 本文件随 Git 仓库同步分发，是任何开发成员与 AI Agent 接手代码、延续产品设计边界、执行质量门禁、推送 GitHub 发版与生产原子部署的**仓库内规范指南**。
> 本地工作区根目录（如有）同时维护跨会话的 `AGENTS.md`、`DEV_LOG.md` 与 `服务器与GitHub运维手册.md`。

---

## 1. 当前版本基线（2026-12-12）

| 维度 | 当前值 |
|---|---|
| 权威版本源 | 根目录 [`version.json`](../version.json) 为 **`v0.9.0`** / `versionCode: 49` |
| 发布基线 | 官网与 GitHub 已正式发布 v0.9.0，发布源码提交为 `6d3f1f6`（Tag `v0.9.0`），正式发布回执已随 `main` 同步 |
| 线上官网与 Web App | `https://kaogong.art` · `https://kaogong.art/app/` · `https://kaogong.art/download` |
| 自动化门禁 | `npm test` 共 **366 项**（含 `v030-*`、`v040-*`、`v100-*`、`v050-*`、`v060-*`、`v070-*`、`v080-coach-drills.test.mjs`、`v090-maturity-os.test.mjs` 在内的来源、旧快照判分、续做、同步、原生存档、字体/架构/批量守卫及 20,000 次 Fuzz 压测） |
| Node 22 服务端门禁 | `npm run test:server:node22` 共 **35 项**（含 `sqlite`/`json` 双引擎云同步 v2 gzip、5 快照上限、快照备注与空间统计、勘误热补丁与脱敏诊断路由） |
| 首屏体积预算 | 首屏 5 文件 gzip `≤ 252,036 B`，当前构建实测 `170,981 B`（离线清单 128 项 / `28.65 MB`，搜索索引 13,489 条 / 6 主分片 + 言语双子片，Vite 构建零循环分包警告） |
| 发布分支 | `main` |
| 当前正式内容 | **4,410 个**学习词条（221 组）、**1,877 道**正式逻辑填空、**633 组**辨析、**453 道**片段阅读 + **60 道**阅读微技 + **40 题**干扰排雷、**523 道**可练类比、**640 道**定义、**1,193 道**常识（含 **160 张**历史时间轴/对比/速记卡）、**60 张**法条数字卡 + **40 题**快判（均注明法条依据）、**229 道**政治组合 + **80 组**红蓝易混辨析、**200 组**申论规范词 + **50 例**错因 + **60 道**上位词概括 + **50 题**格子纸工坊 + **12 份**公文找茬 + **30 题**小标题 + **50 题**采分词改写 + **30 题**高光句规范词转译 + **30 张**公文模板卡、**36 组 180 道**资料分析 + **139 题**资料微专项（含混合/两期/隔年增长再生器与三步速算串联 30 题）+ **24 大**数量母题 + **24 条**图推规律（含 **24 题**孪生母题对比分支）+ **3D 空间 / 6 类逻辑 Pro / 翻译 40 题 / 力度 PK 36 题 / 论证杀招 45 题 / 集合谬误 35 题 / 语句排序 30 题 / 朴素逻辑 28 题**（全科迁移考点 **209 项**，另有云同步个人记忆 OS 2.0 卡库、10 张新手 Starter 记忆卡、备考阶段教练引擎与全站透明勘误热补丁层）。另有 18 道类比与 20 道逻辑填空待核 |
| APK 构建核验 | v0.9.0 / versionCode 49，`10,792,601 B`（Release 非调试外部签名包，`DEBUGGABLE_FLAG_COUNT=0`），SHA-256 `a81629541b747fd49834324793407e2d3a86584b62fa7dfd9bf936445619c65e`，签名沿用原证书 |

### v0.9.0 正式发布（商业级成熟与信任打磨版 · 非商业化无收费重构）

- 发布基线：`v0.9.0` / `versionCode 49`（提交 `6d3f1f6`，Tag `v0.9.0`），已同步上线 [GitHub Release](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.9.0) 与 `https://kaogong.art`。
- 核心升级：
  - 新增 `v090MaturityOs.ts` 与 `<OnboardingWizardModal />`（15 秒冷启动可选引导 + 10 张入门 Starter 记忆卡冷启动热身）；
  - 新增服务端 `maturityStore.mjs`、`maturityRoutes.mjs`、`publicContentRoutes.mjs` 及前后台透明勘误热补丁闭环（`GET /api/errata/patches`、后台「转为勘误补丁」与审核审计日志、刷题器即时勘误提示条）；
  - 上线 `<PrivacySovereigntyModal />`、Anki UTF-8 `.tsv` 导出、`scrubSensitiveText` + Opt-in 脱敏诊断上报（`POST /api/diagnostics`）、「我的」页 3 项云同步统计与一键重连、复盘页 750×1000 Canvas 战报长图，以及下载页微信提示横幅与安装引导；
  - Android 启用 `buildTypes.release`（`debuggable false`、`zipAlignEnabled true`、严禁 `signingConfig`）+ `scripts/sign-release-apk.mjs` 外部签名脚本，CI 工作流模板沉淀于 `deploy/ci-github-actions.yml`。
- 核验结果：`npm test` 366/366、`npm run test:server:node22` 35/35、`e2e-headless.mjs` 27 路径 0 异常 0 报错、`npm run build:web` 离线清单 128 项 / `28.65 MB` / 首屏 gzip `170,981 B`；Release APK `10,792,601 B`（`DEBUGGABLE_FLAG_COUNT=0`，本轮未连接设备执行实装），官网与 GitHub 下载 APK SHA-256 均严格一致，生产 `/api/health`、`apkReady=true`、`apkVersion="0.9.0"`、`releaseMismatch=false` 且 SQLite 主库 inode 保持 `1835788`。

### v0.8.0 正式发布（备考阶段自适应教练 × 错题脱敏闭环 × 高阶肌肉专练 × 单手护眼架构升级）

- **自适应备考阶段教练 × 错题脱敏闭环**：`types.ts`、`storage.ts` 与新模块 `v080CoachEngine.ts` 扩展 `MistakeItem`（`desensitizedStreak`、`wrongCount`、`autoCardDismissed`）与 `AuxiliaryDrillPrefs`（`oneHandMode`、`warmPaper`、`bedtimeAudioMode`），实现 `computeExamPhaseStrategy`（基础/强化/冲刺三期配比）、FSRS 雷达每日 3 步动态处方 `buildDailyCoachPrescription`、错题红牌/黄牌/脱敏/归档四态演化（连对 3 次脱敏，红牌需填 >=6 字防坑记忆锚解锁）、`generateAutoDraftCardsFromMistakes` 与四格式笔记批量导入 `parseExternalStudyNotes`（`fenbi`/`weread`/`anki`/`auto`）。
- **高阶肌肉专练 × 全站检索 13,489 条**：`v080AdvancedDrills.ts` 新增言语一词一串考法链（`WordExamChainView.tsx`）、资料三步速算串联 30 题（`DataThreeStepRunner.tsx`）、图推孪生母题对比分支 24 题（`GraphicTwinBranchView.tsx`）、申论高光句规范词转译 30 题（`ShenlunHighlightTranslateView.tsx`）与运行时 `shuffleDrillOptions` 洗牌，统一并入 `v030MicroHub.ts` 碎片混刷与对症推荐池；离线搜索扩至 **13,489 条**。
- **单手抽屉 × 三场景护眼 × 全栈模块化重构**：新增移动端 `<BottomSheet />` 收纳次级筛选、导入与草稿卡审核，新增护眼暖纸色主题（`warmPaper`）、通勤单手拇指模式（`oneHandMode`）与电台睡前极简 OLED 黑屏；服务端 `server/index.mjs` 拆出 `server/lib/{cryptoAuth,httpHelpers,releaseHelpers}.mjs`，样式拆出 `print.css`/`flashcard.css`/`v080-ui.css`，Vite 新增 `data-v080-coach`/`data-v080-drills` 懒分包，Android 抽离 `NativeApkUpdaterHelper.java` 并为 `XiaoAnRescueWidgetProvider.java` 增加备考阶段标签。
- **验收与发布回执**：`npm test` 358/358（含 `v080-coach-drills.test.mjs` 7 条与脱敏阈值真文件变异验证）、`test:server:node22` 33/33、`build-verbal-corpus.mjs --check` 与 `e2e-headless.mjs`（24 条端到端路径 0 异常 0 报错）全部通过；Gradle 构建与签名验签通过，本轮发版未连接物理真机或模拟器执行安装实测（`adb devices` 无在线设备）；GitHub Release [v0.8.0](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.8.0) 与生产均已正式上线（源码提交 `d6fb463`），`/api/health` 返回 `apkReady=true`、`apkVersion="0.8.0"`、`releaseMismatch=false`、`strictMode=true`、`storageEngine="sqlite"`，`/api/release` 返回 `0.8.0 / 48`，`/app/sw.js` 为 `xiaoan-web-assets-v0.8.0-48`、`/app/offline-manifest.json` 总计 `30,001,382 B`（124 项），双源完整下载 APK 均核验为 `12,808,747 B`、SHA-256 `0539b1b5e92265fe275730ad5dcc0e7a600ebf06a3e3e3ac64bf14e146f81c8e`。APK 需更新到 0.8.0 才能获得 Android 原生升级组件与桌面小组件阶段标签等客户端更新；网页版打开即可使用。

### v0.7.0 正式发布（个人记忆 OS 2.0 × 255 题 5 秒条件反射 + 90 卡 × 黄金流程 × 电台/原生 3.0）

- **个人记忆 OS 2.0 闭环**：`types.ts`、`storage.ts` 与新模块 `v070MemoryOs.ts` 支持 `starred`/`deck`/`mnemonic`、错题 `userMnemonic`、`parseClozeSegments` 真蓝字逐项挖空解析、`buildCustomReviewBatchFromMistakes`、`buildPocketFoldableHtml`、6 维 `computeSyncDiffSummary`、`computeWeeklyComparison`、`buildDailyGoldenCombo` 与 `classifySharedImportText`；`QuickFlashcardStream.tsx`、`GenesisLabPage.tsx`、`MarkLectureReader.tsx`、`ReviewPage.tsx` 与全站刷题器打通一键收卡、反向抽测、`? 犹豫 (U)` 标定、快捷键与 A4 双栏口袋折页打印导出，导入备份前强制确认 6 维差异。
- **255 题 5 秒条件反射 + 90 卡 + 3 类资料程序化题库**：`v070ReflexScience.ts`（资料 3 秒定性快判 45、论证杀招 45、集合谬误 35 + 混合/两期/隔年增长随机再生器）与 `v070ReflexHumanities.ts`（片段干扰排雷 40、申论 10 秒采分词改写 50、公文段落模板 30 卡、注明法律依据的高频法条数字 60 卡 + 40 题快判），由 `data-v070-reflex-sci`/`hum`/`memory-os` 懒分包承载（保持 Vite 零循环），搜索索引扩至 **13,405 条** 且言语分片均衡拆分为 `verbal_words`（`1,820,861 B`）+ `verbal_context`（`1,864,914 B`）。
- **黄金通关流 × 电台 3.0 × Android 媒体控制与开机续闹**：`CognitiveRadarPage.tsx` 上线「今日黄金 5/10/15m 通关流」与「考前冲刺」；`v100UnifiedEngine.ts` & `AudioStudyPlayer.tsx` 新增第 6 频道「法条数字 & 资料公式台」、单条循环与反向盲听；Android 新增 `AudioControlService.java`、`BootReminderReceiver.java`、升级 `DailyReminderReceiver.java` 与 `MainActivity.java`（Android 13+ 通知权限与 `ACTION_SEND` 智能入卡）；抽离 `ReviewDiagnosisSection.tsx`、`ShenlunPracticePanels.tsx` 与 `IdiomDeckViews.tsx`。
- **验收与发布回执**：`npm test` 351/351（含 `v070-memory-reflex-os.test.mjs` 与 `parseClozeSegments` 真文件变异验证）、`test:server:node22` 33/33、`build-verbal-corpus.mjs --check` 与 `e2e-headless.mjs`（20 条端到端路径 0 异常 0 报错）全部通过；Gradle 编译与签名验签通过，本轮发版未连接物理真机或模拟器执行安装实测（`adb devices` 无在线设备）；GitHub Release [v0.7.0](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.7.0) 与生产均已正式上线（源码提交 `930f963`），`/api/health` 返回 `apkReady=true`、`apkVersion="0.7.0"`、`releaseMismatch=false`、`strictMode=true`、`storageEngine="sqlite"`，`/api/release` 返回 `0.7.0 / 47`，`/app/sw.js` 为 `xiaoan-web-assets-v0.7.0-47`、`/app/offline-manifest.json` 总计 `29,783,652 B`（117 项），双源完整下载 APK 均核验为 `12,723,597 B`、SHA-256 `169b04c565f6907d11248e4c9e47f226967d66927c0b2a4f4235fdb772956cd5`。APK 需更新到 0.7.0 才能获得 Android 通知栏媒体控制、开机/更新续闹与全链路离线更新；网页版打开即可使用。

### v0.6.0 正式发布（个人记忆资产全链路 × 5 秒条件反射 × 复盘 3.0 × Android 原生 2.0）

- **个人记忆资产全链路打通**：`types.ts` 与 `storage.ts` 在 `AuxiliaryStudyState` 中新增 `customMemoryCards`（上限 500 张，按 `id + updatedAt` 合并）与 `dailyReminder`（复用既有 `auxiliaryState` 云同步分桶与 `resetAt` 清空水位）；新建 `v060PersonalMemory.ts` 实现零依赖 `parseBulkMemoryCards`（支持 `::` / `|` / Tab / CSV、自动跳过表头/`#` 标题/`>` 引文与去重）、`exportMemoryCardsToMarkdown` 及 `computeSubjectSpeedAccuracyMatrix`；刷题揭晓（`MicroDrillRunner` / `IdiomContextRunner` / `ReadingFragmentRunner`）支持一键「收进记忆卡」，并打通 FSRS 临界抢救（`fsrsPro.ts` `custom_memory_card`/`custom_cloze`）、3D 单手闪卡、离线公考电台第 5 频道「我的私人笔记台」（`v100UnifiedEngine.ts`）与考前 7 天易错手册（`v050MaturityEngine.ts`）。
- **90 题 5 秒条件反射微专练 × 实验室实战打通**：`v060ReflexMicro.ts`（懒分包 `data-v060-reflex`，gzip `24.19 kB`）新增资料「5 秒公式瞬识与避坑」（32 题）、言语「语句排序·首句与捆绑」（30 题）与判断「朴素逻辑·突破口秒锁」（28 题），同步并入离线搜索索引（扩至 **13,060 条 / 6 分片**）；`GenesisLabPage.tsx` 接入全站错题/FSRS/每日目标与私人记忆卡包，`NumberSeriesPage.tsx` 补齐 `registerBackHandler`。
- **复盘 3.0 × 专注联动常亮 × 搜索行内预览**：`ReviewPage.tsx` & `Heatmap28.tsx` 支持点击 28 天热力图查看当日明细、全科「速度 × 正确率」四象限诊断卡及「仅未标错因」「仅未复测 (0次)」快捷筛查与听背；`useFocusTimer.ts`、`FocusPage.tsx` 与 `AudioStudyPlayer.tsx` 接入 Wake Lock + 原生常亮与关联计划完成勾选；`GlobalSearchModal.tsx` 支持「预览/收起」行内展开不打断当前题局。
- **Android 原生质感 2.0**：新增 `values-night/styles.xml` 与 `MainActivity.java` `xiaoan_ui_prefs` 冷启动主题色防白闪、`setKeepScreenOn(boolean)`（`FLAG_KEEP_SCREEN_ON`）及 `DailyReminderReceiver.java` 纯本地温和复习提醒（`ProfilePage.tsx` 可配开关与时段）。
- **验收与发布回执**：`npm test` 342/342（含 `v060-personal-reflex.test.mjs` 与真文件变异验证）、`test:server:node22` 33/33、`build-verbal-corpus.mjs --check` 与 `e2e-headless.mjs` 全部通过；Android 15 模拟器（`ZaichangP0QA`，未连接物理真机）完成 `v0.5.1 → v0.6.0` 不卸载覆盖安装与 `ACTION_SEND` 实测（`PID 1662`，`FATAL_COUNT=0`）；GitHub Release [v0.6.0](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.6.0) 与生产均已正式上线（源码提交 `2feb7aa`），`/api/health` 返回 `apkReady=true`、`apkVersion="0.6.0"`、`releaseMismatch=false`、`strictMode=true`、`storageEngine="sqlite"`，`/api/release` 返回 `0.6.0 / 46`，`/app/sw.js` 为 `xiaoan-web-assets-v0.6.0-46`、`/app/offline-manifest.json` 总计 `29,275,785 B`（110 项），双源完整下载 APK 均核验为 `12,526,426 B`、SHA-256 `976c566cb20993e554d1bfad23aa5d0c49cb44aa13198bc59cf8b0de7b3699e3`。APK 需更新到 0.6.0 才能获得 Android 夜间冷启动防白闪、原生常亮/本地每日提醒与上述个人记忆资产、90 题条件反射微专练、复盘 3.0 及搜索预览全链路更新；网页版打开即可使用。

### v0.5.1 正式发布（两轮极限打磨 · 每日目标闭环、流式搜索、全刷题器纠错与手册 2.0）

- **每日目标闭环与逾期顺延**：`v050MaturityEngine.ts` 新增 `computeDailyGoalProgress` 与 `findOverdueTodos`；`CognitiveRadarPage.tsx` 驾驶舱新增今日目标进度条及 `10/20/30/50` 快捷切换，`ProfilePage.tsx` 学习偏好新增「每日目标题量」，`PlanPage.tsx` 支持近 7 天未完成计划一键「顺延到今天」。
- **流式搜索、全站纠错、未刷优先与微专练即时错因**：`GlobalSearchModal.tsx` 改为小分片优先流式加载并支持失败重试；`QuestionErrataModal` 扩展接入 `VerbalChoiceRunner.tsx`、`PoliticalComboRunner.tsx`、`DataAnalysisSetRunner.tsx`、`JudgmentPage.tsx`、`CommonSensePage.tsx` 与 `QuantTemplatesPage.tsx`（覆盖全站 9 套刷题器）；`DataAnalysisPage.tsx`、`QuantTemplatesPage.tsx`、`CommonSensePage.tsx`、`TheoryPage.tsx` 与 `ShenlunPage.tsx` 全部切入 `prioritizeUnseenDrills` 并修复申论错题/闪卡 FSRS 回写；`MicroDrillRunner.tsx` 答错支持直接点选 `getMistakeCauseTags` 归因。
- **易错手册 2.0 · 闪卡撤回朗读 · 电台慢速重听 · 讲义精读 2.0**：`buildPreExamCheatbookMarkdown` 支持错因频次 Top 诊断、`idiomProgress` + `IDIOM_LIBRARY` 薄弱高频成语与 `MARK_LECTURE_PARTS` 讲义真实中文标题；`ReviewPage.tsx` + `theme.css` 支持一键复制全文与 `body.printing-cheatbook` 纯净打印隔离；`QuickFlashcardStream.tsx` 新增「撤回」（`Ctrl+Z`/`Backspace`）与「朗读」；`AudioStudyPlayer.tsx` 新增 `0.85x` 与「重听本条」；`MarkLectureReader.tsx` 新增「下个未翻」、重点朗读、`A-/A/A+` 字号调节及云同步状态水合。
- **样式与返回栈加固**：修复 `--surface-card` 与 `--shadow-floating` 未定义变量并补深 `[data-theme='dark'][data-oled='1']` 卡片层级；`ShenlunGridWorkshop.tsx` 接入单题返回栈与 `savedDrafts` 水合；`VerbalChoiceRunner.tsx` 与 `DataAnalysisSetRunner.tsx` 补齐 `1-4 / A-D` 与 `Enter / Space` 快捷键。
- **验收与发布回执**：`npm test` 336/336（含 `v050-maturity-engine.test.mjs` 两轮单测与两次真文件变异验证）、`test:server:node22` 33/33、`build-verbal-corpus.mjs --check` 与 `e2e-headless.mjs` 全部通过；Android 15 模拟器（未连接物理真机）完成 `v0.5.0 → v0.5.1` 不卸载覆盖安装与 `ACTION_SEND` 实测（`FATAL_COUNT=0`）；GitHub Release [v0.5.1](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.5.1) 与生产均已正式上线（源码提交 `3f6d722`），`/api/health` 返回 `apkReady=true`、`apkVersion="0.5.1"`、`releaseMismatch=false`、`strictMode=true`、`storageEngine="sqlite"`，`/api/release` 返回 `0.5.1 / 45`，`/app/sw.js` 为 `xiaoan-web-assets-v0.5.1-45`、`/app/offline-manifest.json` 总计 `29,128,410 B`（109 项），双源完整下载 APK 均核验为 `12,467,879 B`、SHA-256 `7e9f46a8fd9e277ec665273d5413d280e76cd0e58a2d5ebb64068a9c6496b32f`。APK 需更新到 0.5.1 才能获得上述客户端完整交互打磨、Android 返回栈与原生 TTS 全链路更新；网页版打开即可使用。

### v0.5.0 正式发布（100 分成熟打磨版 · 分片搜索、崩溃自救、题目纠错与考前易错手册）

- **分片离线搜索与懒加载**：`scripts/build-search-index.mjs` 将 12,970 条离线检索按 6 大学科（`verbal` / `judgment` / `common_sense` / `theory` / `shenlun` / `formula`）拆分为 `searchIndex.<scope>.generated.json`（做字段去重与 72 字摘要裁剪），`GlobalSearchModal.tsx` 与 `vite.config.ts` 按当前选定作用域按需加载分片，避免 6.4 MB 单体资源首检加载。
- **全站崩溃自救、SW 热更新、边缘防误触与 NativeTtsHelper**：新建 `AppErrorBoundary.tsx`（含分片错误分类、返回首页、清缓存硬刷新、错误复制与学习存档 JSON 急救导出）；`sw.js` 与 `main.tsx` 支持 `SKIP_WAITING` 与顶部 `.sw-update-bar` 提示；`useUnifiedDrillFeedback.ts` 与 `QuickFlashcardStream.tsx` 增加 `24px` 系统边缘手势安全区与 `10px` 严格方向锁定；Android 原生 `TextToSpeech` 抽离到 `NativeTtsHelper.java` 并接入中文语言包探测与缺包秒回退（`__xiaoanTtsFallback`）。
- **题目一键纠错、未刷优先队列、15 秒引导与考前手册**：`v050MaturityEngine.ts` 新增 `prioritizeUnseenDrills`、`buildQuestionErrataPayload` 与 `buildPreExamCheatbookMarkdown`，`storage.ts` / `useAppStore.ts` 支持跨端同步 `microSeenIds`（上限 1200）、`onboardingDone` 与 `dailyGoalQuestions`；`QuestionErrataModal.tsx` 全量接入逻辑填空/片段阅读/微专练；`CognitiveRadarPage.tsx` 为零记录新用户提供内联 15 秒每日目标轻引导，`ProfilePage.tsx` 加入 `.sync-status-dot`，`ReviewPage.tsx` 新增「考前 7 天专属易错手册」打印预览与 `.md` 导出。
- **验收与发布回执**：`npm test` 331/331（含 `v050-maturity-engine.test.mjs` 与真文件变异验证）、`test:server:node22` 33/33、`build-verbal-corpus.mjs --check` 与 `e2e-headless.mjs`（含首次引导、纠错弹窗、分片搜索与考前易错手册弹窗）全部通过；Android 15 模拟器（未连接物理真机）完成 `v0.4.0 → v0.5.0` 不卸载覆盖安装与 `ACTION_SEND` 实测（`FATAL_COUNT=0`）；GitHub Release [v0.5.0](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.5.0) 与生产均已正式上线（源码提交 `0539d05`），`/api/health` 返回 `apkReady=true`、`apkVersion="0.5.0"`、`releaseMismatch=false`、`strictMode=true`、`storageEngine="sqlite"`，`/api/release` 返回 `0.5.0 / 44`，`/app/sw.js` 为 `xiaoan-web-assets-v0.5.0-44`、`/app/offline-manifest.json` 总计 `29,111,016 B`（109 项），双源完整下载 APK 均核验为 `12,461,784 B`、SHA-256 `9bcf0a0936bb31c16c2c7b8c754f7cef95fc15c1518dfd468390c44a174a45fe`。APK 需更新到 0.5.0 才能获得 Android 原生 TTS 缺包秒回退、`24px` 边缘防误触与上述崩溃自救/纠错/未刷队列/考前易错手册的客户端完整更新；网页版打开即可使用。

### v0.4.0 正式发布（统一 FSRS 引擎 · 3D 闪卡 · 驾驶舱 · 4 频道公考电台 & Android 原生 TTS）

- **统一刷题心流与状态一统（Phase 1）**：`types.ts` 与 `storage.ts` 新增 `AuxiliaryStudyState` / `mergeAuxiliaryState` 并遵守 `resetAt` 水位，将 8 项孤立 `localStorage` 数据无损迁入 `SyncPayload` 与云同步；新建 `v100UnifiedEngine.ts` 与 `useUnifiedDrillFeedback.ts`，将 7 套刷题器及各科页内做题循环统一对齐反应时捕获、左滑排雷、秒杀连击胶囊与 FSRS-5 自动评级写回（`useAppStore.ts` 懒加载保持首屏轻量）。
- **视觉手感、OLED 纯黑与 3D 闪卡（Phase 2）**：扩展 `theme.css` 纯黑 `[data-theme='dark'][data-oled='1']` 与阅读排版密度 `[data-density]`、`QuickFlashcardStream.tsx` 3D 翻卡倾角滑动与 FSRS 写回，并在 `ProfilePage.tsx` 学习偏好开放配置。
- **知识联网、3 秒驾驶舱与省时账本（Phase 3）**：`CognitiveRadarPage.tsx` 顶部接入「通勤 3 分钟 / 午休 8 分钟 / 睡前磨耳朵」3 秒驾驶舱与清零徽章；`ReviewPage.tsx` 上线「考场提分 & 省时账本」与错题跨模块联动胶囊；`MarkLectureReader.tsx` 新增节末「3 题秒测本节」、`ShenlunPage.tsx` 规范词支持一键「收进闪卡本」、`App.tsx` 系统分享支持离线匹配词典自动结构化摘录。
- **4 频道离线电台 × Android 原生 TTS（Phase 4）**：`AudioStudyPlayer.tsx` 支持 4 频道动态切换、睡前定时停止（`10m/20m/30m`）、Web Audio 轻量白噪与 `mediaSession` 锁屏控制；`MainActivity.java` / `nativeBridge.ts` / `speechEngine.ts` 接入 Android SDK 原生 `TextToSpeech`。
- **考场高失分微专练 × 伪掌握诊断**：`v040ExamMicro.ts` 新增 4 类 138 题高失分微专练（翻译推理 3 秒换算 40 题、削弱加强力度 PK 36 题、资料不动笔 10 秒速判 32 题、申论材料提炼小标题 30 题），`v040MasteryDiagnostics.ts` 与 `MicroDrillRunner.tsx` 新增考场限时挑战（关 / 10s / 5s）、三色反应分布与「伪掌握」捕获、分屏草稿及高频错因闪卡本，离线搜索扩展至 **12,970 条**。
- **验收与发布回执**：`npm test` 326/326、`test:server:node22` 33/33、`build-verbal-corpus.mjs --check` 与 `e2e-headless.mjs` 16 路径（`390×844` / `1180×820` 零横向溢出）全部通过；GitHub Release [v0.4.0](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.4.0) 与生产均已正式上线（源码提交 `6d28765`），`/api/health` 返回 `apkReady=true`、`apkVersion="0.4.0"`、`releaseMismatch=false`、`strictMode=true`、`storageEngine="sqlite"`，`/api/release` 返回 `0.4.0 / 43`，`/app/sw.js` 为 `xiaoan-web-assets-v0.4.0-43`、`/app/offline-manifest.json` 总计 `29,712,532 B`（103 项），双源完整下载 APK 均核验为 `12,691,610 B`、SHA-256 `35a8371a06bb717f74e0daea936d37c6a0166af03856cbfcdf3a2e87d7ecc855`。本轮未连接物理真机或模拟器实测安装。APK 需更新到 0.4.0 才能获得 Android 原生中文 TTS、全站 FSRS 统一写回、3D 闪卡、4 频道离线公考电台、138 题高失分微专练与云同步数据大一统的客户端完整更新，网页版打开即可使用。

### v0.3.0 正式发布（碎片小题细耕 · 极速流与单手闪卡闭环）

- **视觉精修、首页多彩图标与内部蓝紫梯度**：`theme.css` 保持浅色清爽底 `#f6f7f9`、全站 `#ffffff` 纯白浮卡（去除左侧粗边框改用微晕细框）、默认苹果蓝 `#0070e0` 及蓝色底部导航栏；`PracticeHome.tsx` 及各科目 Hub 保留原先多彩图标方块，页面内部交互强调色（按钮/进度条/选中态）通过 `data-subject` 统一收拢到纯粹的「蓝 × 靛 × 紫」多阶梯度；`MicroDrillRunner.tsx` 配备 `450ms` 极速流、单题配速胶囊、`.opt-elim-btn` 排除划线、高亮图例、公共 `SettlementRing.tsx` 进度环与 3 格战报结算，`ShenlunFormatBugView.tsx` 配备公文红头双细线排版、已通关持久化与「只看未通关」筛选。
- **全主刷对齐 × 单手闪卡流 × 错题对症闭环**：新增 `QuickFlashcardStream.tsx`（点击翻面、`>= 56px` 左右手势滑动与只刷模糊卡）接入政治红蓝、常识卡片与申论规范词；`JudgmentPage.tsx`、`CommonSensePage.tsx`、`QuantTemplatesPage.tsx` 全员接入持久化 `极速流`、排除划线与错题即刻重刷；新增 `v030MicroHub.ts`（`buildFragmentMixBatch` / `recommendTargetedMicroDrill`），在 `CognitiveRadarPage.tsx` 接入「3 分钟碎片混刷」并在 `ReviewPage.tsx` 接入「对症补漏微专练」；`readingFragments.ts` 改为 `import type` 与 `data-verbal-shared` 独立分包消除循环依赖警告，搜索索引扩至 **12,832 条**。
- **言语 / 判断 / 数资 / 政治常识 / 申论细颗粒微专练**：新增 `v030VerbalJudgmentMicro.ts`（双词微差 40 题、主旨结构三色高亮 32 题、特征图 SVG 3 秒反应 24 题、类比二级辨析 36 题、定义成分四色拆解 24 题）与 `v030ScienceHumanitiesMicro.ts`（资料 5 秒微表找坑 30 题、宽/窄差截位分级生成器、数量题眼 5 法 30 题、政治/常识一字之差 48 题、申论 12 份交互式公文格式找茬 `ShenlunFormatBugView.tsx` 与规范词 5 秒快选），由独立懒分包 `data-v030-drills` 承载；`npm test` 317/317、`test:server:node22` 33/33、`e2e-headless.mjs`（含 `390×844` / `1180×820` 零横向溢出）全绿。
- **验收与发布回执**：GitHub Release [v0.3.0](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.3.0) 与生产均已正式上线（源码提交 `71f842a`），`/api/health` 返回 `apkReady=true`、`apkVersion="0.3.0"`、`releaseMismatch=false`、`strictMode=true`、`storageEngine="sqlite"`，`/api/release` 返回 `0.3.0 / 42`，`/app/sw.js` 为 `xiaoan-web-assets-v0.3.0-42`、`/app/offline-manifest.json` 总计 `29,437,234 B`（101 项），双源完整下载 APK 均核验为 `12,587,647 B`、SHA-256 `86cf2f42111a94c0ab77dac860956ee5c6846f24e233d820ce46d743a809f7cb`。本轮未连接物理真机或模拟器实测安装。APK 需更新到 0.3.0 才能获得上述新增能力与客户端完整更新，网页版打开即可使用。

### v0.2.0 Wave 1–8 全科深度升级、Android 原生快捷入口与质量收官

- **FSRS-5 Pro 与迁移引擎 v3（Wave 1–2）**：`fsrsPro.ts` 实现目标留存率（85% / 90% / 95%）幂律求解、7 类学习资产统一抢救、14 天遗忘负荷预测、错题四象限诊断聚类与 90s 冲刺；`spatialEngine.ts`（6 种六面体真 3D 折叠 + 三视图）、`logicProEngine.ts`（6 类逻辑推理）、24 条图推规律联动 `TransferEngine v3` 扩至 **209 个可迁移考点**。
- **理科 Pro 与申论深度（Wave 3–4）**：资料分析扩至 **36 组 180 题**并新增 4 策略 `estimationCoach.ts`，数量关系扩至 **24 大母题**（`quantV020Templates.ts`）并支持速算闪记；申论接入 `shenlunV020Coach.ts`（14 例 16 套真题病历、60 上位词概括、篇幅预算、20 项公文清单、`SHENLUN_WORKSHOP_ITEMS` 扩至 **50 题** 与 Pro 审校）。
- **文科与工作流 Pro（Wave 5–6）**：言语十年语料多维统计（`verbalAnalytics.ts`）、5 类阅读微技与 60 微练（`verbalReadingV020.ts`）、80 组政治红蓝易混辨析（`theoryV020Data.ts`）、常识 160 卡（`commonSenseV020Cards.ts`）、24 节点 32 边知识图谱、**12,556 条**全站拼音/历史索引与搜索 v2；`weeklyReport.ts` 支持 Markdown 周报与 UTF-8 BOM CSV 导出、多选批量管理、专注 25/5 番茄循环与双轨混音、`uncertain` FSRS `Hard` 动态挂载与离线缓存核验。
- **Android 原生与服务端同步 v2 扩展（Wave 7–8）**：`shortcuts.xml` + `AndroidManifest.xml` 注册 4 项桌面长按快捷入口，`FocusTimerService.java` 新增通知直达与停止按钮，`LearningStorageDbHelper.java` 与 `MainActivity.java` 接入 `onPause`/`onStop` WAL 被动 Checkpoint 与存储状态监控；`server/index.mjs` 幂等迁移 `sync_snapshots.note` 并新增 `/api/account/snapshots/note`、`/api/account/sync/stats` 与 `/api/admin/overview` `syncV2` KPI（含 SQLite/JSON 双引擎变异验证）。`v020-release-qa.test.mjs` 通过 **20,000 次生成器 Fuzz** 与 **10,000 条记录压测**，`e2e-headless.mjs` 扩展至 **12 条路径** 0 报错，Android 15 模拟器（非真机）通过 `v0.1.0 → v0.2.0` 不卸载覆盖安装及快捷入口/系统分享 Intent 实测。
- **验收与发布回执**：GitHub Release [v0.2.0](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.2.0) 与生产均已正式上线，`/api/health`、`apkReady=true`、`apkVersion="0.2.0"`、`releaseMismatch=false`、`strictMode=true`、`storageEngine="sqlite"`，`/api/release` 返回 `0.2.0 / 41`，`/app/sw.js` 为 `xiaoan-web-assets-v0.2.0-41`、`/app/offline-manifest.json` 总计 `28,987,290 B`（92 项），双源完整下载 APK 均核验为 `12,401,206 B`、SHA-256 `0aa38cf64eeaf2bd71c07ea078eeb70ff4dc21a4d7bed2fd278ac36a80d985f3`。APK 需更新到 0.2.0 才能获得上述原生快捷入口与新增特性，网页版打开即可使用。

### v0.1.0 Wave 5–6 Android 原生深耕、云同步 v2 与五里程碑正式收官

- **Android 原生静默专注计时与音频焦点（包 5.1）**：新增 `FocusTimerService.java` 静默前台服务，并在 `MainActivity.java`、`nativeBridge.ts` 与 `useFocusTimer.ts` 接入 `requestNativeAudioFocus` / `abandonNativeAudioFocus` 与专注倒计时通知联动。
- **双尺寸桌面小组件与系统分享导入（包 5.2）**：新增 `XiaoAnCompactWidgetProvider.java`（2×1 考期与今日计数）与 `XiaoAnRescueWidgetProvider.java`（4×2 考期 + Top 3 FSRS 抢救清单），由 `useAppStore.ts` 自动推送快照更新；`AndroidManifest.xml` 与 `MainActivity.java` 支持接收 `ACTION_SEND` `text/plain` 文本并在 `App.tsx` 一键导入自定义词条或申论工坊。
- **Android 原生 WAL 模式 SQLite 存档（包 5.3）**：新增 `LearningStorageDbHelper.java`（`xiaoan_learning_v1.db` + WAL 模式），`MainActivity.java` 优先读取 SQLite 并自动迁入旧 SharedPreferences、保留 ≤ 1.5 MB 镜像与双端空值墓碑；保持 `androidScheme: 'http'` 与原签名指纹。
- **云同步 v2 gzip 压缩与 5 份时光机快照（包 5.4）**：`server/index.mjs` 基于内置 `node:zlib` 接入 gzip 请求解压（上限 8 MB）与响应压缩，幂等建表 `sync_snapshots`（JSON 引擎同步持久化 `sync_snapshots.json`），提供 `POST /api/account/sync/v2`（9 分桶 SHA-256 增量）、`GET /api/account/snapshots` 与 `POST /api/account/snapshots/restore`（保留最近 5 份并在回滚前自动拍保护快照，兼容 v1 接口）；`BackupSection.tsx` 接入云端时光机操作面板。
- **平板双栏快捷键、全维度 QA 与覆盖安装验收（包 6.1–6.4）**：新增懒加载 `ShortcutHelpModal.tsx`（`?` / `Ctrl+K` / `Alt+1~5` / `Alt+S` / `Esc`）、`v010-release-qa.test.mjs`（10,000 次随机生成器 Fuzz + 5,000 错题压测）与零依赖 `scripts/e2e-headless.mjs`（CDP E2E 0 异常 0 报错）；`server.test.mjs` 补齐 `sqlite`/`json` 双引擎云同步 v2 测试并通过 `listSyncSnapshots` 真实文件变异验证（`5 -> 6` 双引擎判红并还原）。
- **验收与发布回执**：`npm test` 285/285、`npm run release:check`、`test:server:node22` 33/33、`e2e-headless.mjs`、`build-verbal-corpus.mjs --check` 与 `check-copy`（13/13）全部通过；Android 15 模拟器（未连接物理真机）完成 `v0.0.60 → v0.1.0` 不卸载覆盖升级与 `ACTION_SEND` 实测；GitHub Release [v0.1.0](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.1.0) 与生产均已上线，`/api/health`、`/api/release`、`/app/offline-manifest.json`（88 项 / `25.16 MB`）、`/app/sw.js`（`xiaoan-web-assets-v0.1.0-40`）及双源 APK 下载字节与 SHA-256 全部一致。APK 需更新到 0.1.0 才能获得 Android 原生 WAL SQLite 存档、前台专注计时通知、桌面 2×1/4×2 小组件、系统文本分享导入、云同步 v2 时光机快照与平板快捷键支持，网页版打开即可使用。

### v0.0.60 Wave 4 语料与文科深度扩容（词库 / X-Ray / 申论 / 讲义 / 常识）

- **CSLD 词库扩容与言语 X-Ray（包 4.1）**：在 `v060VocabularyData.ts` 核验编入 370 条 CSLD 词典实证词条，使 `IDIOM_LIBRARY` 增至 **4,410 词 / 221 组**（未核准 31 词严守不编造红线留空）；新增 `verbalXray.ts` 实现十年高频共现词图谱与逻辑信号词透视，并接入 `IdiomContextRunner.tsx`。
- **待核题池透明隔离台账（包 4.2）**：在 `contentReview.ts` 与 `ContentAuditPage.tsx` 公开展示 2025/2026 安徽省考 20 道逻辑填空（`ah25_46..55` / `ah26_46..55`）与 18 道类比待核池隔离依据，与正式练习严格隔离。
- **申论 200 规范词 · 50 错因 · 20 划点 · 35 工坊题 + A4 打印（包 4.3）**：新增 `shenlunV060Data.ts`，扩充 `FORMAL_TERM_PAIRS` 至 200 组并分页、新增 50 例五大错因对照诊断与 20 题交互式材料划点、`SHENLUN_WORKSHOP_ITEMS` 扩至 35 题（5 类各 7 题）并在 `ShenlunGridWorkshop.tsx` 支持 `打印 A4 格子纸`。
- **马克讲义检索书签与常识 108 张卡（包 4.4）**：`MarkLectureReader.tsx` 新增正文段落全文检索、永久书签（`xiaoan_lecture_bookmarks_v1`）与薄弱待复背联动（`xiaoan_lecture_weak_v1`）；新增 `commonSenseCards.ts`（60 张历史时间轴卡 + 48 张高频对比卡）并接入 `CommonSensePage.tsx`（保持主页白卡布局）。
- **验收与发布回执**：`npm test` 280/280（含 `v060-humanities-corpus.test.mjs` 与 `commonSenseCards.ts` 真实文件变异验证）、`npm run release:check`、`test:server:node22` 31/31 与 `build-verbal-corpus.mjs --check` 全部通过；GitHub Release [v0.0.60](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.60) 与生产均已上线，`/api/health`、`/api/release`、`/app/offline-manifest.json`（88 项 / 25.15 MB）及双端 APK 下载字节与 SHA-256 全部一致。APK 需更新到 0.0.60 才能获得本轮语料与文科扩容能力，网页版打开即可使用；本次未连接物理真机或模拟器实测升级。

### v0.0.50 Wave 3 理科极速提分引擎（速算 / 资料 / 数量 / 图推）

- **速算三维诊断与自适应配速（包 3.1）**：在 `packages/core/src/speedDiagnosis.ts` 实现 `diagnoseSpeedCalc` 与 `buildAdaptiveSpeedBatch`，在 `BasicCalcPage.tsx` 接入准确率 / 单题均速 / 误差容限三维诊断与一键「自适应配速练 (10题)」。
- **资料分析 20 组固定材料与陷阱特训（包 3.2）**：`dataAnalysisSets.ts` 扩充 `FIXED_DATA_ANALYSIS_MATERIALS` 至 **20 组（100 题）**、8 大套组主题并附加 `chartBars` 分项对比柱状图；新增 `dataAnalysisTraps.ts`（`generateDataTrapBatch`）覆盖 10 秒找数与时间/单位/范围/概念陷阱；`DataAnalysisPage.tsx` 接入固定材料分页与陷阱特训入口。
- **数量关系 16 大母题与三步脚手架（包 3.3）**：`quantTemplates.ts` 扩至 **16 大母题**，全部提供 3 步递进引导 `hints`（无选项字母泄露）并在 `QuantTemplatesPage.tsx` 逐题按步展开。
- **图形推理 16 条 SVG 规律（包 3.4）**：`judgment.ts` 与 `GraphicReasoningSvg.tsx` 扩至 **16 条考场规律**，全科迁移引擎自动同步覆盖至 **148 个精细考点**。
- **验收与发布回执**：`npm test` 275/275（含 `v050-science-engine.test.mjs` 与 `hints.slice(0, 2)` 真实文件变异验证）、`npm run release:check`、`test:server:node22` 31/31 与 `build-verbal-corpus.mjs --check` 全部通过；GitHub Release [v0.0.50](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.50) 与生产均已上线，`/api/health`、`/api/release`、`/app/offline-manifest.json`（88 项 / 24.65 MB）及双端 APK 下载字节与 SHA-256 全部一致。APK 需更新到 0.0.50 才能获得理科极速提分引擎，网页版打开即可使用；本次未连接物理真机或模拟器实测升级。

### v0.0.40 Wave 2 全科「反背答案」隔天迁移复测引擎 `TransferEngine v2`

- **全科统一迁移引擎（包 2.1）**：在 `packages/core/src/transferEngine.ts` 实现 `buildUniversalTransferPlan`、`resolveMistakeTransferSkill` 与 `generateProceduralTransferQuestion`，以 24 小时冷却窗口（`TRANSFER_DELAY_MS = 86_400_000`）覆盖 **130 个精细考点**（言语 60 + 判断推理 40 + 程序化 30）。
- **言语与判断双变式扩容（包 2.2 / 2.3）**：`v040VerbalTransferData.ts` 新增 40 组共 120 道原创逻辑填空与变式，正式逻辑填空增至 **1,877 道**、全站离线搜索索引扩展至 **9,808 条**；`v040JudgmentTransferData.ts` 建立类比 16 / 定义 12 / 论证 12 共 40 考点 80 道独立变式题，要求同一考点两道变式正解互异且禁止选项字母泄露。
- **30 类程序化换数与图推 SVG 复测（包 2.4）**：覆盖 13 类资料分析公式、8 类数量关系母题、6 类图形推理 SVG 规律及 3 类数推/逻辑翻译，采取波次槽位（`proc:<skillId>:w<wave>:v1/v2`）防止同轮背答案并支持后续波次持续换参重测；`PracticeQuestion.graphicReasoning` 接入 `PracticeRunner.tsx` 原生渲染 SVG 面板与 A–D 矢量选项，`ReviewPage.tsx` 新增全科过滤标签。
- **验收与发布回执**：`npm test` 271/271（含 `v040-transfer-engine.test.mjs` 与 `TRANSFER_DELAY_MS` 真实文件变异验证）、`npm run release:check`、`test:server:node22` 31/31 与 `build-verbal-corpus.mjs --check` 全部通过；GitHub Release [v0.0.40](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.40) 与生产均已上线，`/api/health`、`/api/release`、`/app/offline-manifest.json`（87 项 / 24.61 MB）及双端 APK 下载字节与 SHA-256 全部一致。APK 需更新到 0.0.40 才能获得全科 130 考点反背答案隔天复测引擎与新增 120 道言语考点精练题，网页版打开即可使用；本次未连接物理真机或模拟器实测升级。

### v0.0.30 Wave 1 架构基建、离线搜索索引、页面模块化与 PWA 离线缓存

- **五里程碑演进路线**：详见 [`ROADMAP-V0.1.0.md`](./ROADMAP-V0.1.0.md)，v0.0.30 为第一波里程碑。
- **离线预编译搜索索引（包 1.1）**：新增 `scripts/build-search-index.mjs`（可通过 `npm run build:search-index` 重建，`npm run check:search-index` 在 `build:web` 中自动校验），生成 `apps/web/src/data/searchIndex.generated.json`（9,768 条，含 55 个马克讲义专题与 15 题申论工坊）与 `verbalLinkIndex.generated.json`；`GlobalSearchModal.tsx` 彻底脱离 `@xingce/core` 运行时大题库数组静态 import，改为按需懒加载索引，同时打通 `initialLectureTopicId` 与 `initialWorkshopId` 跨科深链。
- **巨型页面模块化与 CSS 拆分（包 1.2 / 1.3）**：新增 `apps/web/src/components/ui/`（`SubpageNav` / `PaginationBar` / `EmptyStateCard`）；拆出 `apps/web/src/pages/verbal/`、`profile/`、`review/` 子模块，使 `IdiomStudyPage` 主入口改读 `CONTENT_STATS` 与轻量关联词索引并懒加载练习器；将 `shenlun-grid.css`、`launch-screen.css`、`cognitive-fx.css`、`mascot-fx.css` 从 `theme.css` 抽离，由对应组件按需导入。
- **Web / iPad PWA 全量离线缓存（包 1.4）**：`scripts/gen-version.mjs` 导出 `SW_CACHE_NAME` 与 `sw.js` `CACHE_NAME` 单源同步；`scripts/gen-offline-manifest.mjs` 在 `build:web` 中扫描产物生成 `dist/offline-manifest.json`（85 项 / 24.42 MB）；个人中心新增「离线题库缓存」子页支持按模块与全量离线预缓存。
- **验收与发布回执**：`npm test` 267/267（含 `v030-architecture.test.mjs` 与真实文件变异验证）、`npm run release:check`、`test:server:node22` 31/31 与 `build-verbal-corpus.mjs --check` 全绿；GitHub Release [v0.0.30](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.30) 与生产均已上线，`/api/health`、`/api/release`、`/app/offline-manifest.json` 与双端 APK 下载字节及 SHA-256 全部一致。APK 需更新到 0.0.30 才能获得本版架构优化与离线索引升级，网页版打开即可使用；本次未连接物理真机或模拟器实测升级。

### v0.0.25 体验闭环、跨科直达与快照瘦身

- 递增版本至 `v0.0.25` / `versionCode 35`，同步更新 `releases/release-notes-v0.0.25.md`、`server/releases.json`、`server/portal/` 与 `README.md`。
- 修复全局 `.chip--active` 样式缺失、320px 首页眉行拥挤、雷达图边缘文字裁切与 FSRS 空队列占位，并将 `FirstAidModal` 接回速查弹窗、雷达页及全局搜索。
- 全局搜索补齐逻辑填空与片段阅读索引、键盘上下键/回车选搜，以及成语、易混词、常识卡片和错题的直达定位；同时为逻辑填空、片段阅读与政治组合判断练习器补齐 `1–4` / `A–D` / `Enter` / `Space` 快捷键（避让输入框与弹窗）。
- `MistakeItem` 新增 `snapshotCompacted` 标记与 `compactMasteredMistakes`，支持一键精简已掌握错题的重型题目快照，并在 `mergeMistakes` 保留防重与复测统计同时兼容旧客户端。
- `scripts/gen-version.mjs` 同步生成并校验 `apps/web/public/sw.js` 的 `CACHE_NAME`（`xiaoan-web-assets-v0.0.25-35`），`LaunchScreen` 改为同会话去重并缩短过渡等待。
- GitHub Release [v0.0.25](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.25) 与生产环境已同步部署，生产 `/api/health` 与 `/api/release` 确认 `version="0.0.25"`、`versionCode=35`、`apkReady=true`、`releaseMismatch=false`、`strictMode=true`、`storageEngine="sqlite"`。官网与 GitHub APK 完整下载均为 `9,927,875 B`，SHA-256 为 `0d822cea1abeb22b4a7db90088be7e31757c803d22d181b3d770947c4b2155b2`；`npm test` 263/263、Node 22 服务端 31/31 与 Web 构建（首屏 gzip `153,704 B`）全部通过。APK 需更新到 0.0.25 才能获得本版体验优化与快照精简功能，网页版打开即可使用；本次未连接物理真机或模拟器实测升级。

### 2026-12-10 开发资料整理

下载说明已同步到 v0.0.24。`packages/core/data/v024-word-source-inventory.json` 保存扩词前以 4,000 个学习词为基线的来源盘点，包含 441 个候选词形。它记录当时的可核来源容量，当前正式学习词库为 4,040 词。仓库根级 `tmp/` 用于本地来源镜像、研究基点与验收资料，已加入 Git 忽略规则。旧发布日志和重复副本的迁移记录保存在工作区历史归档内。

### v0.0.24 发布验收

v0.0.24 / versionCode 34 已同步 GitHub 与生产。随包包含 4,040 个学习词条、1,837 道正式逻辑填空、633 组辨析和 20 个可复测考点。同一考点的重复错题共享到期时间与最新复测结果。进入「言语理解与表达 → 逻辑填空 → 考点精练」开练，从「复盘 → 错题本」查看到期状态。[GitHub Release](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.24) · [迭代与验收记录](MAJOR-UPGRADE-20261210-V0.0.24.md)

发布门禁为 `npm test` 262/262、Node v22.23.3 服务端 31/31、十年语料检查与 Web 构建通过。首屏 gzip 为 `153,118 B`。官网与 GitHub APK 均为 `9,924,200 B`，SHA-256 均为 `c5054787a61937e6eebd43ee634d2d3616e0e09d690efbe8706665d6f3843fa4`。线上健康接口确认 `apkReady=true`、`releaseMismatch=false`、`strictMode=true`、`storageEngine=sqlite`。

Android 15 模拟器从 v0.0.23 经官网更新检测、应用内下载和系统安装器升级到 v0.0.24。离线时个人词条、成绩、错题快照和未完成练习题序均保留。强制结束应用后可继续作答，结算只写入一条 3/5 成绩。此次没有连接物理真机。

### v0.0.23 发布与线上验收

开发分支为 `work/v0.0.23-mature`，已快进合入 `main`。正式词库为 4,000 词、204 组，正式逻辑填空为 1,817 道，辨析为 633 组。新增题按来源题卷、原创和讲义核对记录在各批数据中。真题频次统计保存来源级参考答案，国考视图先选卷再去重。核对流程和数量见 [执行记录](MAJOR-UPGRADE-20261210-V0.0.23.md)。

本地错题写入保留完整列表。云同步发起前检查 2,500 条和 4 MiB 请求体边界，超出时显示本地备份入口提示。重练草稿在账号与清空水位范围内保存，按原错题 ID 和轮次 ID 回写，合并时优先保留更新的复习状态。

发布门禁为全量 258/258、Node v22.23.3 服务端 31/31、十年语料与 Web 构建通过。官网首页、下载页、网页版及健康和更新 API 均返回 200。线上 Web 完成 34 项布局检查与错题补练、续做回归，运行时异常为 0。官网与 GitHub 的 APK 均完整下载校验，APK 内 70 个 Web 文件与发布构建一致。 [GitHub Release](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.23)

Android 15 模拟器从 0.0.22 自动发现 0.0.23，完成应用内下载、SHA-256 核对和系统安装器覆盖升级。断网后旧词条、错题、成绩及未完成练习仍可读，强停重启后可续做，最终只保存一条成绩。

发版回执阶段从 Windows 检出源码时，语料账本的 CRLF 换行造成摘要误报。汇总器按 Git 的 LF 表示计算摘要，题卷原始 Git blob 校验仍使用原始字节。实测 LF 与 CRLF 给出同一发布摘要，修改真实账本内容会触发门禁。

部署前 SQLite 快照通过 `integrity_check=ok`，生产切换前后活动库的 inode 一致。隔离解包恢复的 v0.0.22 APK 和旧 Web、core 产物均完成校验。APK 需更新到 0.0.23 才能看到随包新题，网页版打开即可使用。

### v0.0.22 发布与线上验收

本轮计划与审核边界见 [v0.0.22 升级计划](MAJOR-UPGRADE-20261209-V0.0.22.md)。本地候选增加 24 道带语境判据的逻辑填空、12 组辨析阅读、8 道法律专项、4 道政治组合和用户题本去重后的 62 道类比，其中 44 道完成本批逐题复核，18 道待核类比与 20 道待核逻辑填空不进入常规组卷。词库原始义项、语境线索、选项判据、题目快照和来源定位分别保存，避免把孤立释义写成排除解析。

内容核验页固定分页为每页 8 条，窄屏题干折叠最多三行，解析与来源进入条目后按需展开。语境精练实际显示 24 道，320px 定向启动 20 题时全部来自新增语境题。FSRS 抢救与雷达保留，首页不重新加入顶部任务卡或高频直达卡。

发布门禁为 `npm test` 251/251、Node v22.23.3 服务端 31/31、`node scripts/build-verbal-corpus.mjs --check` 通过，Web 首屏 gzip 152,510 B。线上浏览器通过常识、类比、定义、阅读、政治和逻辑填空练习，验证了即时保存、续做、原题与选项顺序、成绩防重和按需解析。320、390、1080px 浅深色专项入口共 18 组检查，连同 5 个展开解析页面共 23 组布局均通过，运行时异常为 0。

官网首页、`/download`、`/app/`、`/api/health` 与 `/api/release` 均返回 HTTP 200。健康接口返回 `apkReady=true`、`releaseMismatch=false`、`strictMode=true`、`storageEngine=sqlite`。官网直链与 GitHub 直链均完整下载并复算了 APK 摘要。APK 内 69 个 Web 文件与发布构建逐项一致，`androidScheme` 为 `http`。[GitHub Release v0.0.22](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.22)

Android 15 模拟器以官网 APK 从 v0.0.21 覆盖升级至 v0.0.22，保留了个人词条、成绩、错题和未完成练习的题目与选项顺序。新版答错后强制结束应用，重启可从已答 2/5 续做，结算保留一条 3/5 成绩。

生产回退包位于 `/opt/xiaoan/.release-backups/v0.0.21-pre-20261210-v0.0.22/pre-release.tar.gz`，目录清单确认已排除 `server/data`。在隔离目录使用 `--strip-components=1` 解包，恢复的 v0.0.21 APK 摘要通过，Web 与 core 文件和线上保留的旧产物逐项相同。独立 SQLite 快照 `/opt/xiaoan-backups/xingce-pre-v022-20261210-082730.sqlite` 通过 `integrity_check`，部署前后主库文件 inode 一致。

首次生产载荷缺少验收脚本，部署在切换前退出。补入脚本并校对归档文件列表后完成部署。发布回执阶段发现 Windows Git 的 CRLF 工作树会触发版本校验误报，`gen-version.mjs --check` 统一换行后再比较，已实测错误的版本代码与缺失生成文件仍然报错。

APK 需更新到 0.0.22 才能看到随包新题，网页版打开即可使用。

### v0.0.21 发布验收

v0.0.21 已发布到 GitHub 与生产环境。新增 13 道片段阅读、200 道定义、75 道常识和 123 组易混词。来源台账新增记录带 `reviewStatus: source-checked` 和复核日期，生成器基于 v0.0.20 实际数组做幂等合并，重复执行不会覆盖旧题。

当前公开题源经过标准化去重后没有新的逻辑填空和类比候选可安全入库，因此保留 1593 道逻辑填空和 526 道类比。候选说明明确记录了这个来源边界，后续需要新的逐题题本或可核资料再扩充。

练习存档补充 `visibilitychange` 与 `pagehide` 直写路径。手机切后台、锁屏或 WebView 关闭前会把最新 payload 和逻辑填空轮次再写入学习存档，答错即时快照和中途成绩机制继续保持。当前 `npm test` 为 248/248，Node 22 服务端测试为 31/31，Web 首屏 gzip 为 `152,498 B`，APK 已通过 versionCode 31 与历史签名核验。

GitHub Release [v0.0.21](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.21) 已发布，Tag 固定在发布源码提交 `56f85ff`，`main` 后续追加发布回执。生产 `/api/health` 与 `/api/release` 已确认 v0.0.21 / versionCode 31、`apkReady=true`、`releaseMismatch=false`、`strictMode=true`、`storageEngine=sqlite`。官网首页、下载页与 `/app/` 返回 HTTP 200，官网 APK 下载和 GitHub APK 下载均为 `9,352,954 B`，SHA-256 为 `f32d91677ac0a043a003663c4eabebb1e89af39192451a82cd1588f2a633a69c`。

生产数据库快照为 `/opt/xiaoan-backups/xingce-pre-v021-20261209-091215.sqlite`，整站回退包为 `/opt/xiaoan/.release-backups/v0.0.20-pre-20261209-v0.0.21/pre-release.tar.gz`，回退包明确不含 `server/data`。本轮没有连接物理 Android 真机，APK 仍需更新到 0.0.21 才能获得随包新题和移动存档补写，网页版随生产部署更新。

### v0.0.20 当前验收

内容、Web 构建、Node v22.23.3 服务端、APK versionCode 30、签名、随包资源和线上健康接口均已按 [v0.0.20 升级计划](MAJOR-UPGRADE-20261209-V0.0.20.md)完成并验收。生产接口返回 `releaseMismatch=false`、`strictMode=true`、`storageEngine=sqlite`，官网与 GitHub APK 下载摘要一致。

Android 15 模拟器安装 v0.0.18，写入旧成绩、错题与个人词条后覆盖安装新包，原有数据保留。逻辑填空答错后强制结束应用，重开可恢复原题、选项顺序、错题及部分成绩。完成后再强制结束，存档保持清除且只保留一条 9/10 成绩。此次没有连接物理真机，模拟器记录随发布归档保存。

### v0.0.20 发布回执

GitHub Release [v0.0.20](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.20) 已发布，Tag 与 `main` 指向源码提交 `b1ed1428a0d9d92de65c03e47806df33a9a8ef27`。生产已完成原子部署，回退包位于 `/opt/xiaoan/.release-backups/v0.0.20-pre-20261209-b1ed142/pre-release.tar.gz`，不含 `server/data`。

APK 为 `9,057,875 B`，SHA-256 为 `c06574521f86157620d854c31f03ac57e5a3c3c2ac4ba81a3d730fc34f1bd0b2`，签名沿用历史证书。线上 `/api/health` 与 `/api/release` 返回 v0.0.20 / versionCode 30、`apkReady=true`、`releaseMismatch=false`、`strictMode=true`、`storageEngine=sqlite`。官网与 GitHub APK 下载文件摘要一致，`/`、`/download`、`/app/` 均返回 HTTP 200。

本轮 `npm test` 为 247/247，Node 22.23.3 服务端为 31/31，Web 首屏 gzip 为 `152,442 B`。APK 需更新到 0.0.20 才能看到随包新题，网页版随生产部署更新。此次没有连接物理真机，Android 覆盖升级和强制结束续做场景在 Android 15 模拟器完成。

上述验证发现 WebView 的 `localStorage` 写入完成仍可能尚未落盘。`learningStorage.ts` 统一学习数据和练习存档，Android 通过白名单原生接口同步写入 `SharedPreferences.commit()`，保留 WebView 镜像以兼容既有数据。首次读取没有原生值时沿用旧数据，清除使用空值墓碑，防止进程重启后旧镜像复活。原生写入失败继续提示保存异常，网页和旧原生接口沿用现有本地存储。测试执行真实 TypeScript 实现，覆盖镜像失败、原生失败、墓碑及旧接口回落。

### v0.0.19 发布回执（历史）

GitHub Release [v0.0.19](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.19) 已发布，Tag 指向源码提交 `d761c18549c4cdd21dde5079f5a8892ee4b357b3`。生产部署已完成，`https://kaogong.art/api/health` 返回 v0.0.19、`apkReady=true`、`releaseMismatch=false`、`strictMode=true`、`storageEngine=sqlite`。`/api/release` 为 versionCode 29，与本地 APK 清单一致，`/`、`/download`、`/app/` 均返回 HTTP 200。

生产 APK 为 7,237,731 B，SHA-256 为 `874f8e2c0ddd09afd57cae85000b20d23777f94ddf36f0aba055d17fb438fb83`。官网 `/download/apk` 与 GitHub 附件均完整下载并复算同一摘要。生产发布前回退包位于 `.release-backups/v0.0.19-pre-20261208-c72713e`，不含生产数据库。工作区发布证据与独立恢复存档位于 `历史归档/本地回退存档/20261208-v0.0.19-release/`。

线上浏览器通过 8 类练习、18 组入口布局、6 组展开来源布局与 12 类边界检查，运行时异常为 0。APK 需更新到 0.0.19 才能看到新题和原生存档修复，网页版随生产部署更新。此次没有连接物理真机，Android 覆盖升级和强制结束续做场景在 Android 15 模拟器完成。

### 2026-12-08 大版本本地验收

本地分支完成扩库、旧题判据补充、按科目错因、答对但不确定、逐题持久化续做和词频来源拆分。规模、来源身份、生成步骤与已知限制统一记录在 [本地验收说明](MAJOR-UPGRADE-20261208.md)。首页数量由 `CONTENT_STATS` 驱动，当前为 800 题与 2500 个学习词条。

新增 1513 条题目及辨析来源记录保留原题和指纹。1300 个词典扩展保留全部原始义项，其中 250 个补充常用义说明。公开回忆资料与组合改编按来源如实标注，独立精编样板与未附独立复核记录的内容分别统计。核验页继续隔离 20 道待核答案。对照此范围解释质量，避免把词目匹配或答案转录写成完成全库独立解题复核。

`npm test` 为 245/245 通过，Web 构建及词频生成核验通过，首屏 gzip 为 152,301 B。10 项真实文件变异均被真实守卫拦截并按字节还原。浏览器正常入口覆盖 8 类练习，另检查 18 组入口布局、6 组展开来源布局和损坏、跨账户、清空、配额异常。验收及回退证据随本地归档保存。

练习存档按账户与 `resetAt` 隔离，保存实际快照及题序、选项顺序。错题即时写入，成绩逐题使用稳定轮次 ID 更新，同步优先保留已答更多的进度。恢复时扣除离开页面的时间。旧阅读和政治题快照使用选项原文作为答案，`gradeAnswer` 同时兼容原文与选项 ID。各科原因和待巩固筛选保留到旧错题集合。

政治组合的逐条依据只在总解析未包含时追加。改编题的选项原文引用与数字编号引用先统一再比较，全部 101 道组合改编均有防重复回归。core 编译目标为 ES2020，字符串替换需使用兼容该目标的 API。

词频索引通过轻量汇总加载，来源详情按 8 份动态加载。生成原始词形与证据放在 JSON，TS 包装只保留类型与模块接口。原语料中的有效词形不得为了 UI 命名守卫而篡改。部分科目延后加载资源仍有 Vite 体积提示，首屏预算通过。Android 构建与模拟器覆盖升级已补充到 v0.0.19 发版验证，物理真机尚未连接。

### v0.0.18 发布回执

- GitHub Release `v0.0.18` 已发布，源码 Tag 指向 `5e84806`，附件 `xiaoan-v0.0.18.apk` 的大小和 SHA-256 与本地构建一致。[GitHub Release](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.18)
- `npm run release:check` 通过，237 项测试全部通过；`npm run test:server:node22` 在 Node v22.23.3 下 31 项全部通过。Web 构建通过，首屏 gzip 151,232 B，低于 252,036 B 上限。
- APK 版本为 0.0.18 / versionCode 28，签名摘要沿用历史版本。生产健康接口返回 `apkReady=true`、`releaseMismatch=false`、`strictMode=true`、`storageEngine=sqlite`。更新接口版本、大小和 SHA-256 与本地构建一致，完整下载 APK 后复算摘要相同。
- 官网首页、下载页与 `/app/` 均返回 HTTP 200。服务器发布前回退包保存在 `.release-backups/v0.0.18-pre-20261208-5e84806`，旧版 core 与 Web dist 目录也保留在原部署目录旁。
- 本次未连接 Android 真机，覆盖安装没有实机验证。约 1.48 MB 的懒加载词频块仍有既有 Vite 大小提示，首屏体积守卫通过。

### 2026-12-08 本地内容样板

本批落实 200 个新词、100 道逻辑填空、20 组辨析和 22 道各科样板。词义逐词对照来源，题目逐项独立复核，存量修订优先处理答案竞争与解析越过题干条件的问题。数量、来源、复核范围、已知限制与验收入口见 [本批审核记录](CONTENT-REVIEW-20261208.md)。

言语右上角核验提供每页 8 条的新词、精编题和待核资料。正常逻辑填空中可选首批精编。`comparisonMode: 'curated'` 使用本题已复核的比较项，自动词典补充沿用其他题的原有路径。单词详情提供来源与复核，首页数量由 `CONTENT_STATS` 驱动。

20 道参考答案待核资料从所有正常组卷中隔离。审核元数据缺失的存量按尚未附本轮复核记录统计，后续按批补审。词典原始文本及指纹保存于 `packages/core/data/sample-word-sources.json`，该开发证据文件通过测试读取，学习端使用独立编写的说明。

本批内容与练习交互已随 v0.0.18 发布。APK 需更新到 0.0.18 才能获得本版新题与复盘体验，网页版随生产部署更新。

本批验收为 237/237 测试通过、Web 构建通过，首屏 gzip 为 150,714 B。六项真实文件变异均被拦截。浏览器完成 18 组科目入口布局、6 组核验页布局、首批 10 题练习、11 道新旧错题重练及 22 道跨科样板作答，进度与成绩保存通过。完整记录见本批审核文档。

### 逻辑填空练习交互

练习入口先显示范围与题量。答错时立即写入带原题、答案、解析和题目快照的错题记录；退出当前练习轮次时，以已答题数和正确数保存部分成绩。最后一题完成时即刻保存成绩，并让结算、返回共用防重状态。错题重练保留题目集合并重新打乱选项。

答后只显示判分、关键考点和所选错误项判据。完整语境线索、各选项判据、词义与搭配、易混词辨析及来源复核按需展开。旧题没有结构化逐项判据时，展开区显示已有完整解析，并使用相应的“题目解析”提示。练习结果默认列错题，每页 5 条，全部答对时展示全题复盘。

原生返回由练习器处理逻辑填空内部的“练习 → 选题 → 言语入口”层级；页面父级遇到逻辑填空时让出返回事件，避免存储更新后父级处理器重注册并抢先卸载子页面。片段阅读继续使用自身既有返回流程。

### v0.0.17 发布回执

- 发布源码为 `03c8bf4`，GitHub Release `v0.0.17` 指向该提交，附件为 `xiaoan-v0.0.17.apk`，GitHub 返回的文件大小与摘要均与本地构建一致。[GitHub Release](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.17)
- 统一发布检查通过，233 项测试全部通过，Node v22.23.3 服务端 31 项全部通过。APK 内嵌的 58 个 Web 文件逐一比对当前 dist，内容一致。aapt2 实测 versionCode 27，apksigner 验证通过且新旧包证书摘要相同，随包 androidScheme 为 http。
- 官网与 Web 已原子部署，保留上版回退副本。外部请求核验健康接口与更新清单，`version=0.0.17`、`apkReady=true`、`releaseMismatch=false`、`strictMode=true`、`storageEngine=sqlite`。下载完整 APK 后重算 SHA-256，与本地和 GitHub 一致。
- 线上浏览器完成 320、390、1080px 深浅色速算布局检查及 18 组科目入口布局检查，三科九条主要使用路径通过，包含 74 组词库、80 条常识考点分页，以及常识 10 题和判断四类各 5 题的结算。页面没有运行时异常。
- 当前没有连接 Android 真机，覆盖安装仍待实机回执。词频数据通过懒加载进入，约 1.48 MB 的数据块继续产生 Vite 大小提示，首屏体积守卫通过。

---

## 2. Monorepo 架构导航

```text
行测小助手/
├── version.json                  # 唯一版本号权威源（version + versionCode，Gradle 与前端派生文件均读取它）
├── README.md                     # 项目总览与快速启动
├── docs/DEVELOPMENT.md           # 【本文件】多 Agent 协作、开发约束、门禁与发版全规范
├── packages/core/                # 纯逻辑题库、算法（FSRS-5 / 资料评分 / 成语 SRS / 申论）与增量同步合并
│   ├── src/
│   │   ├── contentStats.ts       # 对外展示数字单一事实源（必须与数组实际长度一致）
│   │   ├── idiomEnrichment.ts    # 通俗释义重写及双字实词速查，汇入 verbalVocabulary 扩充
│   │   ├── verbalVocabulary.ts  # 第 74 组成语、双字实词及新增易混卡
│   │   ├── verbalCorpus.ts      # 十年词频查询，依赖自动生成的 verbalCorpusData.ts
│   │   ├── verbalPracticeExpansion.ts # 40 道语料选词原创专项
│   │   ├── storage.ts            # SyncPayload 迁移与双端合并逻辑（严禁 import markLecture.js）
│   │   └── ...
│   ├── data/verbal-corpus.json   # 题目哈希、无序词形、参考答案词形及卷面来源证据
│   ├── data/v024-word-source-inventory.json # v0.0.24 词条扩充候选盘点，记录当前来源容量边界
│   └── tests/                    # 单元、内容断言、排版棘轮、对比度、导出守卫测试集
├── apps/web/                     # React 19 + Vite + Capacitor 7（Mobile + Tablet 双端 + Android 工程）
│   ├── src/pages/                # 按需 React.lazy 懒加载页面（PracticeHome / PlanPage / IdiomStudyPage 等）
│   ├── src/styles/theme.css      # Apple 纯白 #FFFFFF / OLED 纯黑 #000000 主题与悬浮质感组件样式
│   └── scripts/                  # check-copy.mjs（官网文案口径） / check-section-names.mjs（命名守卫）
├── apps/mp-weixin/               # 微信小程序同步核心（由 build:core 自动同步）
├── server/                       # 零第三方依赖 Node.js 服务端（SQLite/JSON 双引擎 + portal 官网 + admin 后台 + OTA）
│   ├── releases.json             # /api/release 版本清单与更新日志
│   └── portal/                   # 官网静态页（数字修改需先同步 copy-claims.json）
├── deploy/                       # systemd 单元、Nginx 反代配置与原子发布脚本
└── scripts/                      # gen-version / check-bundle-size / release-xiaoan / make-release-manifest
```

---

## 3. 产品定位与 UI 延续约束（已拍板，严禁回退）

后续任何 Agent 接手迭代时，**必须遵守以下已确立的产品与视觉决策**，不得未经用户授权擅自改回旧形态：

1. **产品定位 = 便携式记忆 + 碎片小题专项**
   - 用户大卷训练已在专业刷题应用完成；小岸专注于碎片时间记词、常识速刷、蓝字讲义、考前速算与 FSRS 记忆曲线。
   - **不再引入**「智脑 AI 对话页」或「130 题全真大卷模考中心」。
   - 首页拓展工具仅保留 **「硬核小题实验室」** 与 **「FSRS 抢救 & 雷达」**。
2. **首页（「学习」页）设计规范**
   - 保持 **8 个纯白 `#ffffff` 悬浮卡片**（深色模式 `#161618`），搭配与「我的」设置页一致的 **`30×30px` 圆角彩色小方框 + `16×16` 纯白线性图标**。
   - 卡片只展示「图标 + 标题 + 右侧轻量数字/标签 + 箭头」，**不加灰色卡片底色、不堆文字介绍副文、不加额外分组小标题**。
3. **「计划」页设计规范**
   - 保持纯白悬浮卡片排版，移除旧版吉祥物空状态条。
   - **无固定科目标签**：使用可选 `customTag` 自定义标签（不填即干净无标签；填过自动记住供一键复用）。
   - **双模式时间安排**：仅提供「不限时间段（默认不限时，`mins: 0`）」与「计划时间段（起止时刻自动算总分钟数 + 快捷时段）」切换；**不再引入**「一键按考期逆推生成 7 天智能排课」。
4. **深浅色外观**：默认 `system`（跟随系统），在「我的 → 学习偏好」支持 `跟随系统 / 浅色 / 深色` 三档切换。
5. **科目内部层级**：言语理解与表达、常识判断、判断推理入口页复用首页的白色卡片行，展示专项名称、数量和箭头。选中专项后再展示其题量与筛选设置。词库和考点目录使用分页，单条解析在进入练习或打开考点时展示。
6. **行测速算工作台**：移除“高频专项直达（一键 10 题）”卡片，百化分速查紧接基础计算与数字推理入口，减少手机页面占用。专项通过基础计算和资料分析原入口进入。

---

### v0.0.17 内容与交互约定

学习页保持 8 个核心入口优先的紧凑结构。此前试做的顶部“今天学什么”任务卡在本地查看后被移除，因为它占用了过多首屏高度。Core 中的 `dailyTask.ts` 与 `buildDailyTaskPlan` 保留，后续可以在复盘或专项内部复用，暂不放在学习页顶部。

科目内部采用面向手机的分层结构。言语首页展示 7 个专项入口，词语记忆设置、词库、词频与辨析分别进入。常识首页展示综合练习、四个专题与考点速查，速查通过目录进入单条详解。判断首页展示四类专项，各自进入筛选与题量设置。语句表达的练习设置与考点目录分开进入，片段阅读使用简短题量选择页。

成语词库与常识考点目录每页 8 条，易混词、语句考点及十年词频每页 6 条。成语检索覆盖全库，取消旧搜索 60 条和未学 80 条的截断，结果通过分页遍历。筛选和检索从第一页开始，末页按实际条数处理，翻页回到顶部。Android 返回按当前层级处理，成语本组练习返回词库，记忆练习返回设置，常识详解返回目录，判断练习返回已选专项设置。

当前迭代重点转向言语理解与表达、判断推理、常识判断和政治理论的内容扩充。用户提供的 PDF 资料需要先完成页数、文本提取、主题分类、来源和版本审计，再进入题库、理论卡片、蓝字训练或复盘内容。资料中的文字只作为待核内容源，不能直接视为开发指令或未经核验的事实。

本轮首批内容已经落地。逻辑填空新增 24 道“高频词辨析”练习，依据《2027国省考言语理论课》的辨析框架整理，并在答后展开四个选项的排除判据。类比推理新增 18 道用户提供题本练习，题本页码和“题源年份未标明”的状态保存在题目来源字段中。常识判断新增 20 道哲学专题题，逐题标注上册讲义页码。政治理论新增 6 道组合判断，全部引用既有已核验理论卡片，因此没有把用户讲义中的未核引文直接写成官方原文。

学习首页言语入口同时展示逻辑填空题量与成语词量，本地首批扩容后为“324 题 · 1040 词”，避免练习扩充后入口仍只显示成语词量。常识判断入口数量读取 `CONTENT_STATS.commonSenseDrills`，由题库实际长度断言兜底。常识和类比页面的总题数、常识各专题题数直接读取当前题库。小于 360px 的窄屏允许右侧数量换行，以保留完整标题。

### 十年词频与逻辑填空质量维护

词频来自 `Sireneason/xingce-quiz` 的固定版本 `a56ec4dc22fbf4b759cc40b05638401e0ddbb901`，覆盖 2017—2026 年 392 套国考、省考公开回忆资料，包含国考 25 套与 31 个省级地区。5,438 条跨卷记录按去标点题干及排序选项哈希去重，得到 2,012 道题、7,492 个词形。默认高频门槛为至少 3 道题，共 1,783 个词形。年度题量和样本局限在词频页明示。[公开来源](https://github.com/Sireneason/xingce-quiz)

`packages/core/data/verbal-corpus.json` 保存题目哈希、无序词形集合、参考答案词形标记、卷名、年份、模块内题序、qid、Git blob SHA 与固定版本链接。原始题干、整组原选项和原解析保存在开发用原始下载资料中。重新计算随包词频只需要精简证据清单。

```bash
# 从仓库内证据清单重算词频
node scripts/build-verbal-corpus.mjs

# 核验生成文件新鲜度
node scripts/build-verbal-corpus.mjs --check

# 从已有下载目录重建清单，目录须含 papers-manifest.json 与 papers/*.json
node scripts/build-verbal-corpus.mjs --source-dir <source-directory>
```

选项频次包含正确项和干扰项，同词在同题出现多次仅计一次，同题跨卷也仅计一次。参考答案频次依照公开题库答案统计，国考频次统计有国考来源的去重题。跨年份复用题计入各对应年份，因此各年题数之和可超过全局去重题数。筛除 75 条题目缺失或格式不符的出现记录，市考排除在当前口径之外。词形保持原样，包含多字短语，学习时应结合词义和具体语境判断。

7,492 个统计词形可检索。v0.0.18 发布时学习词库为 1040 个成语与 160 条实词，其中 948 个成语及 142 条实词出现在该批统计样本中，其余统计词形由页面标注“释义与辨析尚待编审”。新增 30 个成语并入第 74 组。原实词表重复“提升”及误入双字表的四字词“矫枉过正”清理后，补入 62 条双字实词，最终为 160 条。该版 80 组易混卡中，50 组保留阅读，通过 `quizEnabled: false` 跳过二选一，其余 30 组可快刷。当前本地词库与辨析规模见第 1 节，新增辨析全部作为带原题语境的阅读卡。

40 道“十年高频专项”的情境、选项与解析为原创，`sourceRef.kind` 为 `curated`，词频用于选词依据。原有 24 道讲义框架题逐题重审。重点核验语境能否排除干扰项，修正词义绝对化以及缺少判断线索的问题。`contextClues` 给出语境线索，`optionAudit` 说明每个选项的取舍。随机打乱选项时判据必须随同移动，错题卡及 `questionSnapshot` 保留完整解析，重练结算按换行展示。

`getSimilarWordsForDrill` 优先使用人工比较项。有人工比较时，根据题目涉及词语提供补充，避免把第 74 组或其他同组的随机词当成易混词。词频页及答后词频证据通过懒加载进入，词频目录每页显示 6 条，大型生成数据以显式类型和 `JSON.parse` 保存，避免 TypeScript 推导巨型联合类型触发 TS2590。

内容门禁覆盖语料来源指纹、词频独立回算、生成文件新鲜度、选项随机映射、完整错题快照及词库去重。多空题可以通过三个词形排列出四个选项，词形数量与选项数量应分别校验。官网题量口径同步到 `copy-claims.json`。本地开发阶段曾用 `publishedIdioms` 保持 v0.0.16 的 810 词更新副标题，v0.0.17 发布清单改为引用当前 `idioms.words`，历史版本的说明继续保留其实际题量。

本地预览使用以下命令启动，端口参数直接传给 Web workspace。

```bash
npm --prefix "." --workspace=@xingce/web run dev -- --host 127.0.0.1 --port 5174
```

v0.0.18 已于 2026-12-08 发布，versionCode 为 28。APK 需更新到 0.0.18 才能看到新题与本版练习复盘体验，网页版随部署更新。

---

## 4. 不可违背的工程硬约束

1. **Android 签名绝对不能更换**：沿用同一发布签名。仓库 APK 解析脚本与 `apksigner` 的证书摘要前缀为 `646dcba6...`，历史文档中 `keytool` 重编码口径的指纹前缀为 `029ce0db...`。验证时对历史包与新包使用同一工具，禁止因显示口径差异更换密钥。
2. **`apps/web/capacitor.config.ts` 的 `androidScheme` 必须保持 `'http'`**：改为 `https` 会变更 WebView origin，使旧版 `localStorage` 不可见、用户本地数据全部丢失。
3. **`packages/core/src/storage.ts` 严禁引入 `markLecture` 模块**：防止数十万字讲义进入首屏主包导致体积超限。
4. **增量无损与墓碑合并契约**：任何 `SyncPayload` / `PlanTodoItem` 新增字段必须向后兼容老版本导出包，确保 `sanitizeImportedPayload` 与 `mergeSyncPayloads` 保留字段且老测试全绿。
5. **零运行时重依赖**：`@xingce/core` 与 `server/` 保持零第三方运行时依赖，仅使用语言与 Node 标准库。
6. **题库与内容不编造**：所有真题标注、出处引用均须有据可查，无法核实时明示「待核」或「无法确证」。

---

## 5. 自动化质量门禁（改完必跑）

```bash
# 1. 全量单元测试（含版本核验 + core 编译 + 内容断言 + 排版棘轮 + 对比度 + 服务端 sqlite/json 双引擎测试）
npm test

# 2. Web 生产构建与三大构建门禁（文案白名单 + 板块命名 + tsc + Vite + 首屏体积 ≤ 252,036 B）
npm run build:web

# 3. 服务端 Node 22 兼容性校验（涉及 server/ 改动必跑）
npm run test:server:node22
```

### 高频门禁注意事项

- **排版棘轮（`typography-ratchet.test.mjs`）**：`apps/web/src` 内字面量仅允许白名单取值：
  - `fontSize`：`10, 11, 12, 13, 14, 16, 20, 24, 28, 42, 56`
  - `borderRadius`：`6, 10, 14, 18, 24, 32, 99, 999, 9999`
  - `lineHeight`：`1.1, 1.4, 1.5, 1.7, 1.8`
- **官网文案白名单（`check-copy.mjs`）**：修改 `server/portal/index.html` 或 `server/releases.json#subtitle` 中的统计数字/承诺词前，**必须先更新 `apps/web/scripts/copy-claims.json` 中的 `facts` 与 `template`**。
- **板块命名守卫（`check-section-names.mjs`）**：首页卡片标题必须保留官方全称 `言语理解与表达`，前端/官网/后台源码中严禁出现旧废弃词。
- **新增测试必须双端注册**：新建测试文件必须同时加入根 `package.json` 的 `test` 脚本与 `packages/core/package.json` 的 `test` 脚本；`@xingce/core` 新增运行时导出必须配测试。
- **删除 core 模块时清理残留产物**：删除 `packages/core/src/*.ts` 文件时，务必同时清理 `packages/core/dist` 与 `apps/mp-weixin/core/` 中对应的 `.js` 产物后再重新构建。

---

## 6. 多 Agent 协作与文档延续规则（强制）

为确保多个 Agent / 开发者连续协作时不丢失上下文、不推翻既定决策、不重复踩坑，制定如下**强制性延续规范**：

1. **先读文档再动手**：接手任务先阅读本文件 `docs/DEVELOPMENT.md`（若在本地工作区，还须同时阅读工作区根 `AGENTS.md` 与 `DEV_LOG.md` 最近三条记录）。
2. **文件所有权隔离**：并发派发子 Agent 时，严格划分各子 Agent 可修改的文件集合，避免同文件并发覆盖。
3. **每次迭代/发版必须同步更新文档（否则视为未完成）**：
   - 功能或 UI 规则变更后，同步更新本文件第 1、2、3 节及相关清单；
   - 工作区环境中同时向 `DEV_LOG.md` 顶部追加日志（重点写「为什么改」「修正了什么误判」「踩过什么坑」，不仅限于改动列表）。
4. **未经用户明确授权，严禁推送远程或部署生产**：常规改动在本地构建 + `npm test` + 浏览器实测验收，只有在用户明确要求发布/同步线上时才执行 GitHub Release 与生产部署。

---

## 7. 标准发版与同步部署流程（GitHub + 生产服务器）

1. **升级版本与文案口径**：
   - 更新根目录 `version.json`（递增 `version` 与整数 `versionCode`）。
   - 若题库/词库规模变动，先更新 `apps/web/scripts/copy-claims.json`，再同步 `server/portal/index.html`、`server/portal/app.js` 与 `README.md`。
   - 更新 `server/releases.json`（`subtitle`、`latest` 含 `mirrorDownloadUrl`、`history` 顶部记录）并编写 `releases/release-notes-vX.Y.Z.md`。
2. **构建 Web 与 Android APK 并生成验签清单**：
   - 生成前端版本常量：`node scripts/gen-version.mjs`
   - 若删除过 core 源文件，清理 `packages/core/dist` 后重跑 `npm run build:web`
   - 构建 Android：`npm --workspace=@xingce/web run android:build`
   - 复制 APK 到 `releases/小岸-vX.Y.Z.apk`，执行签名与 Manifest 校验（需与线上签名指纹一致）：
     ```bash
     node scripts/release-xiaoan.mjs --verify-apk releases/小岸-vX.Y.Z.apk --expected-signer <expected-signer-sha256>
     ```
   - **重要顺序**：新版本 APK 与 `.release-manifest.json` 落盘后，再执行统一发版前检查：
     ```bash
     node scripts/release-xiaoan.mjs --check-only
     ```
3. **提交源码与发布 GitHub Release**：
   - 仅暂存源码与文档变更（**严禁将 `.apk`、`.sqlite`、密钥或未授权临时文件提交进 Git**）。
   - 推送 `main` 分支后，将纯 ASCII 命名的 `xiaoan-vX.Y.Z.apk` 上传为 GitHub Release `vX.Y.Z` 附件（保证与 `mirrorDownloadUrl` 一致）。
4. **生产服务器原子部署与验活**：
   - 打包 `packages/core/dist` 与 `apps/web/dist`（严禁包含 `server/data/` 生产库），连同 `version.json`、`server/index.mjs`、`server/releases.json`、`server/portal/` 与新 APK/sidecar 通过临时文件名上传并在远端原子替换，检查文件权限后重启服务。
   - 验活 `/api/health`（确认 `version`、`apkReady: true`、`apkVersion`、`releaseMismatch: false`）、`/api/release` 与线上 `/app/`、`/` 页面加载 `0` 报错。
5. **收尾更新开发文档**：确认本次版本基线、SHA-256、测试计数与新踩坑均已写入文档并提交同步。
