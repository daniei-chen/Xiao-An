# 小岸 v0.5.1 发布说明（versionCode 45）

> 发布日期：2026-12-11
> 下载通道：官网 `https://kaogong.art/download` · GitHub Release `v0.5.1`
> 签名校验：沿用统一证书（SHA-256 `029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`），支持旧版无卸载覆盖升级、保留全部本地存档。

---

## 核心升级亮点（两轮极限打磨收官）

1. **每日目标完整闭环 & 近 7 天逾期顺延**：
   - 新增 `computeDailyGoalProgress`，在 FSRS 驾驶舱顶部展示按本地自然日汇总的「今日已刷 X / Y 题」进度条及 `10 / 20 / 30 / 50` 快捷切换，并在「我的 → 学习偏好」新增「每日目标题量」配置。
   - 计划页新增 `findOverdueTodos`（仅读取过去 7 天未完成且未删除计划），严格延续纯白浮卡与无固定标签设计，支持一键「顺延到今天」。
2. **流式分片搜索、全站 9 套刷题器纠错与微专练即时错因**：
   - 6 学科搜索索引改为小分片优先（`formula → shenlun → theory → judgment → common_sense → verbal`）先到先搜，失败自动清除挂起 Promise 并提供「重试加载」。
   - 为言语辨析、政治组合、资料套组、判断推理（图推+选择）、常识判断、数量母题补齐 `<QuestionErrataModal />` 一键纠错（全站 9 套主力做题器全面覆盖）；补齐资料/数量/常识/政治/申论微专练的 `prioritizeUnseenDrills` 优先抽未刷，并修复申论微专练漏传 `onMistake` 与规范词闪卡 `onRateFsrs` 写回。
   - `MicroDrillRunner` 答错即刻展示 `getMistakeCauseTags` 标签，一键归因同步写入 `causeTag`。
3. **易错手册 2.0、闪卡撤回/朗读、电台慢速重听与讲义精读 2.0**：
   - 「考前 7 天专属易错手册」新增**错因频次 Top 诊断**、按 `idiomProgress` 关联真实词库的**薄弱高频成语**、以及讲义真实中文标题映射，并支持一键「复制全文」与 `@media print` 纯净打印隔离。
   - 单手闪卡新增「撤回」（支持 `Ctrl+Z` / `Backspace`）与正背面一键「朗读」；离线电台新增 `0.85x` 慢速档与「重听本条」。
   - 马克讲义新增「下个未翻」定位跳转、专题重点「朗读重点 / 停止朗读」以及工具条内联 `A- / A / A+` 字号调节。
4. **全站样式、Android 返回栈与云同步水合加固**：
   - 修复 `.sw-update-bar`（`--surface-card` → `--surface-elevated`）与分享浮条（`--shadow-floating` → `--shadow-elevated`）未定义 CSS 变量，并补充 OLED 纯黑卡片层级。
   - `ShenlunGridWorkshop` 补充单题内 `registerBackHandler` 与 `savedDrafts` 无损水合，`MarkLectureReader` 补充书签/薄弱云同步响应刷新；`VerbalChoiceRunner` 与 `DataAnalysisSetRunner` 补齐 `1-4 / A-D` 与 `Enter / Space` 键盘快捷键。

---

## 安装包与工程校验摘要

- **APK 文件名**：`xiaoan-v0.5.1.apk`（内部产物 `小岸-v0.5.1.apk`）
- **APK 大小**：`12,467,879 B`
- **APK SHA-256**：`7e9f46a8fd9e277ec665273d5413d280e76cd0e58a2d5ebb64068a9c6496b32f`
- **Android 签名 SHA-256**：`029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`
- **离线资源清单**：`109` 项静态资源 / `29,128,410 B`（`27.78 MB`），首屏 5 文件 gzip `164,562 B`
- **门禁校验**：`npm test` **336/336** · `npm run test:server:node22` **33/33** · 无头 Chrome E2E 零异常零溢出通过

> APK 需更新到 0.5.1 才能获得上述客户端完整交互打磨、Android 返回栈与原生 TTS 全链路更新；网页版打开即可使用。
