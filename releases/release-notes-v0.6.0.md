# 小岸 v0.6.0 发布说明（versionCode 46）

> 发布日期：2026-12-11
> 下载通道：官网 `https://kaogong.art/download` · GitHub Release `v0.6.0`
> 签名校验：沿用统一证书（SHA-256 `029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`），支持旧版无卸载覆盖升级、保留全部本地存档。

---

## 核心升级亮点

1. **个人记忆资产全链路打通（云同步 × FSRS × 3D 闪卡 × 电台第 5 台 × 手册 2.0）**：
   - 新增云同步 `CustomMemoryCard`（单录 + Markdown/CSV 批量导入导出 + 500 条合并上限），刷题页（`MicroDrillRunner` / `IdiomContextRunner` / `ReadingFragmentRunner`）答后支持一键「收进记忆卡」。
   - FSRS-5 统一抢救队列纳管 `custom_memory_card` 与 `custom_cloze`（兼容 `**` / `==` / `【】` / `[[]]`），离线公考电台扩至 **5 频道**新增「我的私人笔记台」（`personal_notes`），考前 7 天易错手册新增「私人记忆卡精华」。
2. **90 题考场「5 秒条件反射」微专练 × 硬核实验室实战打通**：
   - 新增懒加载 `v060ReflexMicro`（3 套 90 题）：资料「5 秒公式瞬识与避坑（32 题）」、言语「语句排序·首句与捆绑（30 题）」、判断「朴素逻辑·突破口秒锁（28 题）」，全站检索索引扩至 **13,060 条 / 6 分片**。
   - `GenesisLabPage` 接入 `onMistake` / `onCompleteSession` / `onRecordFsrs` 及私人记忆卡 3D 闪卡/电台；`NumberSeriesPage` 补齐 `registerBackHandler`。
3. **复盘 3.0 × 专注常亮联动 × 搜索行内预览**：
   - 复盘页支持点选 28 天热力图查看当日做题与专注明细、上线全科「速度 × 正确率」四象限诊断卡（支持一键加练），错题本新增「仅未标错因」「仅未复测 (0次)」与一键筛选错题听背。
   - 专注计时与磨耳朵电台接入 Wake Lock + 原生常亮，提前停止专注且有绑定计划时支持一键顺手勾选完成；全局离线搜索支持「预览 / 收起」行内看完整摘要不退出题局。
4. **Android 原生质感 2.0**：
   - 新增 `res/values-night/styles.xml` 与 `MainActivity` `xiaoan_ui_prefs` 冷启动主题色防白闪（支持浅色 / 深色 / OLED 纯黑）；新增 `@JavascriptInterface setKeepScreenOn` 与 `scheduleDailyReminder`（`AlarmManager.setInexactRepeating` + `DailyReminderReceiver`），可在「我的 → 学习偏好」一键开关与选时段。

---

## 安装包与工程校验摘要

- **APK 文件名**：`xiaoan-v0.6.0.apk`（内部产物 `小岸-v0.6.0.apk`）
- **APK 大小**：`12,526,426 B`
- **APK SHA-256**：`976c566cb20993e554d1bfad23aa5d0c49cb44aa13198bc59cf8b0de7b3699e3`
- **Android 签名 SHA-256**：`029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`
- **离线资源清单**：`110` 项静态资源 / `29,275,785 B`（`27.92 MB`），首屏 5 文件 gzip `165,946 B`
- **门禁校验**：`npm test` **342/342** · `npm run test:server:node22` **33/33** · 无头 Chrome E2E 零异常零溢出通过

> APK 需更新到 0.6.0 才能获得 Android 夜间冷启动防白闪、原生常亮/本地每日提醒与上述全链路更新；网页版打开即可使用。
