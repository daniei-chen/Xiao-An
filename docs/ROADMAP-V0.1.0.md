# 小岸（Xiao-An）v0.1.0 五里程碑大版本演进路线图

> **目标**：从 `v0.0.25` 演进至 `v0.1.0`（`versionCode 36 → 40`），围绕离线架构、反背答案迁移复测、理科提分、十年语料与原生体验完成 5 轮完整迭代与 24 个工作包。
> **硬约束**：Android 签名指纹保持不变、`androidScheme: 'http'` 保持不变、`storage.ts` 禁止引入 `markLecture.js`、全题库随包离线、零重运行时依赖、所有实操与发布以客观核验为准。

---

## 里程碑总览

| 版本 | `versionCode` | 波次 | 核心主题 | 包含工作包 | 当前状态 |
|---|---:|---|---|---|---|
| `v0.0.30` | 36 | Wave 1 | 架构与离线引擎升级 | 包 1.1 – 1.4 | ✅ 已发布（门禁 267/267，首屏 gzip `152,439 B`，APK SHA-256 `fdaa40ad94af9ca3119c3b97c605ef7af9373d1a8ea7a559988ac2fc2e9a2677`） |
| `v0.0.40` | 37 | Wave 2 | 全科「反背答案」隔天迁移复测引擎 `TransferEngine v2` | 包 2.1 – 2.4 | ✅ 已发布（门禁 271/271，首屏 gzip `152,512 B`，APK SHA-256 `3e9b9c34ecd1c05a98d1075f774247999ecd1cf4286e218be6b4dd6451e9c27b`） |
| `v0.0.50` | 38 | Wave 3 | 理科极速提分引擎（速算 / 资料 / 数量 / 图推） | 包 3.1 – 3.4 | ✅ 已发布（门禁 275/275，首屏 gzip `152,542 B`，APK SHA-256 `9d4ab7842e3c284efb6953842b16df5de139e9a77296fc87d01d1775c577a9be`） |
| `v0.0.60` | 39 | Wave 4 | 语料与文科深度扩容（词库 / 申论 / 讲义 / 常识） | 包 4.1 – 4.4 | ✅ 已发布（门禁 280/280，首屏 gzip `152,642 B`，APK SHA-256 `eed16fbc4f9b13b470714af1d5455a49a4ae94178a2931c1a947133932dfecf3`） |
| `v0.1.0` | 40 | Wave 5–6 | Android 原生深耕 + 云同步 v2 + 平板分屏 + 全维度 QA 收官 | 包 5.1 – 5.4、6.1 – 6.4 | ✅ 已发布（门禁 285/285，Node22 33/33，首屏 gzip `154,665 B`，APK SHA-256 `200a8b382b669fc804efdf13ae722c11fcd08bc3218d7e15ff1fbca408abff89`） |

---

## 分波次工作包清单

### Wave 1 · `v0.0.30`（`versionCode 36`）—— 架构基建与离线索引
- **包 1.1**：`scripts/build-search-index.mjs` 编译离线搜索索引（覆盖 15 类静态题库/讲义/申论工坊）+ `verbalLinkIndex.generated.json` 解耦词条跳转；打通 `initialLectureTopicId` 与 `initialWorkshopId` 跨科直达；重构 `GlobalSearchModal.tsx` 零静态大题库依赖。
- **包 1.2**：抽离 `SubpageNav` / `PaginationBar` / `EmptyStateCard` 公共 UI 原语；模块化拆分 `IdiomStudyPage.tsx`（`VerbalConfusableView` / `VerbalSentenceView` / `VerbalChoiceRunner` + `React.lazy`）、`ProfilePage.tsx`（`BackupSection` / `FeedbackAboutSection` / `OfflineCacheSection`）、`ReviewPage.tsx`（`ReviewHistorySection` / `MockExamSheet`）。
- **包 1.3**：拆分 `theme.css` 非首屏样式至 `shenlun-grid.css`、`launch-screen.css`、`cognitive-fx.css`、`mascot-fx.css`。
- **包 1.4**：`gen-version.mjs` 导出 `SW_CACHE_NAME`、`scripts/gen-offline-manifest.mjs` 生成 `offline-manifest.json`，并在个人中心实现 Web / iPad PWA 分模块与一键离线缓存管理器。

### Wave 2 · `v0.0.40`（`versionCode 37`）—— 全科隔天迁移复测 `TransferEngine v2`
- **包 2.1**：统一隔天迁移复测核心状态机与 24h 防背答案调度器。
- **包 2.2**：言语考点体系扩展（20 → 60 精细考点，补充 120+ 精选迁移题）。
- **包 2.3**：判断推理类比 / 定义 / 加强削弱 40 考点体系化与同考点变式匹配。
- **包 2.4**：数量关系 / 资料分析 / 图形推理 30 类参数化程序迁移题型。

### Wave 3 · `v0.0.50`（`versionCode 38`）—— 理科极速提分引擎
- **包 3.1**：速算三维诊断（准确率 / 用时 / 误差容限）与自适应配速训练。
- **包 3.2**：资料分析固定短材料（7 → 20 组共 100 题）+ 多表/图程序化生成 + 10 秒找数与常见陷阱特训。
- **包 3.3**：数量关系母题库扩容（8 → 16 大母题）与分步引导脚手架。
- **包 3.4**：图形推理 SVG 程序化出题引擎扩至 16 条主流考场规律。

### Wave 4 · `v0.0.60`（`versionCode 39`）—— 语料与文科深度扩容
- **包 4.1**：审核并吸纳 `v024-word-source-inventory.json` 剩余 401 个可溯源候选词（4,040 → 4,441 词）+ 十年易混共现图谱 + 言语 X-Ray 划词精读模式。
- **包 4.2**：核查 2025/2026 安徽省考资料与答案，妥善收敛隔离待核池中的 20 道逻辑填空与 18 道类比。
- **包 4.3**：深挖 16 套国考申论作答语料：规范词提升至 200+ 组、错因对比案例 50+ 组、材料划点速练、格子纸工坊扩至 35–40 题并支持 A4 打印/PDF 导出。
- **包 4.4**：打通 32 万字马克讲义内部检索、书签与 FSRS 联动；常识新增 100+ 历史时间轴与高频对比表卡片。

### Wave 5–6 · `v0.1.0`（`versionCode 40`）—— 原生能力、云同步 v2 与大版本 QA 收官
- **包 5.1**：Android 前台服务专注计时器 + 音频焦点协调。
- **包 5.2**：Android 桌面小组件（`2×1` 考期与今日题量、`4×2` FSRS 抢救清单）与 Share Intent 外部文本导入。
- **包 5.3**：Android 原生 SQLite / 文件级学习记录存储（兼容保留既有 localStorage/SharedPreferences 与 `androidScheme: 'http'`）。
- **包 5.4**：服务端同步 API v2（分桶增量同步 + gzip + 最近 5 份云端时光机快照 + 幂等迁移，向后兼容 v1）。
- **包 6.1**：平板双栏分屏生产力视图与全局 `?` 快捷键浮层。
- **包 6.2**：无头浏览器 E2E 核心路径验证。
- **包 6.3**：10,000 种子随机出题 Fuzz + 5,000 条错题性能压测与 600+ 全维度测试门禁。
- **包 6.4**：Android 从旧版覆盖安装升级实地验证（历史数据无损继承）与 `v0.1.0` 正式收官发布。
