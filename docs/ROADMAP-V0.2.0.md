# 小岸（Xiao-An）v0.2.0 八波次 / 四十工作包演进路线图

> **目标**：在 `v0.1.0`（`versionCode 40`）基础上推进两倍工作量的 **`v0.2.0`（`versionCode 41`）**，覆盖 **8 个完整波次 / 40 个工作包**，实现跨科 FSRS-5 Pro、200+ 考点迁移引擎、3D 空间与 6 类逻辑重构、理科估算法教练与 36 组资料、申论 16 套真题病历诊断与 50 题工坊、言语十年语料多维透视与 160 常识卡、复盘周报与双轨混音、Android 原生快捷入口与服务端同步 v2 观测，以及 20,000 种子全维度 QA 收官。
> **硬约束**：Android 签名指纹保持 `029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`、`androidScheme: 'http'` 保持不变、`storage.ts` 禁止引入 `markLecture.js`、零重依赖、内容不编造、首页 8 卡片纯白悬浮样式与计划页规则锁定、首屏 gzip ≤ `252,036 B`、**发版/部署生产需用户显式授权**。

---

## 波次总览

| 波次 | 主题 | 包含工作包 | 当前状态 |
|---|---|---|---|
| Wave 1 | 跨科自适应记忆引擎 FSRS-5 Pro + 14 天遗忘预测与 90s 冲刺 | 包 1.1 – 1.5 | ✅ 已完成（288/288，首屏 gzip `155,386 B`） |
| Wave 2 | `TransferEngine v3`（200+ 考点）+ 3D 空间 & 24 图推 & 6 类逻辑 | 包 2.1 – 2.5 | ✅ 已完成（291/291，201 考点，首屏 gzip `155,391 B`） |
| Wave 3 | 理科极速提分 Pro（36 组资料 / 估算法教练 / 24 母题 / 闪记） | 包 3.1 – 3.5 | ✅ 已完成（295/295，209 考点，首屏 gzip `155,389 B`） |
| Wave 4 | 申论 16 套真题病历深挖 + 上位词 + 篇幅预算 + 50 题工坊 | 包 4.1 – 4.5 | ✅ 已完成（298/298，50 题工坊，首屏 gzip `155,399 B`） |
| Wave 5 | 言语十年语料多维分析 + 阅读微技 + 政治 80 辨析 + 常识 160 卡 + 搜索 v2 | 包 5.1 – 5.5 | ✅ 已完成（301/301，12,556 索引，首屏 gzip `155,402 B`） |
| Wave 6 | 复盘周报 & 错题批量管理 + 专注双轨混音 + 蒙对联动 + 离线缓存 v2 | 包 6.1 – 6.5 | ✅ 已完成（303/303，首屏 gzip `156,081 B`） |
| Wave 7 | Android 原生快捷入口/WAL 观测/通知按钮 + 服务端同步 v2 统计与后台 | 包 7.1 – 7.5 | ✅ 已完成（303/303 + Node22 33/33，首屏 gzip `156,544 B`） |
| Wave 8 | 20,000 次 Fuzz + 12 路径 E2E + `v0.2.0` APK 与模拟器验收 + 发版回执 | 包 8.1 – 8.5 | ✅ 已完成（GitHub Release & 生产已上线，306/306、Node22 33/33、12 路径 E2E、APK `12,401,206 B`、模拟器通过） |

---

## 分波次 40 工作包明细

### Wave 1 · FSRS-5 Pro 跨科记忆与遗忘预测（包 1.1–1.5）
- **包 1.1**：`UserPreferences.fsrsDesiredRetention`（85% / 90% / 95%）与精确幂律留存间隔求解 `computeIntervalForRetention` / `scheduleFsrsCardPro`。
- **包 1.2**：全域 7 类学习资产统一抢救队列 `computeUniversalRescueQueue`（错题 / 成语 / 政治理论 / 自定义词条 / 常识卡 / 申论规范词 / 讲义薄弱专题）。
- **包 1.3**：未来 14 天遗忘负荷预测引擎 `computeForgettingForecast`（到期曲线、临界预警、各科均值、建议日清零配额）。
- **包 1.4**：错题四象限诊断聚类 `computeMistakeQuadrants` 与专项组卷 `buildQuadrantRescueBatch`（急救红区 / 顽固易错 / 审题粗心 / 低频巩固）。
- **包 1.5**：`CognitiveRadarPage.tsx` 接入 7 类筛选、90 秒限时闪卡冲刺、目标留存率切换、14 天遗忘 SVG 图表与四象限诊断卡，并升级全科待迁移计数 `buildUniversalTransferPlan`。

### Wave 2 · `TransferEngine v3` + 3D 空间与逻辑重构（包 2.1–2.5）
- **包 2.1**：`logicProEngine.ts` 6 类高频逻辑推理程序化生成（假言链 / 摩根 / 真假话 / 排列 / 论证结构 / 三段论欧拉）。
- **包 2.2**：`spatialEngine.ts` 6 种标准六面体展开图真 3D 法向量+右手定则折叠（区分相对面与时针序颠倒错因）与 SVG 渲染组件。
- **包 2.3**：3D 积木三视图（正/俯/左视图）与截面判定程序化引擎 `generateOrthographicViewQuestion`。
- **包 2.4**：`judgment.ts` + `GraphicReasoningSvg.tsx` 新增 8 条高频图推规律（16 → 24 条）。
- **包 2.5**：`transferEngine.ts` 接入新增图推/逻辑/数推/空间细分考点，`TRANSFER_SKILL_SUMMARY.total` 突破 200 项，并接入 `JudgmentPage.tsx` 与 `GenesisLabPage.tsx`。

### Wave 3 · 理科极速提分 Pro（包 3.1–3.5）
- **包 3.1**：`dataAnalysisV020Sets.ts` 新增 16 组固定短材料（80 题），扩至 **36 组 180 题**（含表格与分项柱图）。
- **包 3.2**：`estimationCoach.ts` 考场四大估算法（截位直除 / 百化分 / 假设分配 / 差分法）误差计算与推荐教练。
- **包 3.3**：`quantV020Templates.ts` 新增 8 大数量母题（扩至 **24 大母题**），配齐 3 步渐进脚手架与检索速览。
- **包 3.4**：百化分 1/2~1/20 双向闪测、11²~30² 平方/立方闪算与截位直除阶梯配速。
- **包 3.5**：接入 `DataAnalysisPage.tsx`、`OneTableCalcPage.tsx`、`QuantTemplatesPage.tsx` 与 `BasicCalcPage.tsx`（保持速算首页高度精简约束）。

### Wave 4 · 申论 16 套真题病历与工坊教练（包 4.1–4.5）
- **包 4.1**：基于 `申论做题记录采集/` 实测档案提炼 14 道真实低分重灾区病历卡 `SHENLUN_16SET_HIGH_RISK_CASES`。
- **包 4.2**：60 组「具体材料做法 → 4~6 字上位总括词」配对特训 `SHENLUN_SUPERORDINATE_DRILLS` 与组卷器。
- **包 4.3**：复合题篇幅预算分配器 `computeShenlunSpaceBudget`（拦截「先细后粗」挤爆后半篇）。
- **包 4.4**：20 种公文五要素排雷清单 + 12 组抽象辩证大作文立意拆解卡 + 15 道工坊新题（扩至 **50 题**）。
- **包 4.5**：`auditShenlunDraftPro` 错别字/重复套话/篇幅预警引擎，并在 `ShenlunPage.tsx` 与 `ShenlunGridWorkshop.tsx` 落地。

### Wave 5 · 言语十年多维透视 + 阅读微技 + 政治 80 辨析 + 常识 160 卡 + 搜索 v2（包 5.1–5.5）
- **包 5.1**：`verbalAnalytics.ts` 基于十年真题语料库实算升温/降温词、国省考高频差、高频干扰词 vs 正解词，接入 `VerbalCorpusPage.tsx`。
- **包 5.2**：`verbalReadingV020.ts` 片段阅读五大微技与 60 道定位训练题，接入 `IdiomStudyPage.tsx` 片段阅读子页。
- **包 5.3**：`theoryV020Data.ts` 严格基于现有政治原文提炼 80 组「红蓝一字之差」辨析与 `THEORY_TO_LECTURE_LINK` 讲义双向跳转。
- **包 5.4**：`commonSenseV020Cards.ts` 新增 52 张高密度可核记忆卡（总计 **160 张**），`knowledgeGraph.ts` 扩至 24 节点 / 32 边并联动直达练习。
- **包 5.5**：升级 `build-search-index.mjs`（索引破 11,000+ 条）与 `GlobalSearchModal.tsx`（拼音首字母检索、本地搜索历史、分类快筛与命中高亮）。

### Wave 6 · 复盘周报 & 专注混音 & 离线缓存 v2（包 6.1–6.5）
- **包 6.1**：`weeklyReport.ts` 本周复盘诊断与 Markdown / BOM-CSV 导出。
- **包 6.2**：`ReviewPage.tsx` 接入周报卡、错题按错因/危急度排序、批量掌握与考前 10 分钟薄弱混抽。
- **包 6.3**：`useFocusTimer.ts` / `sound.ts` / `FocusPage.tsx` 新增双轨混音滑块、25+5 番茄钟循环与 14 天专注柱图。
- **包 6.4**：`useAppStore.ts` 统一「答对但不确定」写入 FSRS `Hard` 低稳定度，次日自动优先抢救。
- **包 6.5**：`OfflineCacheSection.tsx` 接入 `storage.estimate()` 空间估算与单分组校验重下，`vite.config.ts` 核查首屏 gzip 隔离。

### Wave 7 · Android 原生深度体验与服务端同步 v2 观测（包 7.1–7.5）
- **包 7.1**：`LearningStorageDbHelper.java` + `MainActivity.java` 新增 WAL checkpoint、`PRAGMA quick_check` 与 `getNativeStorageStats()` 并在个人中心展示。
- **包 7.2**：`shortcuts.xml` 长按桌面快捷入口与 `xiaoan_route` 深链消费，双桌面小组件点击直达目标页。
- **包 7.3**：`FocusTimerService.java` 前台通知新增「打开专注」「停止计时」快捷按钮。
- **包 7.4**：`server/index.mjs` 幂等迁移快照 `note` 字段，新增 `/api/account/snapshots/note`、`/api/account/sync/stats` 与 `/api/admin/overview` `syncV2` 指标。
- **包 7.5**：扩展 `server.test.mjs` 并在 Node v22.23.3 下跑通双引擎测试与变异验证。

### Wave 8 · 20k Fuzz + 12 路径 E2E + APK 与模拟器验收（包 8.1–8.5）
- **包 8.1**：`v020-release-qa.test.mjs` 20,000 次全生成器 Fuzz + 10,000 错题/记录压测 + Android v0.2.0 清单守卫。
- **包 8.2**：`scripts/e2e-headless.mjs` 扩展 12 条端到端核心交互路径，0 报错通过。
- **包 8.3**：推进至 `v0.2.0` / `versionCode 41`（含 `copy-claims.json`、`release-notes-v0.2.0.md`、`build:web`、`android:build`、`release:check`）。
- **包 8.4**：Android 15 模拟器（`ZaichangP0QA`）`v0.1.0 → v0.2.0` 不卸载覆盖安装、深链启动与 `ACTION_SEND` 实测。
- **包 8.5**：同步 6 份开发文档（标明本地就绪待授权发版），汇报交付清单并等待用户授权发布。
