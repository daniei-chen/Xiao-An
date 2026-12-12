# 小岸 v0.8.0 发布说明（versionCode 48）

> 发布日期：2026-12-12
> 下载通道：官网 `https://kaogong.art/download` · GitHub Release `v0.8.0`
> 签名校验：沿用统一证书（SHA-256 `029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`），支持旧版无卸载覆盖升级、保留全部本地存档。

---

## 核心升级亮点

1. **考前阶段自适应教练 × 每日 3 步处方 × 错题脱敏闭环（`v080CoachEngine`）**：
   - 依据距离考试天数自动判定「基础期 / 强化期 / 冲刺期」三阶段策略，FSRS 雷达顶置每日 3 步动态处方，桌面抢救小组件同步显示备考阶段标签。
   - 错题升级「红牌 / 黄牌 / 脱敏 / 归档」四态演化：连续答对 **3 次** 触发脱敏，红牌错题需填写 `>= 6` 字考场防坑记忆锚方能解锁重刷，并支持一键或自动生成私人记忆草稿卡。
2. **高阶肌肉微专练 × 打乱选项防位置记忆 × 全站搜索 13,489 条**：
   - 新增四大高阶肌肉专练：言语「一词一串考法链」（`WordExamChainView`）、资料分析「三步速算串联」（`DataThreeStepRunner`，**30 题**）、图形推理「孪生母题对比分支」（`GraphicTwinBranchView`，**24 题**）、申论「高光句规范词转译」（`ShenlunHighlightTranslateView`，**30 题**）。
   - 接入 `shuffleDrillOptions` 运行时选项洗牌并并入「3 分钟碎片混刷」与对症推荐池；离线全站搜索扩至 **13,489 条**。
3. **单手触控抽屉 × 三场景护眼模式 × 外部笔记四格式批量导入**：
   - 新增移动端手势抽屉 `<BottomSheet />`，统一收纳复盘次级筛选、自动草稿卡审核、实验室批量导入与言语/申论分类切换，全面消除 390px 窄屏横向溢出。
   - 学习偏好新增「护眼暖纸色主题（`warmPaper`）」与「通勤单手拇指模式（`oneHandMode`）」，离线电台新增「睡前极简 OLED 纯黑模式（`bedtimeAudioMode`）」。
   - 私人记忆卡库支持 `fenbi`（粉笔）/ `weread`（微信读书）/ `anki` / `auto` 通用笔记四格式批量解析导入。
4. **全栈模块化重构 × 体积守护 × Android 原生升级器解耦**：
   - 服务端 `server/index.mjs` 拆出 `server/lib/{cryptoAuth,httpHelpers,releaseHelpers}.mjs`，前端样式拆出 `print.css` / `flashcard.css` / `v080-ui.css`，Vite 增设 `data-v080-coach` 与 `data-v080-drills` 懒分包（零循环警告），Android `MainActivity.java` 抽离 `NativeApkUpdaterHelper.java`（-522 行）并升级桌面小组件阶段标签。

---

## 安装包与工程校验摘要

- **APK 文件名**：`xiaoan-v0.8.0.apk`（内部产物 `小岸-v0.8.0.apk`）
- **APK 大小**：`12,808,747 B`（`12.2 MB`）
- **APK SHA-256**：`0539b1b5e92265fe275730ad5dcc0e7a600ebf06a3e3e3ac64bf14e146f81c8e`
- **Android 签名 SHA-256**：`029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b`
- **离线资源清单**：`124` 项静态资源 / `30,001,382 B`（`28.61 MB`），首屏 5 文件 gzip `168,607 B`
- **门禁校验**：`npm test` **358/358** · `npm run test:server:node22` **33/33** · 无头 Chrome E2E **24 路径**零异常零溢出通过（注：本轮构建机未连接物理真机或在线模拟器，`adb devices` 为空）

> APK 需更新到 0.8.0 才能获得 Android 原生升级器与桌面抢救小组件阶段标签等客户端更新；网页版打开即可使用。
