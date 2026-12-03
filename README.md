<div align="center">

<img src="docs/assets/hero-banner.svg" alt="小岸 Xiao-An — 公考这一路，小岸陪着你" width="100%" />

<br />

<img src="server/portal/assets/xiaoan-mascot.jpg" alt="小岸拟人化图标" width="104" style="border-radius: 26px;" />

<h1>小岸 · Xiao-An</h1>

<p><strong>公考这一路，小岸陪着你。</strong></p>

<p>
  一款面向国考 / 省考备考者的<strong>全科纯净学习助手</strong>，覆盖行测速算、百词斩式 686 高频成语、10 项思维提速训练与申论提分宝库（含安徽 A/B/C 三套卷），原生适配 <strong>Android 手机 / 平板</strong> 与 <strong>Web 在线版</strong>。
</p>

<p>
  <a href="https://kaogong.art"><img src="https://img.shields.io/badge/官方网站-kaogong.art-2563EB?style=for-the-badge&logo=googlechrome&logoColor=white" alt="官方网站" /></a>
  <a href="https://kaogong.art/app/"><img src="https://img.shields.io/badge/在线网页版-立即开刷-0EA5E9?style=for-the-badge&logo=react&logoColor=white" alt="在线网页版" /></a>
  <a href="https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.1"><img src="https://img.shields.io/badge/最新版本-v0.0.1-16A34A?style=for-the-badge&logo=android&logoColor=white" alt="最新版本 v0.0.1" /></a>
  <a href="https://kaogong.art/download"><img src="https://img.shields.io/badge/扫码下载-APK_直链-F59E0B?style=for-the-badge&logo=icloud&logoColor=white" alt="下载与更新" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/纯本地离线优先-零广告纯净版-38BDF8?style=flat-square" alt="离线纯净" />
  <img src="https://img.shields.io/badge/双端原生手感-Phone_%26_Tablet-6366F1?style=flat-square" alt="手机与平板双端" />
  <img src="https://img.shields.io/badge/启动自动检测更新-kaogong.art%2Fapi%2Frelease-10B981?style=flat-square" alt="自动更新检测" />
  <img src="https://img.shields.io/badge/Node.js-Zero_Runtime_Deps-339933?style=flat-square" alt="零依赖服务端" />
</p>

</div>

---

## 界面实拍预览

### 1. 液态玻璃多页官网 & 离线扫码发布中心

> 采用 iOS 26 / 澎湃 OS 质感**液态玻璃悬浮胶囊滑动指示导航栏**（支持点击弹性滑行与按住横向拖动切页），独立拆分为 **首页 / 试刷一题 / 下载更新 / 更新日志** 四页，零外链 CDN、本地生成嵌有「小岸」图标的 SVG 二维码。

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/preview-portal-hero.png" alt="小岸官网首页" width="100%" /><br />
      <sub><strong>官网首页</strong> · 拟人化小岸互动陪伴 + 实时考期倒计时</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/preview-portal-download.png" alt="小岸下载更新页" width="100%" /><br />
      <sub><strong>下载更新页</strong> · SHA-256 校验 + 离线 SVG 扫码下 APK</sub>
    </td>
  </tr>
</table>

### 2. 平板 & 手机双端原生学习体验

> 平板端配备**默认展开且支持一键折叠的 Liquid Glass 侧边导航**与双栏 Bento 首页；手机端配备悬浮胶囊底部滑动导航、触控笔防误触草稿板、悬浮自由拖拽缩放键盘及 OLED 纯黑护眼模式。

<table>
  <tr>
    <td width="72%" align="center">
      <img src="docs/assets/preview-tablet-home.png" alt="小岸平板端首页" width="100%" /><br />
      <sub><strong>平板横屏双栏 Bento 首页</strong> · 侧边栏默认展开且可折叠为图标栏</sub>
    </td>
    <td width="28%" align="center">
      <img src="docs/assets/preview-phone-home.png" alt="小岸 Android 手机端" width="100%" /><br />
      <sub><strong>Android 手机真机</strong> · 悬浮胶囊底栏</sub>
    </td>
  </tr>
</table>

### 3. 申论提分宝库 · 公文答题卡样板 & 安徽 A/B/C 三套卷

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/preview-shenlun-anhui.png" alt="申论安徽三套卷素材" width="100%" /><br />
      <sub><strong>安徽 A/B/C 三套卷</strong> · 大作文框架 + 本土硬核案例与规范词翻转</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/preview-shenlun-formats.png" alt="16 类高频公文格式样板" width="100%" /><br />
      <sub><strong>16 类高频公文格式</strong> · 拟真答题卡排版样板 + 1 分钟避坑快测</sub>
    </td>
  </tr>
</table>

---

## 核心功能亮点

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>📊 行测资料分析 & 速算专项</h3>
      <ul>
        <li><strong>一表通算</strong>：13 项高频指标联动训练（现期/基期/增长量/增长率/比重/平均数/百化分），支持填空与四选一双模式。</li>
        <li><strong>18 项基础速算 + 10 类数字推理</strong>：提供精算 / 标准 / 速估三档容差与极简偏差率复盘卡。</li>
        <li><strong>自由悬浮缩放键盘</strong>：按住键盘顶部自由拖拽位置、侧边缩放尺寸，支持正序/倒序/乱序与差异化清脆音效震动。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>📝 申论提分宝库（51 条核心素材）</h3>
      <ul>
        <li><strong>提出对策积累</strong>：4 步审题踩分框架 + 20 组八维万能对策，支持关键词搜索与<strong>一键挖空回忆模式</strong>。</li>
        <li><strong>16 种考场公文格式</strong>：覆盖标准全格式、讲话发言、调研方案与简报提纲，附拟真答题卡样板与 8 题 1 分钟快测。</li>
        <li><strong>安徽三套卷专属库</strong>：A 卷（省市综合）/ B 卷（县乡基层）/ C 卷（行政执法）本土案例、金句、大作文模板与 12 组大白话转规范词。</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>⚔️ 百词斩式逻辑填空 · 686 高频成语</h3>
      <ul>
        <li>完整收录 <strong>66 组共 686 个</strong>行测高频近义易混成语。</li>
        <li>基于艾宾浩斯遗忘曲线科学调度：错题与模糊词本轮高频重推，已掌握词按间隔复现永不永久隐藏。</li>
        <li>支持四选一辨析闯关、「提示一下」、3D 翻转对比卡片、<strong>「斩!」切词反馈</strong>与言语段位成长。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>⚡ 10 项思维能力训练 & 双端协同</h3>
      <ul>
        <li><strong>舒尔特 / 滚动舒尔特</strong>：支持 <code>3×3</code> ~ <code>7×7</code> 自由选格，选对触发粉碎粒子微特效与速度破纪录播报。</li>
        <li>包含数独、24 点、闪电心算、图形旋转、工作记忆等 10 项脑力与专注训练，搭配番茄专注计时器。</li>
        <li><strong>启动自动检测更新</strong>：每次打开自动比对 <code>kaogong.art/api/release</code>，发现新版本弹窗展示日志并支持无损覆盖升级。</li>
      </ul>
    </td>
  </tr>
</table>

---

## 技术架构

<div align="center">
  <img src="docs/assets/architecture.svg" alt="小岸多端与自动更新系统架构图" width="100%" />
</div>

```text
Xiao-An/
├── packages/core/       # 核心题库、资料评分、百词斩成语 SRS、申论素材与本地存储（TypeScript）
├── apps/web/            # React 18 + Vite 前端应用 + Capacitor Android 工程（手机/平板双端）
├── apps/mp-weixin/      # 微信小程序同步核心与页面
├── server/              # 零第三方依赖 Node.js 服务（四页液态玻璃官网 + /app/ + /api/release + 206 APK 分发）
│   ├── portal/          # 官网静态页、液态玻璃胶囊脚本、纯本地离线 SVG 二维码生成器
│   └── releases.json    # 动态发布清单与历史更新日志
├── deploy/              # 生产环境 systemd、Nginx HTTPS 配置与免重启热发包脚本
├── docs/assets/         # README 矢量图与多端实机截图
└── scripts/             # 核心同步与图标生成脚本
```

---

## 下载与快速开始

### 直接使用（无需配置环境）
- **访问官网与扫码下载**：[https://kaogong.art/download](https://kaogong.art/download)
- **GitHub Releases 下载 APK**：[xiaoan-v0.0.1.apk](https://github.com/daniei-chen/Xiao-An/releases/tag/v0.0.1)（支持直接覆盖升级老版本，本地刷题与背词数据不丢失）
- **浏览器 / iPad 免安装在线刷题**：[https://kaogong.art/app/](https://kaogong.art/app/)

### 本地开发与自行构建

```bash
# 1. 克隆仓库并安装依赖
git clone https://github.com/daniei-chen/Xiao-An.git
cd Xiao-An
npm install

# 2. 运行核心算法与服务端自动化测试
npm run test:core
node --test server/server.test.mjs

# 3. 构建 Web 生产包并启动本地全栈服务（官网 / + 在线版 /app/ + 发布接口）
npm run build:web
npm run dev:server
# 访问 http://localhost:3870/

# 4. 构建 Android 客户端 APK（需配置 JDK 17 与 Android SDK）
npm run build:apk
```

---

<div align="center">
  <sub><strong>道阻且长，行则将至。公考这一路，小岸陪着你。✦</strong></sub><br />
  <sub><a href="https://kaogong.art">kaogong.art</a> · <a href="https://kaogong.art/app/">在线网页版</a> · <a href="https://kaogong.art/changelog">更新日志</a></sub>
</div>
