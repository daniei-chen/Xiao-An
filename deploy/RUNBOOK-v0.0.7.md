# 小岸 v0.0.7 部署运行手册（运维侧）

> 状态：**草案，未执行**。本文件只落盘在仓库 `deploy/` 下，未部署、未连生产、未改任何线上数据。
> 任何一步上生产前，必须先拿到陈陈的明确授权。

---

## 0 一页速览（结论先行）

| 项 | 结论 |
|---|---|
| 部署顺序 | ① 前端校验 → ② 时政补卡 → ③ APK，**不可调换、不可合并** |
| 为什么必须这个顺序 | ① 是"替换静态产物、无需重启、秒级回滚"；② 是"改 core dist、必须重启、影响所有在线用户下次打开"。先上可秒回滚的那一步，才有资格动第二步 |
| 顺序的盲点 | ① **只对 Web/在线版生效**；APK 里的前端不会因服务端更新而变。0.0.6 客户端在本轮拿不到校验，所以 ② 的安全性不来自 ①，而来自"包本身合法"（§4.4 的本地校验命令必跑） |
| 备份 | 严格需要 2 份整站 + 1 份 dist 目录 + 数据库快照；见 §5、§6 |
| 当前阻断项 | ~~`core.test.mjs:443` 断言 `2026.12.w3` / 22 篇~~ **已解决**（2026-12-05）：`theory.ts` 现为 `2026.12.w5` / 24 篇，测试断言已改成「形如 `2026.12.w\d+`」的形态校验 + 「不得少于 22 张」的下限，不再写死版本号与篇数。门禁 121 条全绿 |
| **新的阻断项（已解决 2026-12-05）** | 生产 `xiaoan.service` 原本没设 `RELEASE_STRICT`，strictMode 默认关。后果：先改 `releases.json` 再打 APK，服务端会返回新版本号但文件还是旧包 → 客户端下载旧包、sha256 校验通过（从真实文件算的）、同 versionCode 重装成功 → 再次提示更新 → **无限更新循环，所有用户**。现已加 drop-in `deploy/xiaoan-release-strict.conf` 开启 `RELEASE_STRICT=1`（清单点名的 APK 不在或版本对不上就不下发 version，客户端走 offline 降级） |
| 不可逆点 | 只有 ③ 一个：APK 装上去就降不回来（同包名低 versionCode 不允许覆盖安装）。**`KEEP` 不是回滚能力，是取证能力**——APK 出事的正确动作永远是前滚（发更高 versionCode 的修复包），不是回退。KEEP 已从 3 提到 5，多留两个取证源 |

---

## 1 事实基线（全部来自代码，不依赖记忆）

| 项 | 值 | 依据 |
|---|---|---|
| 服务 | systemd `xiaoan.service`，`127.0.0.1:3870` | `deploy/xiaoan.service` |
| 站点根 | `/opt/xiaoan`（**不是 git 仓库**） | 交接文档 §2.4 |
| 前端产物 | `/opt/xiaoan/apps/web/dist` | `server/index.mjs:24`（`rootDir=..`） |
| 官网静态 | `/opt/xiaoan/server/portal` | `server/index.mjs:25` |
| 发版清单 | `/opt/xiaoan/server/releases.json` | `server/index.mjs:27` |
| APK 目录 | `/opt/xiaoan/releases` | `server/index.mjs:26` |
| 数据库 | `/opt/xiaoan/server/data/xingce.sqlite`（WAL） | `server/index.mjs:1268` |
| 理论包来源 | `packages/core/dist` 的 `POLITICAL_THEORY_CARDS` 常量 | `server/index.mjs:9, 1821-1823` |

### 三条决定顺序的机制事实

1. **`/app/` 的 `index.html` 是 `no-cache`，`/assets/*` 是 `immutable` 一年**（`server/index.mjs:2461-2466`）。所以替换 `dist` 后，Web 用户下次打开就是新前端；`serveStaticFile` 每次请求读盘，**改静态文件不需要重启服务**。→ ① 可秒级回滚。
2. **理论包不在客户端落盘**：`TheoryPage.tsx:78` 只是 `useState(POLITICAL_THEORY_CARDS)`，每次进页面 `handleSyncPack`（`:122`）用 `cache:"no-store"` 重拉；校验不过就整包拒收、继续用内置（`:102`）。→ ② 出错**不会污染用户设备**，而是"服务端错多久，在线用户下次打开就错多久"。回滚 = 服务端文件还原。
3. **`/api/content/theory` 的卡片是启动时 import 的模块常量**。改内容必须 `npm run build:core` + 拷 `dist` + **`systemctl restart xiaoan.service`**；不重启不生效。→ ② 必然带一次短暂重启（约 0.3 秒），这就是它比 ① 重的原因。

---

## 2 监控探活方案（可与 v0.0.7 解耦，先上线）

### 2.1 已交付文件（只落盘，未安装）

| 文件 | 作用 |
|---|---|
| `deploy/healthcheck.sh` | 探活主脚本：oneshot，跑完即退 |
| `deploy/xiaoan-healthcheck.service` | systemd oneshot 单元 |
| `deploy/xiaoan-healthcheck.timer` | 每 5 分钟触发 |
| `scripts/check-cert-expiry.sh` | TLS 证书剩余天数检查（< 30 天告警），由 `healthcheck.sh` 调用 |

已本地验证：`bash -n` 语法通过、**行尾为 LF**（CRLF 对 0 处）；失败路径（连续 1 次不告警、第 2 次才告警一次、`fails`/`alerted` 状态正确、退出码 1）、成功路径与恢复通知（`alerted=0` 归零、退出码 0）均实跑通过。

### 2.2 判定口径

| 判定 | 条件 | 处理 |
|---|---|---|
| 健康 | HTTP 200 且响应体含 `"ok":true` | 清计数 |
| 宕机告警 | 连续 2 次不健康（约 10 分钟） | 只发 1 次，恢复后再发 1 次 |
| 警告（不告警） | `"apkReady":false` 或 `"releaseMismatch":true`，或 TLS 证书剩余 < 30 天 | 只写日志：服务活着但发版通道/证书需要处理 |

为什么这样切：探活走 `https://kaogong.art/api/health` 会穿过 **nginx + 证书 + Node + SQLite**（该接口里有 `store.count()` 真实读库），一次请求覆盖整条链路；把 `apkReady`/`releaseMismatch` 降级为警告，是因为部署窗口内它们短暂为 false 属正常，不该半夜叫醒人。

### 2.3 资源占用（对照 4C / 3.6G / 已用 2G）

- 常驻进程：**0**（`Type=oneshot`）。
- 单次峰值：bash + curl 约 **5–8 MB**，持续 0.2–8 秒，每 5 分钟一次 → 平均占用可忽略。
- 证书检查：每次探活多一次 TLS 握手（`openssl s_client`，约 50–200 ms），不额外常驻内存。
- 状态文件：2 个小文件（各 1 字节），位于 systemd 自动创建的 `/var/lib/xiaoan-healthcheck`。
- 新增依赖：**0**（只用系统 curl + bash）。

### 2.4 必须知道的一个盲点（这也是为什么不能只做本机脚本）

本机脚本只能发现"**服务挂了但机器还活着**"。如果整机宕机、磁盘满、网络断，**脚本自己也不会跑**，于是它一声不响——恰恰是最严重的那种故障。

所以按故障面拆成两层，陈陈按需选：

| 方案 | 能发现 | 成本 | 代价 |
|---|---|---|---|
| A 本机 systemd timer（已交付） | 服务/DB/nginx 单点故障；能看 `apkReady`、`releaseMismatch` | 0 元、0 依赖、10 分钟接入 | 整机失联时静默 |
| B 云厂商站点拨测（外部探针） | **整机失联**、域名/证书异常 | 通常有免费额度，零服务器资源 | 只能判断 HTTP 200，看不到发版字段 |
| A+B 叠加 | 两层都覆盖 | 仍近 0 元 | A 的告警可能与 B 重复，需接受偶尔两条 |

我的建议是 **A+B**，因为两者漏掉的故障面不重叠；只做 A 会漏掉最严重的一类。但这属于选型，**不替陈陈定**。

### 2.5 通知渠道（给候选，不替你选）

| 渠道 | 接入成本 | 手机可达性 | 备注 |
|---|---|---|---|
| 企业微信群机器人 | 建群 → 复制 webhook，5 分钟 | 好（微信内） | 脚本内置 `ALERT_WEBHOOK_KIND=wecom`，**首选**；只有自己也要拉一个人进群才不别扭 |
| 飞书群机器人 | 同上 | 好（飞书 App） | 内置 `feishu` |
| Server酱 / 同类推送 | 注册取 key，10 分钟 | 好（个人微信） | 需改 3 行（其 API 用 query 参数），或直接用 `raw` 模式 |
| 邮件 SMTP | 服务器要装 MTA | 差（易进垃圾箱） | **不推荐**：为发一条"服务挂了"引入 MTA 是新依赖 |
| 云监控自带告警（微信/短信） | 控制台勾选 | 好 | 走方案 B 时免费自带，可与 A 共用同一渠道 |

接入方式（不写死任何人）：

```bash
# /etc/xiaoan-healthcheck.env （root 600；systemd 以 root 读取后注入进程，故 600 也能被 ubuntu 服务读到）
ALERT_WEBHOOK_URL="<你选定的 webhook 地址>"
ALERT_WEBHOOK_KIND="wecom"   # wecom | feishu | raw
# FAIL_THRESHOLD=2           # 连续几次才告警，默认 2
```

留空 `ALERT_WEBHOOK_URL` 时脚本**只写日志不发送**，所以可以先装、后配渠道，不会报错。

### 2.6 上线步骤与验证（授权后执行）

```bash
sudo install -m 755 /opt/xiaoan/deploy/healthcheck.sh /opt/xiaoan/deploy/healthcheck.sh
sudo install -m 644 /opt/xiaoan/deploy/xiaoan-healthcheck.service /etc/systemd/system/
sudo install -m 644 /opt/xiaoan/deploy/xiaoan-healthcheck.timer   /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl start xiaoan-healthcheck.service      # 先手动跑一次看日志
journalctl -u xiaoan-healthcheck -n 30 --no-pager   # 应出现「正常 apkReady=1 releaseMismatch=0」
sudo systemctl enable --now xiaoan-healthcheck.timer
systemctl list-timers | grep xiaoan-healthcheck     # 确认 NEXT 有值
```

回滚：`sudo systemctl disable --now xiaoan-healthcheck.timer` 即彻底停止；删掉两个 unit 文件、`daemon-reload` 后无任何残留。脚本不改任何线上数据。

---

## 3 部署前门禁（本地跑，不碰生产）

```powershell
# 工作目录：D:\AI\Gemini\小岸\行测小助手
npm run build:core                              # 改 core 后必跑
node --test packages/core/tests/core.test.mjs   # 当前预期：红（见下）
node --test server/server.test.mjs
npm run build:web
```

**当前已知红灯（必须先修）**：

| 位置 | 现状 | 冲突 |
|---|---|---|
| `packages/core/src/theory.ts:3` | `THEORY_PACK_VERSION = '2026.12.w4'`，25 篇卡片 | — |
| `packages/core/tests/core.test.mjs:443` | 断言 `'2026.12.w3'`，且断言 `POLITICAL_THEORY_CARDS.length === 22` | 与上一行直接冲突 |

→ 这两条不改成新版本号与新篇数，`core.test.mjs` 不可能绿；而硬约束要求"改完必须跑测试"。**这是 ① 之前的第一件事，不是部署步骤。**

**部署前记录基线**（部署后要对比，否则无法证明"确实生效"）：

```bash
curl -s https://kaogong.art/app/ | grep -oE 'index-[A-Za-z0-9_-]+\.js'   # 记下入口 hash
curl -s https://kaogong.art/api/content/theory | head -c 300              # 记下 version 与 count
curl -s https://kaogong.art/api/health                                     # 记下 theoryPackVersion / apkReady
```

---

## 4 部署顺序预案

### 4.0 总览与回滚点

| 步 | 内容 | 改哪里 | 需要重启 | 影响面 | 回滚耗时 | 回滚动作 |
|---|---|---|---|---|---|---|
| ① | 云端理论包完整性校验（**纯前端**） | `apps/web/dist` | 否 | Web/在线版立即；APK 不受影响 | **≤ 30 秒** | 还原 `dist` 目录 |
| ② | 时政补卡 + 答案重排（**服务端侧内容**） | `packages/core/dist` | **是（约 0.3s）** | 所有在线客户端下次打开 | **≈ 1 分钟** | 还原 core dist + 重启 |
| ③ | 申论答案重排（**在 APK 里**） | `releases/` + `releases.json` | 否 | 只有更新到新 APK 的用户 | 下载入口分钟级；**已装用户不可逆** | 还原 APK + `latest` 回 0.0.6 |

### 4.1 步骤 ①：先上「云端理论包完整性校验」

**为什么必须排第一**：这是唯一一步"改坏了 30 秒能退回"的动作。它先把客户端对坏包的拦截能力铺到 Web 端，同时**不改动任何内容**（`/api/content/theory` 的 version 与 count 都应保持不变），所以这一步是纯降风险的。反过来说：如果在没有这一步的状态下先推 ②，一旦包有问题，你手上没有任何客户端侧的缓冲，只能靠服务端改回去——而服务端此刻正是"没有暂存、没有灰度、改一次全员生效"的通道。

**动作**（只替换静态产物）：

```bash
# 授权后，在服务器上执行。注意：不要加 --delete
# --delete 会删掉旧的 index-XXXX.js，已打开的旧页面再拉 chunk 就是 404
sudo rsync -a /tmp/xiaoan-web-dist/ /opt/xiaoan/apps/web/dist/
```

`rsync` 若未安装，用 `tar` 解包覆盖（同样不删除旧文件）：`sudo tar -xf /tmp/xiaoan-web-dist.tar -C /opt/xiaoan/apps/web/dist --no-same-owner`。

**验证**：

```bash
curl -s https://kaogong.art/app/ | grep -oE 'index-[A-Za-z0-9_-]+\.js'  # 必须与基线不同
curl -s https://kaogong.art/api/health                                       # 仍 200、ok:true
curl -s https://kaogong.art/api/content/theory | head -c 300                 # version/count 仍是旧值
# 浏览器硬刷 /app/ → 理论页能打开、卡片数不变、申论页正常
```

**回滚点**：`sudo rsync -a --delete /opt/xiaoan-web-dist.pre-v0.0.7/ /opt/xiaoan/apps/web/dist/`（或 `cp -a` 覆盖）。**无需重启**，30 秒内生效。

**决策点**：此处若 Web 端任何异常 → 直接回滚，**不要继续 ②**。

### 4.2 步骤 ②：再推「时政补卡 + 答案重排」

**为什么排在 ① 之后、且必须先备份**：这一步会让所有在线用户下一次打开就拿到新内容。理论包不落盘（§1 事实 2），所以"坏多久错多久"，回滚只能靠文件还原。此时 ① 已上线并验证，等于你有一个"已知良好"的基线可退。

**动作**：

```bash
# 1) 本地已 build:core（门禁里跑过），把 core dist 与 server 需要的文件送上去
sudo rsync -a packages/core/dist/            /opt/xiaoan/packages/core/dist/
sudo rsync -a server/ /opt/xiaoan/server/ --exclude data --exclude node_modules
# 2) 重启才能生效（模块常量在启动时加载）
sudo systemctl restart xiaoan.service
sudo systemctl is-active xiaoan.service          # active
journalctl -u xiaoan -n 50 --no-pager | grep -i mismatch   # 应无 releases.json 不一致告警
```

> ⚠️ `--exclude data` 不能省：本地 `server/data/` 是测试库，拷上去会覆盖生产数据（交接文档 §7.5）。

**验证**：

```bash
curl -s https://kaogong.art/api/health | grep -o '"theoryPackVersion":"[^"]*"'   # 应为新版本
curl -s https://kaogong.art/api/content/theory | head -c 300                       # count 应为 25
```
客户端侧：Web 打开理论页 → 看到新增时政卡；申论页 → 答案顺序正确、无空白。

**回滚点**：`sudo rsync -a /opt/xiaoan.bak-<s2>/packages/core/dist/ /opt/xiaoan/packages/core/dist/ && sudo systemctl restart xiaoan.service` → 内容回到旧包。**数据库不受影响**（补卡是代码常量，不写表），所以这一步回滚不需要碰 `xingce.sqlite`。

**部署窗口注意**：重启会造成 0.3 秒不可用。若探活 timer 已上线，先在窗口内 `sudo systemctl stop xiaoan-healthcheck.timer`，操作完再 `start` 并手动跑一次，避免误报。

### 4.3 步骤 ③：APK 发版（含申论答案重排）

**为什么必须最后**：它把 ① 的校验和申论重排一起打进包里；若先发 APK 再改服务端内容，APK 里的"预期答案"会和线上服务端的补卡版本错位，出问题时你不知道是包错了还是内容错了。

**动作**：

```bash
# 前置：preflight（签名 SHA-256 固定值 / versionCode 递增 / 文件名与 releases.json 一致 / highlights+history 已写）
# 再执行发布：deploy/publish-apk.sh <apk>
```

> ✅ `deploy/publish-apk.sh` 已改为**原子替换 + 保留最近 KEEP 个 APK**（默认 5，**含本次新包**，即新包 + 4 个历史包），不再 `rm` 全部 APK。发布前会校验：`version.json` / `server/releases.json` / APK 实测的 `version` 与 `versionCode` 三者一致；`releases.json` 的 `filename`（中文落盘名）与 `downloadName`（ASCII 下载名）指向**同一个物理文件**；同名旧包内容不同则默认**拒发**（保住回滚源，确需覆盖设 `FORCE_REPLACE=1`）。被清掉的历史包连同它的 sidecar 一起删，APK 已不存在的孤儿 sidecar 也会回收。
>
> ⚠️ 仍然建议在 ③ 之前留一份 `/opt/xiaoan-releases.pre-v0.0.7/`：脚本只保留 3 个，更早的包（含 0.0.4）会被清理；而"已装用户无法降级"这条不可逆风险没有变。

**验证**：`curl -s https://kaogong.art/api/release` → `versionCode=17`、`sha256` 与本地包一致、`forceUpdate=false`；`curl -sI https://kaogong.art/download/apk` → 200 且 `Content-Length` 等于本地文件大小；**真机覆盖安装一次**（0.0.6 → 0.0.7），确认本地学习记录仍在、更新弹窗正常。

> `/api/release` 默认走 SHA 缓存（按 `size`+`mtime`+`ctime` 作键，换包后 ctime 必变、立刻换新哈希），所以它不会被 5MB APK 的反复哈希拖慢。要强制重算对账（只在怀疑缓存异常时用）：
>
> ```bash
> curl -s -H "X-Admin-Token: $ADMIN_TOKEN" 'https://kaogong.art/api/release?reconcile=1'
> ```
>
> 不带管理凭据的 `?reconcile=1` 一律 403。对账结果应与 `sha256sum <本地包>` 完全一致。

**回滚点**：还原 `releases/` + 把 `releases.json` 的 `latest` 改回 0.0.6 → `/api/release` 立刻回旧版，新装用户拿到旧包。**但已装 17 的用户无法降级**（Android 同包名低 versionCode 不允许覆盖安装）——这是全流程唯一不可逆的一步，所以它前面的 preflight 和真机验证不能省。

### 4.4 ② 的门禁：包本身必须合法（不依赖 ① 的保护）

因为 0.0.6 客户端没有校验（§0 盲点），② 的安全性只能靠"发之前先验包"。本地 dist 已含新数据（实测 `w4` / 25 篇），跑一次结构核对：

```powershell
cd D:\AI\Gemini\小岸\行测小助手\packages\core
node --input-type=module -e "import('./dist/esm/index.js').then(m=>{const c=m.POLITICAL_THEORY_CARDS;console.log('version='+m.THEORY_PACK_VERSION+' count='+c.length);const bad=c.filter(x=>!x.id||!x.title||!x.originalQuote||!x.plainExplain||!x.keyDistinction||!Array.isArray(x.quizzes)||!x.quizzes.length);console.log('bad_cards='+bad.length);console.log('dup_ids='+(c.length-new Set(c.map(x=>x.id)).size))})"
```

期望：`count=25`、`bad_cards=0`、`dup_ids=0`。任一项不符 → **不要执行 ②**。

（说明：这是服务端侧门禁，规则与前端 `apps/web/src/utils/theoryPackValidation.ts` 手工对齐；若技术负责人愿意把校验函数下沉到 `packages/core`，两边就能共用一份、彻底消除漂移。本轮不动代码。）

### 4.5 中断容错

| 停在 | 状态 | 处置 |
|---|---|---|
| 只做完 ① | 安全：Web 已有校验，内容未变 | 可长期停留，不必赶 ② |
| ① ② 完成、③ 未发 | 可用但最需盯：APK 用户有新内容、无校验 | 建议 48 小时内发 ③，或直接回滚 ② |
| 想跳过 ① 直接 ② | 不做 | 没有秒级回退基线的全量内容推送 |

---

## 5 备份清单

### 5.1 现状

| 备份 | 类型 | 缺什么 |
|---|---|---|
| `/opt/xiaoan.bak-20261204-144039` | 0.0.6 部署前整站 | 无数据库独立快照 |
| `/opt/xiaoan.bak-20261204-151747` | 后台改造前整站 | 同上 |

两份都是"**改动前**"类型，没有一份是"**改动后、已验证良好**"类型。这是个小缺口：出事故时你只能退回上一个旧版本，没有"退回到今天上午那个确认好用的状态"这个选项。

更关键的是：**目前没有任何定时备份**，数据库也没有独立快照，且现有备份都与站点同盘（盘坏则一起没）。`server/backup.mjs` + `xiaoan-backup.timer` 补的就是这一块，见 §6。

### 5.2 这一版应新增（按执行顺序）

| # | 时机 | 建议路径 | 用途 |
|---|---|---|---|
| 1 | ① 之前 | `/opt/xiaoan.bak-<TS>-pre-v0.0.7-s1` | ① 的整站回滚点 |
| 2 | ① 之前 | `/opt/xiaoan-web-dist.pre-v0.0.7`（目录，不打包） | ① 的**秒级**回滚点，比解 tar 快 |
| 3 | ① 验证通过、② 之前 | `/opt/xiaoan.bak-<TS>-pre-v0.0.7-s2` | **② 的唯一回滚点**，且是"已验证良好"状态 |
| 4 | ② 之前 | `/opt/xiaoan-backups/xingce-<TS>-pre-s2.sqlite` | 数据库独立快照（② 不写库，但兜住窗口内的正常写入） |
| 5 | ③ 之前 | `/opt/xiaoan-releases.pre-v0.0.7/`（目录副本） | 保险：publish 只保留 3 个 APK（含新包），更早的包会被清理 |
| 6 | ③ 之前 | `/opt/xiaoan-backups/xingce-<TS>-pre-apk.sqlite` | 发版窗口内的数据保险 |

`<TS>` 格式 `YYYYMMDD-HHMMSS`（北京时间），与现有两份同构。

**命名理由**：前缀沿用 `/opt/xiaoan.bak-<YYYYMMDD>-<HHMMSS>`（现有两份就是这个形状，将来写脚本按 glob 清理不会漏），后缀 `-pre-v0.0.7-s1/s2` 补语义——现有两份没有语义，一个月后没人分得清哪份是干嘛的。

**如果只允许新增一份**：加 **#3 `-pre-v0.0.7-s2`**。理由：① 的回滚点可以退化成 #2 那个目录副本（① 只动 `dist`，成本几乎为零），而 ② 是"推全量内容 + 必须重启"，没有 #3 就等于没有退路。

### 5.3 怎么做（不要用 cp 拷 sqlite）

```bash
TS=$(date +%Y%m%d-%H%M%S)

# 1) 整站备份（排除数据库目录，避免 tar 到一半 WAL 还在写）
sudo tar -czf /opt/xiaoan.bak-$TS-pre-v0.0.7-s1.tar.gz \
     -C /opt --exclude=xiaoan/server/data --exclude=xiaoan/apps/web/node_modules xiaoan

# 2) 数据库一致性快照（VACUUM INTO 是原子快照；WAL 模型下 cp/rsync 热拷可能拿到半写状态）
sudo mkdir -p /opt/xiaoan-backups
sudo node --input-type=module -e "
  import { DatabaseSync } from 'node:sqlite';
  const db = new DatabaseSync('/opt/xiaoan/server/data/xingce.sqlite');
  db.exec(\"VACUUM INTO '/opt/xiaoan-backups/xingce-$TS-pre-s2.sqlite'\");
  console.log('integrity_check=' + db.prepare('PRAGMA integrity_check').get().integrity_check);
"

# 3) 校验备份真的可读（不做这步等于没备份）
sudo tar -tzf /opt/xiaoan.bak-$TS-pre-v0.0.7-s1.tar.gz | grep -E 'server/index.mjs|apps/web/dist/index.html|server/releases.json'
sudo du -sh /opt/xiaoan.bak-*.tar.gz /opt/xiaoan-backups/

# 4) 权限收紧：备份里有 scrypt 密码哈希和同步档案
sudo chmod 600 /opt/xiaoan.bak-$TS-pre-v0.0.7-s1.tar.gz /opt/xiaoan-backups/*.sqlite
```

> 说明：`$TS` 由外层 shell 展开后写进 SQL 字符串（JS 里的单引号不影响 shell 展开），所以不需要 `export`。日常与部署前备份已固化为 `server/backup.mjs`（含完整性校验与保留策略），见 §6；上面这段只作为手工兜底。

### 5.4 保留与异地

| 项 | 建议 |
|---|---|
| 保留 | 整站备份保留最近 3 次；`-pre-v0.0.7-*` 这类"版本边界"备份**永久保留**（每份几十 MB 量级，先 `du -sh` 实测再定） |
| 磁盘 | 当前 59G 用 26G（46%），新增 3–6 份不构成压力；先量后定，别猜 |
| 异地 | **备份和站点在同一块盘上，盘坏则一起没**。至少把 `-pre-v0.0.7-s2` 那份拉回本地（`scp` 一条命令）；是否上传云存储由陈陈定（涉及数据存放位置） |

---

## 6 备份与恢复演练

### 6.1 已交付文件（只落盘，未安装）

| 文件 | 作用 |
|---|---|
| `server/backup.mjs` | 备份主程序：`VACUUM INTO` 一致性快照 + `integrity_check` + 四张核心表存在性校验 + 日备保留策略（日备 `xingce-daily-*` 参与清理，`--tag` 备份永久保留） |
| `deploy/xiaoan-backup.service` | systemd oneshot 单元（`User=ubuntu`、`WorkingDirectory=/opt/xiaoan`） |
| `deploy/xiaoan-backup.timer` | 每日 04:17 触发，`Persistent=true`（关机错过会补跑） |
| `scripts/check-cert-expiry.sh` | TLS 证书剩余天数检查，< 30 天告警；`healthcheck.sh` 已接入为「警告」档 |

### 6.2 为什么必须用 VACUUM INTO（不能 cp/rsync 热拷）

生产库是 **WAL 模式**：已提交的事务可能还在 `xingce.sqlite-wal` 里，直接 `cp xingce.sqlite` 只拷主库文件，会拿到**缺最近写入**甚至**半写**的快照，而且恢复时很难发现。`VACUUM INTO` 让 SQLite 按读事务取一致视图、写进一个全新文件，是单文件快照的正确做法（源库只读，不会被修改）。

### 6.3 手动跑一次（部署前必做）

```bash
# 每日备份：默认目录 /opt/xiaoan-backups，日备写成 xingce-daily-<TS>.sqlite，保留最近 7 份
sudo -u ubuntu /usr/local/bin/node --experimental-sqlite /opt/xiaoan/server/backup.mjs

# 部署前备份：写成 xingce-predeploy-<TS>.sqlite，永久保留，不参与清理
#   --tag 只允许字母/数字/下划线/短横线，且不能是纯数字、不能是 daily
#   （旧命名把 tag 接在时间戳后面，--tag 2 会被日备清理误删，已改）
sudo -u ubuntu /usr/local/bin/node --experimental-sqlite /opt/xiaoan/server/backup.mjs --tag predeploy

echo $?          # 0 才算成功；非 0 见 6.6
ls -l /opt/xiaoan-backups/
```

预期日志（两行关键信息）：

```text
[xiaoan-backup] 备份完成：/opt/xiaoan-backups/xingce-daily-20261205-041700.sqlite（148.3 KB）
[xiaoan-backup] 校验通过：integrity_check=ok 四表齐全 users=12 sync_profiles=9 invite_codes=3 user_sessions=12
```

> 行数不再做「源库 == 快照」的强相等（`VACUUM INTO` 不能跑在事务里，两次读之间必然有并发写窗口，会误报 exit 5 并跳过清理）。现在硬判据是：`integrity_check=ok` + 四张核心表都在快照里 + 四表合计 > 0；单表为 0 只是提示（`invite_codes` 用完、`user_sessions` 全员登出都是合法状态）。若日志出现「快照与基线行数不同」，那是并发写入的正常提示，不是失败。

> Node 22 的 `node:sqlite` 是实验特性，启动会打印一行 `ExperimentalWarning`，**属正常**，不要当失败。若报 `ERR_UNKNOWN_BUILTIN_MODULE`，就是漏了 `--experimental-sqlite`。

### 6.4 安装 timer（授权后执行）

前提：`server/backup.mjs`、`scripts/check-cert-expiry.sh` 已随仓库同步到 `/opt/xiaoan`（证书脚本由 `healthcheck.sh` 以 `bash` 调用，不依赖执行位）。

```bash
sudo install -m 644 /opt/xiaoan/deploy/xiaoan-backup.service /etc/systemd/system/
sudo install -m 644 /opt/xiaoan/deploy/xiaoan-backup.timer   /etc/systemd/system/
sudo systemctl daemon-reload

# 先手动跑一次，确认能出「备份完成 / 校验通过」
sudo systemctl start xiaoan-backup.service
journalctl -u xiaoan-backup -n 30 --no-pager

sudo systemctl enable --now xiaoan-backup.timer
systemctl list-timers | grep xiaoan-backup     # NEXT 应是次日 04:17
timedatectl                                    # 确认时区是 Asia/Shanghai，否则 04:17 不是你要的 04:17
```

回滚：`sudo systemctl disable --now xiaoan-backup.timer`，删掉两个 unit 后 `daemon-reload`。已生成的备份文件不受影响，脚本对源库只读。

### 6.5 恢复演练（每季度至少一次）

目的：证明「备份真的能恢复」，而不只是「文件存在」。**全程在临时目录做，绝不覆盖生产库。**

```bash
TS=20261205-041700        # 换成 ls /opt/xiaoan-backups 里的真实文件名（去掉 .sqlite；日备形如 xingce-daily-$TS）
sudo mkdir -p /tmp/xiaoan-restore && sudo chown ubuntu:ubuntu /tmp/xiaoan-restore

# 1) 用备份另起一个库（不要动 /opt/xiaoan/server/data/xingce.sqlite）
cp /opt/xiaoan-backups/xingce-daily-$TS.sqlite /tmp/xiaoan-restore/restore.sqlite

# 2) 完整性检查
sqlite3 /tmp/xiaoan-restore/restore.sqlite 'PRAGMA integrity_check;'     # 期望 ok

# 3) 数行：与备份日志里的四个数字逐一对比，必须一致
sqlite3 /tmp/xiaoan-restore/restore.sqlite \
  "SELECT 'users', COUNT(*) FROM users
   UNION ALL SELECT 'sync_profiles', COUNT(*) FROM sync_profiles
   UNION ALL SELECT 'invite_codes', COUNT(*) FROM invite_codes
   UNION ALL SELECT 'user_sessions', COUNT(*) FROM user_sessions;"

# 4) 实读一条业务数据（能读出行才算真的可用）
sqlite3 /tmp/xiaoan-restore/restore.sqlite "SELECT sync_key, length(payload_json) FROM sync_profiles LIMIT 3;"

# 5) 清理
rm -rf /tmp/xiaoan-restore
```

服务器没装 `sqlite3` 时：`sudo apt-get install -y sqlite3`（只是只读客户端，不引入运行时依赖）；也可以用 `node --experimental-sqlite` 执行同样的 `SELECT COUNT(*)`。

**真恢复**（仅当生产库损坏、陈陈明确授权后执行）：

```bash
TS=20261205-041700        # 与上面演练用的同一份快照
sudo systemctl stop xiaoan.service
sudo cp -a /opt/xiaoan/server/data/xingce.sqlite /opt/xiaoan/server/data/xingce.sqlite.broken-$(date +%Y%m%d-%H%M%S)
sudo install -m 600 -o ubuntu -g ubuntu /opt/xiaoan-backups/xingce-daily-$TS.sqlite /opt/xiaoan/server/data/xingce.sqlite
sudo rm -f /opt/xiaoan/server/data/xingce.sqlite-wal /opt/xiaoan/server/data/xingce.sqlite-shm
sudo systemctl start xiaoan.service
curl -s https://kaogong.art/api/health
```

> `-wal` / `-shm` 必须删：它们是旧库的日志，留着会和新库文件对不上。恢复前先停服务，恢复后再启动，避免进程持有旧文件句柄。

### 6.6 退出码与故障处置

| 退出码 | 含义 | 处置 |
|---|---|---|
| 0 | 成功 | — |
| 1 | 未预期异常 / 当前 Node 加载不了 `node:sqlite` | 查 `node --version`，确认 unit 带 `--experimental-sqlite` |
| 2 | 参数错误 | 看日志里的用法提示 |
| 3 | 源库不可读（不存在/无权限/不是 SQLite 文件） | 查 `/opt/xiaoan/server/data/xingce.sqlite` 的属主与权限 |
| 4 | 快照失败（目录不可写、磁盘满、目标已存在） | `df -h /opt`，查 `/opt/xiaoan-backups` 属主 |
| 5 | 校验失败（`integrity_check` 未通过 / 快照缺少核心表 / 四表全 0 行） | **先保留这份快照**，查磁盘/内存错误；「四表全 0 行」通常意味着 `--db` 指错了空库 |

### 6.7 保留策略与异地（必须知道）

- 日备：`/opt/xiaoan-backups/xingce-daily-YYYYMMDD-HHMMSS.sqlite`（同秒重跑追加 `-2`），保留最近 **7** 份（约一周）。
- 标签备份：`/opt/xiaoan-backups/xingce-<tag>-YYYYMMDD-HHMMSS.sqlite`（如 `xingce-predeploy-20261205-041700.sqlite`），**永久保留**，脚本只清理 `xingce-daily-*`。
- 命名为什么这么定：旧命名是 `xingce-<时间戳>-<tag>.sqlite`，`--tag 2` 会产出 `xingce-<TS>-2.sqlite`，和"同秒重跑追加 `-2`"的日备完全同形，于是标签备份会被日备清理误删。现在日备固定带 `daily` 段、标签备份带 `<tag>` 段，两者互不重叠；`--tag` 也拒绝纯数字与 `daily`。
- 迁移：旧命名 `xingce-<时间戳>.sqlite` 的历史日备**不会**被新清理规则匹配（新规则只删 `xingce-daily-*`），确认不再需要后手工删；这正是「宁可留着也不误删」的取舍。
- 权限：目录 `700`、文件 `600`（库里含 scrypt 密码哈希与同步档案）。
- ⚠️ **备份必须与站点不同盘，或每天拉回本地**：`/opt/xiaoan-backups` 与 `/opt/xiaoan` 在同一块盘上，盘坏/整机丢失时**站点和备份一起没**。最低要求是每天把最新一份 `scp` 回本地；有对象存储再传一份（数据存放位置由陈陈定）。

---

## 7 明确不做

- 不在部署窗口用 `cp` / `rsync` 热拷 `xingce.sqlite`（WAL 下可能不一致）。
- 不用 `rsync --delete` 覆盖 `apps/web/dist`（会删旧 chunk，已打开的页面 404）。
- 不在 ① 之前构建 APK（那样包里没有校验，等于把 ① 白做）。
- 不在同一窗口顺手改 `releases.json` 之外的东西（一次只验证一件事）。
- 不在 ③ 之前删 `releases/` 里的旧包。

---

## 7.5 发版 preflight（v0.0.8 起，每条都对应一次真实踩坑）

**本地（发包前）**

1. **`npm test` 全绿**。门禁 121 条（core 110 + server 11），开头会跑 `version:check`。
2. **`npm run test:server:node22` 通过**。生产是 Node v22.23.3，本地可能是 v24；这条用 `npx -y node@22.23.3` 跑服务端测试。**首次会下载约 50 MB 二进制，离线环境直接失败**——发版前先预热一次。
   ⚠️ 它必须接在 `build:core` 之后（脚本已写好）。单独裸跑会报「找不到 `packages/core/dist/esm/...`」，那是**构建缺失不是测试失败**，容易被误读成 Node 22 不兼容。
3. **三处版本一致**：`version.json` 的 `versionCode` == `releases.json.latest.versionCode` == **APK 真实 versionCode**（用 `aapt2 dump badging <apk>` 读，不要信文件名——文件名会撒谎）。
4. **`mirrorDownloadUrl` 指向的 GitHub Release 真实存在**。v0.0.6 就因为从没创建过 Release，镜像一直是死链，而客户端真的会拿它当备源重试。
5. **脚本执行位**：从 Windows 打包上传的 `.sh` 会丢 exec 位（`sudo <path>` 报 `command not found`）。本轮踩了两次（`healthcheck.sh`、`publish-apk.sh`）。上传后 `chmod 755`。
6. **行尾必须是 LF**。Windows 编辑器写成 CRLF 后，Linux 上 bash 会报 `bad interpreter` 或命令名带 `\r`。上传前检查：`grep -c $'\r' <file>` 应为 0。
7. **tar 包不含 `server/data`**。本地的 `server/data/` 是测试库，拷上去会覆盖生产数据。打包后 `tar -tzf` 确认一遍。
8. **体积守卫**：`npm run build:web` 的 `check:bundle` 通过。当前首屏 249,304 B / 上限 252,036 B，**余量只有 2,732 B**；注意懒加载分块不计入守卫，新功能走懒加载不会被拦。

**服务端（发布后）**

9. **`/api/release`**：`versionCode` 是新值、`sha256` 与本地包一致、`forceUpdate=false`、`apkReady=true`。
10. **`/api/health`**：`releaseMismatch=false`、`storageEngine=sqlite`（翻成 json 是「数据看起来被清空」级事故，探活会单独告警）。
11. **`/download/apk`**：HTTP 200 且 `Content-Length` 等于本地文件大小。

**更新日志必须写的一句**：**「APK 需更新到 x.y.z 才能看到新题」**。Web 打开即最新，未更新的 APK 停在旧内容——同一个版本号下 Web 和 APK 看到的题量不同，这是三处口径之外的第四处，**无法自动化，只能人工勾**。

---

## 8 授权边界

以下动作全部需要陈陈逐条明确授权，本文件只描述不执行：部署 ①②③、`systemctl restart`、写 `/opt` 任何路径、安装 healthcheck / backup timer、改 `/etc/xiaoan-healthcheck.env`、执行恢复演练或真恢复、`VACUUM INTO` 到服务器磁盘。
