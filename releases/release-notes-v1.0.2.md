## 「小岸」v1.0.2 · 数据可靠性、增量云同步 2.0、移动端减负与全栈安全加固版

> 公考这一路，小岸陪着你。`v1.0.2`（`versionCode 52`）继续沿用历代 Android 签名证书，可无损覆盖升级并完整保留全部本机刷题、错题、记忆卡与专注记录。

### 核心升级与修复

1. **本地存储配额自愈 × 增量云同步 2.0**
   - `hydratePayload` 统一归口 `migratePayload`，写盘引入 350ms 防抖与 `pagehide` / `visibilitychange` 后台同步落盘保护；触发存储空间异常或超 3.2MB 时自动执行已掌握错题快照瘦身与孤儿 FSRS 状态清理自愈。
   - 服务端 `SYNC_BUCKETS` 补全 23 个同步桶（新增 `shenlunSavedIds`、`shenlunMasteredIds`、`idiomXp`、`idiomBestStreak`），客户端真正接入 `bucketHashes` + `deltaOnly` 增量同步、`CompressionStream('gzip')` 请求压缩、单飞互斥锁与 `online` 断网重连指数退避。

2. **移动端首屏减负与无障碍升级**
   - 复盘「错题本」默认收起「靶向诊断工具」推荐区并移除与「总览」重复的四象限诊断卡，「历史记录」支持 30 条分页加载。
   - 「FSRS 抢救 & 雷达」将「全域遗忘抢救队列」提至首屏第一视觉锚点，合并「阶段处方 / 黄金通关流」切换展示。
   - 申论 6 页签改横向 `.pill-scroll` 滚动切换避免窄屏拥挤；「我的 → 学习偏好」拆为 3 个清晰分组并补齐全部 7 处 `.toggle-switch` 的 `role="switch"` + `aria-checked`；私人记忆卡解除 30 张硬截断，接入 `PaginationBar` 分页。

3. **服务端异步鉴权、事务与持久会话**
   - 密码加密/校验迁至异步 `scrypt`，SQLite 删号与快照写入由 `BEGIN IMMEDIATE` 事务保护；新增幂等 `admin_sessions` 表使管理员登录态重启不丢失；自动快照 6 小时限频且零 `JSON.parse` 计数；收敛 `getClientIp` 代理头边界，`/api/health` 移除内部统计计数，`nginx-xiaoan.conf` 补齐 `client_max_body_size 5m;` 与 `X-Frame-Options`。

4. **Android 网络安全与更新包签名指纹校验**
   - 新增 `network_security_config.xml`，在严格保持 `androidScheme: 'http'`（保护用户本机档案无损）的前提下仅允许 `localhost` / `127.0.0.1` 明文流量。
   - `NativeApkUpdaterHelper` Release 构建禁止内网 HTTP 与非官方 GitHub Release 路径，安装前强制校验同证书签名指纹一致性并修复 SSL 包装失败时的 Socket 泄漏。

### 门禁与构建信息

- **全量单元测试 (`npm test`)**：**385 / 385** 通过（含 `v102-sync-storage-guards.test.mjs` 与 `server.test.mjs`）
- **Node 22 兼容测试 (`npm run test:server:node22`)**：**40 / 40** 通过
- **端到端无头 Chrome E2E**：**35 条路径** 0 异常 0 报错通过
- **语料库校验 (`build-verbal-corpus --check`)**：通过（392 份试卷 / 2,012 题）
- **首屏资源与离线清单**：首屏 5 个文件 gzip **`179,034 B`（`174.8 KiB`）**（0 个 `esm-*.js` 整包回流），离线清单 **131 项 / `30,778,210 B`（`29.35 MB`）**，`cacheName` `xiaoan-web-assets-v1.0.2-52`
- **Android Release APK（同签名非调试包）**：
  - 文件：`小岸-v1.0.2.apk`（`versionCode 52`，`DEBUGGABLE_FLAG_COUNT=0`）
  - 大小：**`11,063,358 B`**
  - SHA-256：`49eaac0e680464dd85bc316590e929a2eded6a70d168105299ae8d921d4f1ad3`
  - 签名证书 SHA-256：`029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`（沿用历代证书，可直接覆盖升级；本轮构建机未连接真机/模拟器安装实测）
