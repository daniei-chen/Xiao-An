# 「小岸」v0.1.0（versionCode 40）五里程碑大版本收官发布说明

## 本版核心升级（Wave 5–6 · Android 原生深耕 + 云同步 v2 + 全维度 QA）

- **Android 原生 SQLite 持久化引擎（包 5.3）**：新增 `LearningStorageDbHelper`（WAL 模式 `xiaoan_learning_v1.db`），自动无损迁移 `xiaoan_learning_storage_v1` 历史数据并严格保留空值墓碑。
- **前台专注计时通知 & 音频焦点协调（包 5.1）**：新增 `FocusTimerService`（Android `specialUse` 低干扰常驻倒计时状态栏）与 `AudioFocusRequest` 协调，切屏背词与息屏不断记、白噪音播控更顺手。
- **桌面小组件与系统分享文本导入（包 5.2）**：新增 `2×1`「考期计数」与 `4×2`「FSRS 抢救清单」桌面小组件；任意 App 选中文字点击「分享 → 小岸」可一键收入自定义词条或送入申论格子纸工坊。
- **云同步 v2 时光机快照（包 5.4）**：服务端 `/api/account/sync/v2` 支持 `gzip` 双向压缩、9 分桶 SHA-256 增量校验、`/api/account/snapshots` 最多保留最近 5 份云端历史快照与 `/api/account/snapshots/restore` 带保护快照回滚（完全兼容 v1 接口）。
- **平板分屏效率快捷键 & 全维度 QA 收官（包 6.1 – 6.4）**：新增全局 `?` 快捷键说明面板（`Ctrl/Cmd+K` / `Alt+1~5` / `Alt+S` / `Esc`）与 `data-wide-tablet` 分屏标识；完成 10,000 次生成器 Fuzz、5,000 错题高压压测、无头 Chrome CDP 端到端验证及 Android 15 模拟器从 `v0.0.60` 覆盖安装实测。
- **安装包校验（沿用原签名）**：`11,894,690 B` · SHA-256 `200a8b382b669fc804efdf13ae722c11fcd08bc3218d7e15ff1fbca408abff89`

> **APK 需更新到 0.1.0 才能获得 Android 原生 SQLite 存档、前台专注计时通知、桌面 2×1/4×2 小组件、系统文本分享导入、云同步 v2 时光机快照与平板快捷键支持。网页版打开即可使用。**
