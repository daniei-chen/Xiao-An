(function () {
  'use strict';

  const THEME_KEY = 'xiaoan_portal_theme';
  const PAT_KEY = 'xiaoan_portal_pat_count';
  const VALID_VIEWS = ['home', 'try', 'download', 'changelog'];
  const VIEW_PATHS = {
    home: '/',
    try: '/try',
    download: '/download',
    changelog: '/changelog',
  };
  const VIEW_TITLES = {
    home: '小岸 · 公考这一路，小岸陪着你',
    try: '试刷一题 · 小岸官网',
    download: '下载与更新 · 小岸官网',
    changelog: '版本更新日志 · 小岸官网',
  };

  // =========================================================================
  // 1. TOAST & CLIPBOARD
  // =========================================================================
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove('show'), 2200);
  }

  async function copyText(text, okMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(okMsg);
        return;
      }
    } catch {
      // fallback below
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(okMsg);
    } catch {
      showToast('请手动长按复制链接');
    } finally {
      document.body.removeChild(ta);
    }
  }

  // =========================================================================
  // 2. MULTI-VIEW ROUTER + LIQUID GLASS SLIDING PILL CAPSULE ENGINE
  // =========================================================================
  let activeView = resolveInitialView();
  const capsuleControllers = [];

  function resolveInitialView() {
    const p = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const h = (window.location.hash || '').replace(/^#/, '');
    if (p === '/try' || h === 'try') return 'try';
    if (p === '/download' || h === 'download') return 'download';
    if (p === '/changelog' || p === '/releases' || h === 'changelog') return 'changelog';
    return 'home';
  }

  function createLiquidCapsuleController(navEl) {
    const pill = navEl.querySelector('.capsule-pill');
    const tabs = Array.from(navEl.querySelectorAll('.capsule-tab'));
    if (!pill || tabs.length === 0) return null;

    let dragging = false;
    let pointerDown = false;
    let activePointerId = null;
    let startX = 0;
    let hoveredView = activeView;
    let suppressNextClick = false;

    function getMetrics() {
      const navRect = navEl.getBoundingClientRect();
      if (navRect.width <= 0) return null;
      const borderLeft = navEl.clientLeft || 0;
      const items = tabs.map((tab) => {
        const left = tab.offsetLeft;
        const width = tab.offsetWidth;
        return {
          tab,
          view: tab.getAttribute('data-nav-view') || 'home',
          left,
          width,
          center: left + width / 2,
        };
      });
      return { navRect, borderLeft, items };
    }

    function positionPillToView(view, immediate) {
      tabs.forEach((t) => {
        const isCur = t.getAttribute('data-nav-view') === view;
        t.classList.toggle('is-active', isCur);
        t.classList.remove('is-hovered');
      });
      const m = getMetrics();
      if (!m) return;
      const target = m.items.find((it) => it.view === view) || m.items[0];
      if (!target) return;

      if (immediate) {
        const prevTrans = pill.style.transition;
        pill.style.transition = 'none';
        pill.style.width = `${target.width}px`;
        pill.style.transform = `translate3d(${target.left}px, 0, 0)`;
        void pill.offsetWidth;
        pill.style.transition = prevTrans;
      } else {
        pill.style.width = `${target.width}px`;
        pill.style.transform = `translate3d(${target.left}px, 0, 0)`;
      }
    }

    navEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      pointerDown = true;
      dragging = false;
      activePointerId = e.pointerId;
      startX = e.clientX;
      hoveredView = activeView;
    });

    navEl.addEventListener('pointermove', (e) => {
      if (!pointerDown || e.pointerId !== activePointerId) return;
      const dx = e.clientX - startX;
      if (!dragging && Math.abs(dx) > 6) {
        dragging = true;
        navEl.classList.add('is-dragging');
        try {
          navEl.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
      if (!dragging) return;

      const m = getMetrics();
      if (!m) return;
      const relX = e.clientX - m.navRect.left - m.borderLeft;

      // Find nearest tab center
      let nearest = m.items[0];
      let minDist = Infinity;
      for (const it of m.items) {
        const dist = Math.abs(relX - it.center);
        if (dist < minDist) {
          minDist = dist;
          nearest = it;
        }
      }
      hoveredView = nearest.view;
      tabs.forEach((t) => {
        const isHov = t.getAttribute('data-nav-view') === hoveredView;
        t.classList.toggle('is-hovered', isHov);
        t.classList.toggle('is-active', isHov);
      });

      const minLeft = m.items[0].left;
      const last = m.items[m.items.length - 1];
      const maxLeft = last.left + last.width - nearest.width;
      let rawLeft = relX - nearest.width / 2;
      if (rawLeft < minLeft) rawLeft = minLeft + (rawLeft - minLeft) * 0.22;
      else if (rawLeft > maxLeft) rawLeft = maxLeft + (rawLeft - maxLeft) * 0.22;

      pill.style.width = `${nearest.width}px`;
      pill.style.transform = `translate3d(${rawLeft.toFixed(1)}px, 0, 0) scale(1.045, 1.075)`;
    });

    function finishDrag(e) {
      if (!pointerDown || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      const wasDragging = dragging;
      pointerDown = false;
      dragging = false;
      activePointerId = null;
      navEl.classList.remove('is-dragging');
      if (wasDragging) {
        suppressNextClick = true;
        window.setTimeout(() => {
          suppressNextClick = false;
        }, 60);
        navigateView(hoveredView, true);
      }
    }

    navEl.addEventListener('pointerup', finishDrag);
    navEl.addEventListener('pointercancel', finishDrag);

    navEl.addEventListener(
      'click',
      (e) => {
        if (suppressNextClick) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    );

    return { sync: positionPillToView };
  }

  function syncAllCapsules(view, immediate) {
    capsuleControllers.forEach((ctrl) => ctrl.sync(view, immediate));
  }

  function navigateView(view, pushHistory = true) {
    const nextView = VALID_VIEWS.includes(view) ? view : 'home';
    const changed = nextView !== activeView;
    activeView = nextView;

    document.querySelectorAll('.portal-view').forEach((sec) => {
      sec.classList.toggle('is-active', sec.getAttribute('data-view') === nextView);
    });

    document.title = VIEW_TITLES[nextView] || VIEW_TITLES.home;
    syncAllCapsules(nextView, false);

    if (pushHistory && window.history && window.history.pushState) {
      const targetPath = VIEW_PATHS[nextView] || '/';
      if (window.location.pathname !== targetPath || window.location.hash) {
        window.history.pushState({ view: nextView }, '', targetPath);
      }
    }

    if (nextView === 'download') {
      renderQr();
    }

    window.scrollTo({ top: 0, behavior: changed ? 'smooth' : 'auto' });
  }

  // Initialize both Desktop Top Capsule and Mobile Floating Bottom Capsule
  document.querySelectorAll('[data-capsule-nav]').forEach((navEl) => {
    const ctrl = createLiquidCapsuleController(navEl);
    if (ctrl) capsuleControllers.push(ctrl);
  });

  // Wire all [data-nav-view] triggers across header, hero, pages, footer & mobile dock
  document.querySelectorAll('[data-nav-view]').forEach((el) => {
    el.addEventListener('click', (e) => {
      const targetView = el.getAttribute('data-nav-view');
      if (!targetView) return;
      e.preventDefault();
      navigateView(targetView, true);
    });
  });

  window.addEventListener('popstate', () => {
    navigateView(resolveInitialView(), false);
  });

  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
    resizeRaf = window.requestAnimationFrame(() => syncAllCapsules(activeView, true));
  });

  // Initial view render & pixel-exact capsule snap
  document.querySelectorAll('.portal-view').forEach((sec) => {
    sec.classList.toggle('is-active', sec.getAttribute('data-view') === activeView);
  });
  document.title = VIEW_TITLES[activeView] || VIEW_TITLES.home;
  window.requestAnimationFrame(() => syncAllCapsules(activeView, true));
  window.setTimeout(() => syncAllCapsules(activeView, true), 160);

  // =========================================================================
  // 3. THEME TOGGLE (LIGHT / OLED DARK)
  // =========================================================================
  const rootEl = document.documentElement;
  const moonIcon = document.getElementById('theme-icon-moon');
  const sunIcon = document.getElementById('theme-icon-sun');

  function applyTheme(theme) {
    rootEl.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
    if (moonIcon && sunIcon) {
      moonIcon.style.display = theme === 'dark' ? 'none' : 'block';
      sunIcon.style.display = theme === 'dark' ? 'block' : 'none';
    }
  }

  let initTheme = 'light';
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') initTheme = saved;
  } catch {
    // ignore
  }
  applyTheme(initTheme);

  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = rootEl.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      showToast(next === 'dark' ? '已切换至深色护眼模式' : '已切换至晴海亮色模式');
    });
  }

  // =========================================================================
  // 4. LIVE EXAM COUNTDOWN (安徽省考 3月14日 / 国考)
  // =========================================================================
  const EXAMS = [
    { name: '2027 安徽省考(预计)', date: '2027-03-14', nextLabel: '切换国考' },
    { name: '2028 国家公务员考试(预计)', date: '2027-11-28', nextLabel: '切换安徽省考' },
  ];
  let examIdx = 0;

  function renderCountdown() {
    const ex = EXAMS[examIdx];
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const targetParts = ex.date.split('-').map(Number);
    const target = new Date(targetParts[0], targetParts[1] - 1, targetParts[2]).getTime();
    const diff = Math.max(0, Math.ceil((target - today) / 86400000));
    const txt = document.getElementById('countdown-text');
    const sw = document.getElementById('exam-switch-btn');
    if (txt) {
      txt.textContent = diff > 0 ? `距 ${ex.name}还有 ${diff} 天` : `${ex.name} 加油上岸！`;
    }
    if (sw) sw.textContent = ex.nextLabel;
  }

  renderCountdown();
  const examSwitchBtn = document.getElementById('exam-switch-btn');
  if (examSwitchBtn) {
    examSwitchBtn.addEventListener('click', () => {
      examIdx = (examIdx + 1) % EXAMS.length;
      renderCountdown();
    });
  }

  // =========================================================================
  // 5. LIVING ANTHROPOMORPHIC 「小岸」 MASCOT COMPANION INTERACTION
  // =========================================================================
  const QUOTES = [
    '嗨！我是小岸，今天资料分析 10 题热身了吗？✦',
    '公考这一路很长，但你每一次认真订正，我都在替你记着呢。',
    '做不完题别慌，先用截位直除把节奏稳住，你比想象中厉害！',
    '申论公文写完记得扫一眼：居中标题、顶格称谓、右下角落款日期！',
    '遇到易混成语别硬背，点开「逻辑填空」刷两组百词斩卡片就通透了～',
    '学累了就开 25 分钟番茄专注，深呼吸，慢慢来反而比较快 ✦',
    '错题不是失分，是考场前替你提前排掉的雷！小岸给你点赞！',
    '安徽 A/B/C 三套卷素材我都整理好啦，考前翻一翻下笔有神！',
    '今天也辛苦了，不管进度多少，能坚持坐下来学习就已经赢过一半人。',
    '道阻且长，行则将至。风会吹向岸边，我会一直陪你到上岸那天 ✦',
  ];

  let quoteIdx = 0;
  let patCount = 1;
  try {
    const savedPat = Number.parseInt(localStorage.getItem(PAT_KEY) || '1', 10);
    if (Number.isFinite(savedPat) && savedPat >= 1) patCount = savedPat;
  } catch {
    // ignore
  }

  const mascotCard = document.getElementById('mascot-card');
  const mascotBubble = document.getElementById('mascot-bubble');
  const patCounter = document.getElementById('pat-counter');
  const patBtn = document.getElementById('pat-mascot-btn');
  const sparkLayer = document.getElementById('spark-layer');
  const tiltWrap = document.getElementById('mascot-tilt-wrap');

  function updatePatLabel() {
    if (patCounter) patCounter.textContent = `已和小岸击掌 ${patCount} 次`;
  }
  updatePatLabel();

  function spawnStars() {
    if (!sparkLayer) return;
    const symbols = ['✦', '★', '✧', '✦', '★', '✧'];
    for (let i = 0; i < symbols.length; i++) {
      const s = document.createElement('span');
      s.className = 'spark-dot';
      s.textContent = symbols[i];
      const angle = (Math.PI * 2 * i) / symbols.length + (Math.random() - 0.5) * 0.45;
      const dist = 115 + Math.random() * 48;
      s.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
      s.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist)}px`);
      s.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 140)}deg`);
      sparkLayer.appendChild(s);
      window.setTimeout(() => s.remove(), 900);
    }
  }

  function patXiaoan() {
    quoteIdx = (quoteIdx + 1) % QUOTES.length;
    patCount += 1;
    try {
      localStorage.setItem(PAT_KEY, String(patCount));
    } catch {
      // ignore
    }
    updatePatLabel();
    if (mascotBubble) {
      mascotBubble.textContent = QUOTES[quoteIdx];
      mascotBubble.classList.remove('pop');
      void mascotBubble.offsetWidth;
      mascotBubble.classList.add('pop');
    }
    if (mascotCard) {
      mascotCard.classList.remove('boop');
      void mascotCard.offsetWidth;
      mascotCard.classList.add('boop');
    }
    spawnStars();
  }

  if (mascotCard) {
    mascotCard.addEventListener('click', patXiaoan);
    mascotCard.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        patXiaoan();
      }
    });
  }
  if (patBtn) patBtn.addEventListener('click', patXiaoan);

  if (tiltWrap && mascotCard && window.matchMedia('(pointer: fine)').matches) {
    tiltWrap.addEventListener('pointermove', (e) => {
      const rect = tiltWrap.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      mascotCard.style.transform = `rotateX(${(-ny * 12).toFixed(2)}deg) rotateY(${(nx * 14).toFixed(2)}deg)`;
    });
    tiltWrap.addEventListener('pointerleave', () => {
      mascotCard.style.transform = '';
    });
  }

  // =========================================================================
  // 6. INTERACTIVE MINI CHALLENGE (/try)
  // =========================================================================
  const TRY_BANK = {
    calc: [
      {
        q: '【资料速算 · 百化分】若 2025 年某市高新技术产值 486 亿元，同比增长 14.3%，增长量约为多少亿元？',
        options: ['54 亿元', '61 亿元', '69 亿元', '75 亿元'],
        ans: 1,
        tip: '14.3% ≈ 1/7，增长量公式 现期 ÷ (n + 1) = 486 ÷ 8 ≈ 60.8 亿元，秒选 61 亿元！',
      },
      {
        q: '【资料速算 · 截位直除】计算 5842 ÷ 1.248 的最接近结果（首位同、次位差小）：',
        options: ['4420', '4681', '4915', '5120'],
        ans: 1,
        tip: '截三位直除 584 ÷ 125 ≈ 4.672，对应 4681，3 秒稳拿！',
      },
      {
        q: '【资料速算 · 混合增速】整体由男、女两类构成，男性人数多于女性；男增速 +12%、女增速 +6%，整体增速可能为？',
        options: ['5.8%', '9.0%', '10.4%', '12.5%'],
        ans: 2,
        tip: '混合增长率居中且偏向基期量较大的一方，均值 9.0%，偏向 12% 则落在 9%~12% 之间，仅 10.4% 符合！',
      },
      {
        q: '【基础速算 · 三位数加减】考场热身：860 − 164 = ？',
        options: ['696', '686', '704', '706'],
        ans: 0,
        tip: '先减 160 得 700，再减 4 得 696，拆分凑整更快更稳。',
      },
    ],
    idiom: [
      {
        q: '【高频成语 · 逻辑填空】基层治理不能只看表面数据，而要深入田间地头，把群众急难愁盼的问题摸排得（　　）。',
        options: ['洞若观火', '明察秋毫', '一清二楚', '了然无碍'],
        ans: 2,
        tip: '“摸排得一清二楚”最符合基层实务搭配；“洞若观火/明察秋毫”多用于洞察本质或隐情。',
      },
      {
        q: '【高频成语 · 近义辨析】两种技术路线虽然出发点一致，但在落地场景和成本控制上却（　　）。',
        options: ['大相径庭', '背道而驰', '南辕北辙', '水火不容'],
        ans: 0,
        tip: '“大相径庭”强调相差很远；“背道而驰/南辕北辙”侧重方向完全相反，语境更重。',
      },
      {
        q: '【高频成语 · 搭配对象】经过老街保护性微更新改造，当年略显破败的巷陌院落如今已是（　　）、粉墙黛瓦。',
        options: ['美轮美奂', '琳琅满目', '巧夺天工', '焕然一新'],
        ans: 3,
        tip: '“美轮美奂”多形容宏伟华丽建筑物（注意巷陌低调不适用过度浮夸），“焕然一新”契合微更新面貌改变；“琳琅满目”多形容陈列商品。',
      },
      {
        q: '【高频成语 · 语境匹配】面对复杂多变的市场环境，唯有保持战略定力、久久为功，切忌（　　）、浅尝辄止。',
        options: ['好高骛远', '急功近利', '因循守旧', '墨守成规'],
        ans: 1,
        tip: '语境中与“久久为功”形成对比的是“急功近利”，可在词库继续查看搭配与辨析。',
      },
    ],
    judgment: [
      {
        q: '【逻辑判断 · 翻译推理】已知“只有持续加大底层研发，才能实现核心技术自主可控”，下列必然推出的是？',
        options: [
          '只要加大底层研发，就一定能实现自主可控',
          '没有持续加大底层研发，就不可能实现自主可控',
          '实现了自主可控，不一定持续加大底层研发',
          '未实现自主可控，一定没有加大底层研发',
        ],
        ans: 1,
        tip: '“只有 P 才 Q”等价于 Q → P；否前（¬P）推不出，否P必否Q：没加大底层研发 → 不能实现自主可控！',
      },
      {
        q: '【类比推理 · 逻辑关系】「医生 : 听诊器 : 听诊」与下列哪一组逻辑关系最为一致？',
        options: ['厨师 : 菜刀 : 切菜', '学生 : 课本 : 课堂', '演员 : 剧本 : 杀青', '老师 : 教室 : 讲台'],
        ans: 0,
        tip: '职业 : 专用工具 : 对应动作！医生用听诊器听诊 ↔ 厨师用菜刀切菜，完美三元匹配。',
      },
      {
        q: '【图形推理 · 特征图反射】题目出现多组「五角星」「“日”“田”字变形」或端点明显线条图形，考场第一反应优先数？',
        options: ['全部闭合面数量', '直角与锐角总数', '奇点数（一笔画）', '对称轴数量及方向'],
        ans: 2,
        tip: '五角星、日/田变形、出头端点是典型的【一笔画】高频特征图触发器，先数奇点数（0 或 2 为一笔画）最快秒杀！',
      },
      {
        q: '【定义判断 · 关键要件】“行政指导”是行政主体在其权限内作出的建议、示范、劝告等非强制行为。下列属于行政指导的是？',
        options: [
          '市场监管局责令不合格食品厂停产并罚款 5 万元',
          '行业协会私下劝告某商户不要跟风涨价',
          '交警大队依法暂扣无证载客营运面包车',
          '农业农村局发布《早稻抗旱防高温农技建议》供农户自愿选用',
        ],
        ans: 3,
        tip: '农业农村局是行政主体，且发布农技建议供自愿选用不具强制力；行业协会非行政机关，罚款与扣车属行政强制/处罚。',
      },
    ],
    theory: [
      {
        q: '【法律常识 · 期限对比】公民不服行政机关具体行政行为，申请一般行政复议与直接提起行政诉讼的法定期限分别是？',
        options: ['复议 15 日；起诉 60 日', '复议 30 日；起诉 3 个月', '复议 60 日；起诉 6 个月', '复议 6 个月；起诉 2 年'],
        ans: 2,
        tip: '高频必考法条数字：一般行政复议自知道之日起「60 日」内；直接提起行政诉讼一般自知道之日起「6 个月」内！',
      },
      {
        q: '【宪法常识 · 机构职权】我国宪法规定，下列职权由全国人民代表大会常务委员会行使的是？',
        options: ['修改宪法并制定基本法律', '决定全国或者个别省、自治区、直辖市进入紧急状态', '批准省、自治区和直辖市的建置', '选举国务院总理和国家监察委员会主任'],
        ans: 1,
        tip: '改宪、制定基本法、建置省级区划及顶层人事选举属全国人大；常委会负责释宪、监督及决定全国/省级紧急状态等。',
      },
      {
        q: '【政治定位 · 一字之差】在中国式现代化全局中，全面建设社会主义现代化国家的“首要任务”是指？',
        options: ['高质量发展', '全面依法治国', '全过程人民民主', '扩大中等收入群体'],
        ans: 0,
        tip: '高质量发展是“首要任务”；全过程人民民主是“本质要求/最广泛最真实最管用”；改革开放是“关键一招”。',
      },
      {
        q: '【民法典常识 · 年龄界限】现行《中华人民共和国民法典》规定，限制民事行为能力人的最低年龄界限是？',
        options: ['6 周岁', '8 周岁', '10 周岁', '12 周岁'],
        ans: 1,
        tip: '别被旧民法通则“10 周岁”误导！现行《民法典》规定：8 周岁以上未成年人为限制民事行为能力人，不满 8 周岁为无民事行为能力人。',
      },
    ],
    shenlun: [
      {
        q: '【公文格式 · 高危避坑】申论考场中撰写《倡议书》时，落款日期最规范的写法是？',
        options: ['直接写考试当天真实日期并署自己姓名', 'XXXX年XX月XX日（或题干给定日期）', '只写落款单位，不写日期', '日期写在称谓下方'],
        ans: 1,
        tip: '申论严禁虚构个人信息；题干未给定时统一写“XXXX年XX月XX日”，位于右下角发文单位正下方。',
      },
      {
        q: '【公文格式 · 文种识别】题干要求写一篇《关于某社区智慧养老调研情况的汇报提纲》，格式上应包含？',
        options: ['只需标题与正文，可省略称谓和落款', '必须写完整发文机关、称谓和日期', '必须写红头文号和签发人', '正文不能分条作答'],
        ans: 0,
        tip: '“提纲/要点/简报类”重在条理清晰、内容完整，通常只需标题 + 分条正文，不强求称谓与落款。',
      },
      {
        q: '【规范词转译 · 采分表达】把材料中的大白话「不少企业觉得审批要跑七八个窗口填五份重复表，实在折腾人」，转译为最精准的申论规范词：',
        options: ['提升职工身体素质，丰富精神生活', '破除数据烟囱，深化“一网通办”推进减证便民', '加大财政贴息力度，扩大风险资金池', '加强非现场远程监管，推行联合惩戒'],
        ans: 1,
        tip: '“跑七八窗口、填重复表”核心病灶是政务系统未打通，规范对策表述为「破除数据烟囱、深化一网通办、推行只报一次」。',
      },
      {
        q: '【安徽三套卷 · 本土素材】下列哪一项最适合写入「安徽 B 卷 · 县乡基层治理」申论大作文？',
        options: ['跨国并购反垄断审查机制', '国际离岸金融中心税制创新', '桐城新时代“六尺巷工作法”多元解纷', '远洋深海矿产勘探装备升级'],
        ans: 2,
        tip: '安徽 B 卷聚焦县乡基层善治与乡村振兴，桐城“六尺巷工作法”与“千村引领、万村升级”是顶级本土金素材！',
      },
    ],
  };

  let tryMode = 'calc';
  let tryIndex = 0;
  let tryAnswered = false;
  let tryHits = 0;

  const tryQEl = document.getElementById('try-question');
  const tryOptsEl = document.getElementById('try-options');
  const tryFbEl = document.getElementById('try-feedback');
  const tryMascotMsg = document.getElementById('try-mascot-msg');
  const tryAvatar = document.getElementById('try-avatar');
  const tryScorePill = document.getElementById('try-score-pill');

  function renderTryQuestion() {
    const list = TRY_BANK[tryMode] || TRY_BANK.calc;
    const pos = tryIndex % list.length;
    const item = list[pos];
    tryAnswered = false;
    if (tryQEl) tryQEl.textContent = `(${pos + 1}/${list.length}) ${item.q}`;
    if (tryFbEl) {
      tryFbEl.classList.remove('show');
      tryFbEl.textContent = '';
    }
    if (tryAvatar) tryAvatar.classList.remove('happy');
    if (tryOptsEl) {
      tryOptsEl.innerHTML = '';
      item.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'try-opt';
        btn.innerHTML = `<strong>${String.fromCharCode(65 + idx)}.</strong> ${opt}`;
        btn.addEventListener('click', () => pickTryOption(idx));
        tryOptsEl.appendChild(btn);
      });
    }
  }

  function pickTryOption(idx) {
    if (tryAnswered) return;
    tryAnswered = true;
    const item = TRY_BANK[tryMode][tryIndex % TRY_BANK[tryMode].length];
    const buttons = tryOptsEl ? Array.from(tryOptsEl.querySelectorAll('button')) : [];
    buttons.forEach((b, i) => {
      b.disabled = true;
      if (i === item.ans) b.classList.add('correct');
      else if (i === idx) b.classList.add('wrong');
    });
    const ok = idx === item.ans;
    if (ok) {
      tryHits += 1;
      if (tryScorePill) tryScorePill.textContent = `本页试刷：${tryHits} 题答对`;
      if (tryAvatar) tryAvatar.classList.add('happy');
      if (tryMascotMsg) {
        tryMascotMsg.textContent = '太稳了！这一题秒杀拿下 ✦ 点右下角进网页版继续刷吧！';
      }
    } else if (tryMascotMsg) {
      tryMascotMsg.textContent = '没关系呀～看一眼下方解析，记住这个坑，考场遇到就稳赢！';
    }
    if (tryFbEl) {
      tryFbEl.innerHTML = `<strong style="color:${ok ? 'var(--good)' : 'var(--bad)'}">${
        ok ? '✓ 回答正确！' : '× 差一点点：'
      }</strong> ${item.tip}`;
      tryFbEl.classList.add('show');
    }
  }

  document.querySelectorAll('[data-try-mode]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      tryMode = tabBtn.getAttribute('data-try-mode') || 'calc';
      tryIndex = 0;
      document.querySelectorAll('[data-try-mode]').forEach((b) => {
        b.classList.toggle('active', b === tabBtn);
      });
      renderTryQuestion();
    });
  });

  const tryNextBtn = document.getElementById('try-next-btn');
  if (tryNextBtn) {
    tryNextBtn.addEventListener('click', () => {
      tryIndex += 1;
      renderTryQuestion();
    });
  }
  renderTryQuestion();

  // =========================================================================
  // 7. DYNAMIC RELEASE METADATA + OFFLINE SVG QR CODE (/download & /changelog)
  // =========================================================================
  let qrMode = 'apk';
  let latestSha = '';

  function getQrTargetUrl() {
    const origin = window.location.origin;
    return qrMode === 'apk' ? `${origin}/download/apk` : `${origin}/app/`;
  }

  function renderQr() {
    const url = getQrTargetUrl();
    const host = document.getElementById('qr-svg-host');
    const caption = document.getElementById('qr-caption');
    const preview = document.getElementById('qr-url-preview');
    if (host && window.XiaoanQR) {
      try {
        host.innerHTML = window.XiaoanQR.renderSvg(url, { fg: '#162447', bg: '#FFFFFF' });
      } catch {
        host.textContent = '二维码生成失败';
      }
    }
    if (caption) {
      caption.textContent =
        qrMode === 'apk' ? '手机 / 平板扫码直接下载最新 APK' : '手机 / iPad 扫码免安装直达网页版';
    }
    if (preview) preview.textContent = url;
  }

  document.querySelectorAll('[data-qr-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      qrMode = btn.getAttribute('data-qr-mode') || 'apk';
      document.querySelectorAll('[data-qr-mode]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderQr();
    });
  });

  renderQr();

  const copyApkBtn = document.getElementById('copy-apk-link-btn');
  if (copyApkBtn) {
    copyApkBtn.addEventListener('click', () => {
      copyText(`${window.location.origin}/download/apk`, '最新 APK 下载直链已复制！');
    });
  }

  const copyShaBtn = document.getElementById('copy-sha-btn');
  if (copyShaBtn) {
    copyShaBtn.addEventListener('click', () => {
      if (latestSha) copyText(latestSha, 'SHA-256 校验值已复制！');
    });
  }

  function renderChangelog(history) {
    const container = document.getElementById('changelog-list');
    if (!container || !Array.isArray(history)) return;
    container.textContent = '';
    history.forEach((entry, idx) => {
      const card = document.createElement('article');
      card.className = 'release-item';

      const head = document.createElement('div');
      head.className = 'release-item-head';

      const left = document.createElement('div');
      left.className = 'release-item-left';

      const verPill = document.createElement('span');
      verPill.className = 'version-pill tabular';
      verPill.textContent = `v${entry.version ?? ''}`;

      const tagBadge = document.createElement('span');
      tagBadge.className = `bento-badge ${idx === 0 ? 'bento-badge--green' : ''}`;
      tagBadge.textContent = entry.tag || '版本更新';

      left.appendChild(verPill);
      left.appendChild(tagBadge);

      const dateEl = document.createElement('span');
      dateEl.className = 'tabular';
      dateEl.style.fontSize = '12.5px';
      dateEl.style.color = 'var(--text-muted)';
      dateEl.textContent = entry.releaseDate || '';

      head.appendChild(left);
      head.appendChild(dateEl);

      const titleEl = document.createElement('h3');
      titleEl.textContent = entry.title || '';

      const ul = document.createElement('ul');
      (Array.isArray(entry.notes) ? entry.notes : []).forEach((n) => {
        const li = document.createElement('li');
        li.textContent = String(n ?? '');
        ul.appendChild(li);
      });

      card.appendChild(head);
      card.appendChild(titleEl);
      card.appendChild(ul);
      container.appendChild(card);
    });
  }

  async function hydrateRelease() {
    try {
      const res = await fetch('/api/release', { cache: 'no-store' });
      const data = await res.json();
      if (!data) return;

      const ver = data.version ? `v${data.version}` : 'v1.0.1';
      const sizeText = data.sizeText || '';
      const navVer = document.getElementById('nav-version');
      const heroBadge = document.getElementById('hero-apk-badge');
      const relVer = document.getElementById('rel-version');
      const clCurVer = document.getElementById('cl-current-ver');
      const relChannel = document.getElementById('rel-channel');
      const relDate = document.getElementById('rel-date');
      const relSize = document.getElementById('rel-size');
      const relAndroid = document.getElementById('rel-android');
      const relSha = document.getElementById('rel-sha');
      const relHighlights = document.getElementById('rel-highlights');

      if (navVer) navVer.textContent = ver;
      if (heroBadge) heroBadge.textContent = sizeText && data.apkReady !== false ? sizeText : ver;
      if (relVer) relVer.textContent = `${data.appName || '小岸'} ${ver}`;
      if (clCurVer) clCurVer.textContent = `当前最新 ${ver}`;
      if (relChannel) {
        relChannel.textContent = data.channel === 'beta' ? '最新内测版' : '最新正式版';
      }
      if (relDate && data.releaseDate) relDate.textContent = `发布日期：${data.releaseDate}`;
      if (relSize) relSize.textContent = sizeText ? `安装包大小：${sizeText}` : '安装包大小：待发布';
      if (relAndroid && data.minAndroid) relAndroid.textContent = `支持系统：${data.minAndroid}`;

      if (data.sha256) {
        latestSha = data.sha256;
        if (relSha) relSha.textContent = `${data.sha256.slice(0, 16)}…${data.sha256.slice(-12)}`;
      } else if (relSha) {
        relSha.textContent = '发布安装包后自动生成';
      }

      if (relHighlights && Array.isArray(data.highlights) && data.highlights.length > 0) {
        relHighlights.textContent = '';
        data.highlights.forEach((h) => {
          const li = document.createElement('li');
          const icon = document.createElement('span');
          icon.className = 'hl-check';
          icon.textContent = '✓';
          const textSpan = document.createElement('span');
          textSpan.textContent = String(h ?? '');
          li.appendChild(icon);
          li.appendChild(textSpan);
          relHighlights.appendChild(li);
        });
      }

      if (Array.isArray(data.history) && data.history.length > 0) {
        renderChangelog(data.history);
      }

      syncAllCapsules(activeView, true);
    } catch {
      // keep initial static fallback
    }
  }

  hydrateRelease();

  const wechatTip = document.getElementById('wechat-dl-tip');
  if (wechatTip && /MicroMessenger/i.test(navigator.userAgent || '')) {
    wechatTip.style.display = 'flex';
  }

  // =========================================================================
  // 8. INVITE APPLICATION FORM (reuses POST /api/feedback, zero backend change)
  // =========================================================================
  function goInviteApply() {
    const changed = activeView !== 'home';
    if (changed) navigateView('home', true);
    const target = document.getElementById('invite-apply');
    if (!target) return;
    window.requestAnimationFrame(() => {
      // 刚切回首页时 navigateView 已经发起过一次平滑滚动，这里改成立即定位，避免两次动画打架
      target.scrollIntoView({ behavior: changed ? 'auto' : 'smooth', block: 'start' });
      target.classList.add('is-flash');
      window.setTimeout(() => target.classList.remove('is-flash'), 1600);
    });
  }

  document.querySelectorAll('[data-scroll-to="invite-apply"]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      goInviteApply();
    });
  });

  const inviteForm = document.getElementById('invite-apply');
  if (inviteForm) {
    const inviteNick = document.getElementById('invite-nickname');
    const inviteContact = document.getElementById('invite-contact');
    const inviteChannel = document.getElementById('invite-channel');
    const inviteHint = document.getElementById('invite-hint');
    const inviteSubmit = document.getElementById('invite-submit');
    let inviteSending = false;

    function setInviteHint(text, tone) {
      if (!inviteHint) return;
      inviteHint.textContent = text;
      inviteHint.classList.toggle('is-bad', tone === 'bad');
      inviteHint.classList.toggle('is-good', tone === 'good');
    }

    function markInviteField(el, bad) {
      if (el) el.setAttribute('aria-invalid', bad ? 'true' : 'false');
    }

    function readInviteForm() {
      if (!inviteContact || !inviteChannel) return null;
      const contact = (inviteContact.value || '').trim();
      const channel = inviteChannel.value;
      const nickname = ((inviteNick && inviteNick.value) || '').trim().slice(0, 20);

      if (!channel) {
        setInviteHint('请先选一下你从哪儿看到小岸。', 'bad');
        inviteChannel.focus();
        return null;
      }
      // 联系方式必填：4–60 字，且至少含一个字母或数字（纯标点/空格不算）
      if (contact.length < 4 || contact.length > 60) {
        markInviteField(inviteContact, true);
        setInviteHint('联系方式请填 4 到 60 个字（微信或邮箱）。', 'bad');
        inviteContact.focus();
        return null;
      }
      if (!/[\p{L}\p{N}]/u.test(contact)) {
        markInviteField(inviteContact, true);
        setInviteHint('联系方式里至少要有一个字母或数字。', 'bad');
        inviteContact.focus();
        return null;
      }
      markInviteField(inviteContact, false);
      return { contact, channel, nickname };
    }

    // 用户开始改表单时把红色提示收回去，别让错误信息一直挂着
    const INVITE_HINT_IDLE = '联系方式必填；微信或邮箱都行，写清楚就能联系到你。';
    [inviteContact, inviteChannel].forEach((el) => {
      if (!el) return;
      const reset = () => {
        markInviteField(el, false);
        setInviteHint(INVITE_HINT_IDLE);
      };
      el.addEventListener('input', reset);
      el.addEventListener('change', reset);
    });

    inviteForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (inviteSending) return;

      const data = readInviteForm();
      if (!data) return;

      // 管理后台按 kind=invite 归堆；message 里保留中文渠道名 + 联系方式，称呼可选附在尾部
      let message = `[邀请码申请][${data.channel}] ${data.contact}`;
      if (data.nickname) message += ` ｜ 称呼：${data.nickname}`;

      inviteSending = true;
      inviteSubmit.disabled = true;
      inviteSubmit.textContent = '提交中…';
      setInviteHint('正在提交，请稍等…');

      try {
        const res = await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: 'invite', message, appVersion: 'portal' }),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok || payload.ok === false) {
          if (res.status === 429) throw new Error('提交有点频繁，过一会儿再试。');
          throw new Error(payload.error || '提交失败，请稍后再试。');
        }
        inviteForm.innerHTML =
          '<p class="invite-form-done" role="status">已收到，我们会尽快联系你</p>';
        showToast('邀请码申请已提交');
      } catch (err) {
        inviteSubmit.disabled = false;
        inviteSubmit.textContent = '提交申请';
        setInviteHint(
          err && err.message ? err.message : '网络不太顺，请稍后再试。',
          'bad'
        );
      } finally {
        inviteSending = false;
      }
    });
  }

  // 深链（/#invite-apply）落地时直接滚到申请表
  if ((window.location.hash || '') === '#invite-apply') {
    window.requestAnimationFrame(() => goInviteApply());
  }
})();
