# 小岸 (Xiao-An) · 多 Agent 开发迭代与发版规范文档

> 本文件随 Git 仓库同步分发，是任何开发成员与 AI Agent 接手代码、延续产品设计边界、执行质量门禁、推送 GitHub 发版与生产原子部署的**仓库内规范指南**。
> 本地工作区根目录（如有）同时维护跨会话的 `AGENTS.md`、`DEV_LOG.md` 与 `服务器与GitHub运维手册.md`。

---

## 1. 当前版本基线（2026-12-07）

| 维度 | 当前值 |
|---|---|
| 权威版本源 | 根目录 [`version.json`](../version.json)：**`v0.0.16`** / `versionCode: 26` |
| 主分支 | `main`（GitHub：`daniei-chen/Xiao-An`） |
| 线上官网与 Web App | `https://kaogong.art` · `https://kaogong.art/app/` · `https://kaogong.art/download` |
| 自动化门禁 | `npm test` —— **229 / 229 通过**（0 失败 / 0 跳过） |
| 首屏体积预算 | 首屏 5 文件 gzip `≤ 252,036 B`（`v0.0.16` 实测 `150,516 B` / `147.0 KiB`） |
| 词库与题库基线 | 内置成语 **73 组 810 词**（零重复、0 短释义） + **100 条**高频双字实词 + **180 道**逻辑填空（含 50 道可核真题） |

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
│   │   ├── idiomEnrichment.ts    # 通俗释义重写、第 71–73 组扩容成语与 100 词双字实词速查表
│   │   ├── storage.ts            # SyncPayload 迁移与双端合并逻辑（严禁 import markLecture.js）
│   │   └── ...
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

---

## 4. 不可违背的工程硬约束

1. **Android 签名绝对不能更换**：沿用同一发布签名（指纹前缀 `029ce0db...`），换签名会导致已安装用户无法覆盖升级并丢失本地存储记录。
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
