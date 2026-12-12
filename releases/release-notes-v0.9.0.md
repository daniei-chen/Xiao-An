# 小岸 v0.9.0 发布说明（versionCode 49 · 商业级成熟与信任打磨版）

> 发布日期：2026-12-12
> 下载通道：官网 `https://kaogong.art/download` · GitHub Release `v0.9.0`
> 签名校验：沿用统一证书（SHA-256 `029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`），支持旧版无卸载覆盖升级、保留全部本地存档。

---

## 核心升级亮点

1. **新用户 30 秒极简激活 × 10 张核心起步卡包（可跳过）**：
   - 纯新用户冷启动（0 做题记录、0 错题、0 记忆卡）自动弹出 `OnboardingWizardModal`：30 秒选定目标考期与每天碎片时长（5/10/15 分钟），支持一键载入 10 张涵盖言语、资料公式、逻辑推理、宪法/行政法法条及申论规范词的起步记忆卡并直达今日 3 步处方；不愿填写亦可一键「先随便逛逛（跳过）」。
   - `GenesisLabPage`（0 卡状态）与 `ReviewPage`（0 错题状态）同步补齐起步卡包与 5 题热身直达入口。
2. **轻量勘误热修补丁 × 主动脱敏诊断聚合**：
   - 新增 `/api/errata/patches`、`PUT/DELETE /api/admin/errata` 与客户端缓存 `errataPatches.ts`：严守「题库不云端下发」前提下，仅同步管理员核准的单题勘误备注；刷题揭晓与纠错弹窗实时展现官方已核勘误补充。
   - 新增 `/api/diagnostics`、`/api/admin/diagnostics` 与 `clientDiagnostics.ts`：默认仅本机内存被动缓冲（不自动上传），仅当用户在错误兜底页或「问题反馈」页明确同意勾选后，才发送剥离口令/令牌/邮箱/手机号及个人笔记的脱敏快照到管理后台聚合排查。
3. **隐私与数据主权 × 同步透明度 × Anki 导出 × 纯本地战报图**：
   - 新增 `PrivacySovereigntyModal` 清晰说明本地优先、云同步边界、账号注销即时清云与 38 题待核题库透明隔离机制；「我的 → 账号与云同步」实时展示做题/错题/卡片本地数量与一键重试同步按钮。
   - 本机档案页新增 **Anki 卡片包 (`.tsv`)** 导出（支持自定义记忆卡与活跃错题）；复盘诊断页新增纯本地 Canvas 生成的 **阶段战报图（`.png`）**。
4. **Android 同证书正式 release 包 × 微信/iOS 引导 × 服务端拆分 × GitHub CI**：
   - 新增 `scripts/sign-release-apk.mjs`（基于 Android SDK `zipalign` + `apksigner` 外部同证书 v1+v2+v3 签名，不破坏 `build.gradle` 无 `signingConfig` 硬约束），`assembleRelease` 正式包消除 `application-debuggable` 标记（`DEBUGGABLE_FLAG_COUNT=0`），APK 体积由 `12.81 MB` 降至 `10.79 MB`。
   - 新增 `InstallGuideBanner` 与下载页微信内打开提示、iOS Safari「添加到主屏幕」及隐私说明；拆离 `server/lib/{maturityStore,maturityRoutes,publicContentRoutes}.mjs` 与前端 `appStoreHelpers.ts`；新增 CI 流水线模板 `deploy/ci-github-actions.yml`（待授予 GitHub `workflow` 权限后复制到 `.github/workflows/ci.yml` 即可启用）。

---

## 安装包与工程校验摘要

- **APK 文件名**：`xiaoan-v0.9.0.apk`（内部产物 `小岸-v0.9.0.apk`）
- **APK 大小**：`10,792,601 B`（同证书非调试 `release` 包，较 `v0.8.0` 缩减 `2,016,146 B`）
- **APK SHA-256**：`a81629541b747fd49834324793407e2d3a86584b62fa7dfd9bf936445619c65e`
- **Android 签名 SHA-256**：`029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`（`DEBUGGABLE_FLAG_COUNT=0`）
- **离线资源清单**：`128` 项静态资源 / `30,040,991 B`（`28.65 MB`），首屏 5 文件 gzip `170,981 B`（`167.0 KiB`）
- **门禁校验**：`npm test` **366/366** · `npm run test:server:node22` **35/35** · 无头 Chrome E2E **27 路径**零异常零溢出通过（注：本轮构建机未连接物理真机或在线模拟器，`adb devices` 为空）

> APK 需更新到 0.9.0 才能获得非调试同证书 release 安装包优化、Android 端轻量勘误/脱敏诊断与 30 秒建档等客户端完整更新；网页版打开即可使用。
