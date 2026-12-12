## 「小岸」v1.0.1 · 稳定性与安全加固版（选项无偏置洗牌 × 同步与迁移修复 × 拆包瘦身 × Android 15 合规）

> 公考这一路，小岸陪着你。`v1.0.1`（`versionCode 51`）是面向真实长期备考用户的 P0 专项稳定性与安全加固版本，沿用同一 Android 签名证书可直接覆盖升级（保留全部本机刷题、错题、记忆卡与专注记录）。

### 核心升级与修复

1. **全局选项无偏置洗牌 × 清除位置剧透**
   - `shuffleDrillOptions` 支持随选项同步重排 `optionAudit`（逐项判据），接入言语、资料、判断、常识、理论、数量、申论及创世纪实验室全部随机队列。
   - `buildReflexSprintPool` 改用已洗牌样本直接组装，`60s` 条件反射极限冲刺彻底告别同批重复题。
   - 清理申论小标题、政经讲义随堂测及高频微专练中 30 余道题的「A/B/C 项」「第一/二/三项」解析剧透。

2. **FSRS 键值大一统 × 云同步墓碑与迁移修复**
   - 统一私人记忆卡 FSRS 键为 `custom_card:<id>` 并向后兼容旧键名自动折叠；修复旧版导入迁移 `migratePayload` 漏保留 `fsrsStates` 与 `customClozeNotes` 的缺陷。
   - 错题新增统一写入上限保护并接入 `scheduleFsrsCardPro` 犹豫评级；补齐模考 `mockExam` 与自定义成语 `customIdiom` 删除墓碑，`unknownTop` 增加原型污染与体积/键数上限守卫。

3. **架构拆包瘦身 × SW 增量升级 × 计时器解耦**
   - `packages/core` 新增子路径导出并替换全站 12 处动态整包导入，新增打包脚本门禁彻底杜绝全量包进入首屏。
   - `sw.js` 取消安装抢占并增量迁移未变更哈希资源；外部化 `useFocusTimer` 订阅，移除每秒高频写入，消除专注中后台每秒重渲染整页导致的卡顿。

4. **暖纸/OLED 主题适配 × 键盘与返回栈收口 × Android 15 合规**
   - 新增动态 `--card-bg` 变量适配暖纸（`#fffcf3`）与纯黑 OLED（`#0b0b0d`）；修复根返回栈 LIFO 逆序与 `>` 全局指令面板 `ArrowDown/Up/Enter` 选定，补齐 8 处弹窗 `Esc` 关闭与 `aria-modal`。
   - 服务端禁用多人共用邀请码自助重置他人密码、加严每用户同步/改密/微信回调限流与脱敏、禁用小接口 gzip 压缩并添加优雅停机与 4MB 存储封顶。
   - Android 新增 24dp 纯白单色通知小图标 `ic_stat_xiaoan`，并将 `AudioControlService` 切换为合规 `mediaPlayback` 前台服务类型。

### 门禁与构建信息

- **全量单元测试 (`npm test`)**：**382 / 382** 通过（含 `v101-p0-guards.test.mjs` 与 `server.test.mjs`）
- **Node 22 兼容测试 (`npm run test:server:node22`)**：**39 / 39** 通过
- **端到端无头 Chrome E2E**：**34 条路径** 0 异常 0 报错通过
- **语料库校验 (`build-verbal-corpus --check`)**：通过（392 份试卷 / 2,012 题）
- **首屏资源与离线清单**：首屏 5 个文件 gzip **`178,013 B`（`173.8 KiB`）**（零 `esm-*.js` 整包回归），离线清单 **131 项 / `30,774,684 B`（`29.35 MB`）**，`cacheName` `xiaoan-web-assets-v1.0.1-51`
- **Android Release APK（同签名非调试包）**：
  - 文件：`xiaoan-v1.0.1.apk`（`versionCode 51`，`DEBUGGABLE_FLAG_COUNT=0`）
  - 大小：**`11,063,302 B`**
  - SHA-256：`ce445f8c6ebdf2550f070217b2fa5ed28e94d9ee8161fdb48a35c64afd80599b`
  - 签名证书 SHA-256：`029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`（沿用历代证书，可直接覆盖升级；本轮构建机 `adb devices` 无在线设备，未在真机/模拟器安装实测）
  - 提示：Android 端需更新至 `1.0.1` 才能获得原生 `mediaPlayback` 前台服务与 `ic_stat_xiaoan` 状态栏图标等完整客户端升级；网页版打开即用。
