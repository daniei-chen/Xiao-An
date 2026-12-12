(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var VIEWS = ['overview', 'users', 'invites', 'feedback', 'system'];
  var state = {
    view: 'overview',
    overview: null,
    trendMetric: 'registrations',
    users: [],
    invites: [],
    invFilter: 'all',
    feedback: [],
    collapsed: false
  };
  var lastSliderPos = 0;

  // ---------- 工具 ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function textOrMissing(v, missing) {
    if (v == null || v === '') return missing || '未配置';
    return String(v);
  }
  function fmtTime(ms) {
    if (!ms) return '—';
    var d = new Date(Number(ms));
    if (isNaN(d.getTime())) return '—';
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function fmtBytes(n) {
    var b = Number(n) || 0;
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1024 / 1024).toFixed(2) + ' MB';
  }
  function fmtDay(ms) {
    var d = new Date(Number(ms));
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function toast(text, ok) {
    var host = $('toastHost');
    if (!host) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (ok === false ? 'bad' : 'ok');
    el.textContent = text;
    host.appendChild(el);
    if (typeof setTimeout === 'function') {
      setTimeout(function () { if (el.remove) el.remove(); }, 2600);
    }
  }
  function isMobileViewport() {
    return typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth <= 860;
  }

  // 统一请求：同源 Cookie 会话；写操作带 X-Admin-Request 跨站保护头
  function api(path, options) {
    options = options || {};
    var method = options.method || 'GET';
    var headers = {};
    if (options.body) headers['Content-Type'] = 'application/json';
    if (method !== 'GET') headers['X-Admin-Request'] = '1';
    return fetch(path, {
      method: method,
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: 'same-origin',
      cache: 'no-store'
    }).then(function (res) {
      return res.json().catch(function () { return { ok: false, error: 'HTTP ' + res.status }; }).then(function (data) {
        if (res.status === 401) {
          showLogin();
          throw new Error(data.error || '登录已失效，请重新登录');
        }
        if (!res.ok || !data.ok) throw new Error(data.error || 'HTTP ' + res.status);
        return data;
      });
    });
  }

  // ---------- 滑块联动 ----------
  function syncNavSlider(immediate) {
    var slider = $('navSlider');
    if (!slider || !slider.style) return;
    var idx = Math.max(0, VIEWS.indexOf(state.view));
    var mobile = isMobileViewport();
    var apply = function () {
      slider.style.transform = mobile ? ('translateX(' + (idx * 100) + '%)') : ('translateY(' + (idx * 46) + 'px)');
      lastSliderPos = idx;
    };
    if (immediate || typeof requestAnimationFrame !== 'function') {
      apply();
    } else {
      requestAnimationFrame(apply);
    }
  }

  function bindNavDrag() {
    var nav = $('nav');
    var slider = $('navSlider');
    if (!nav || !slider || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    var startCoord = 0;
    var dragging = false;
    var idxFloat = 0;

    nav.addEventListener('pointerdown', function (ev) {
      if (ev.button && ev.button !== 0) return;
      if (typeof nav.getBoundingClientRect !== 'function') return;
      var mobile = isMobileViewport();
      startCoord = mobile ? ev.clientX : ev.clientY;
      dragging = false;
      idxFloat = Math.max(0, VIEWS.indexOf(state.view));
      var rect = nav.getBoundingClientRect();
      var slotW = (rect.width - 10) / VIEWS.length;

      var onMove = function (m) {
        var cur = mobile ? m.clientX : m.clientY;
        if (Math.abs(cur - startCoord) > 5) dragging = true;
        if (!dragging) return;
        slider.classList.add('is-dragging');
        if (mobile) {
          idxFloat = Math.max(0, Math.min(VIEWS.length - 1, (cur - rect.left - 5) / Math.max(1, slotW) - 0.5));
          slider.style.transform = 'translateX(' + (idxFloat * 100) + '%)';
        } else {
          idxFloat = Math.max(0, Math.min(VIEWS.length - 1, (cur - rect.top - 26) / 46));
          slider.style.transform = 'translateY(' + (idxFloat * 46) + 'px)';
        }
      };

      var onEnd = function () {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        slider.classList.remove('is-dragging');
        if (!dragging) return;
        window.__xaNavDragSkip = true;
        if (typeof setTimeout === 'function') setTimeout(function () { window.__xaNavDragSkip = false; }, 60);
        lastSliderPos = idxFloat;
        var target = VIEWS[Math.max(0, Math.min(VIEWS.length - 1, Math.round(idxFloat)))];
        if (target && target !== state.view) switchView(target);
        else syncNavSlider(true);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onEnd);
    });
    window.addEventListener('resize', function () { syncNavSlider(true); });
  }

  // ---------- 登录 / 登出 ----------
  function showLogin() {
    $('appView').classList.add('hidden');
    $('loginView').classList.remove('hidden');
    $('loginPass').value = '';
    $('loginPass').focus();
  }
  function showApp(username) {
    $('loginView').classList.add('hidden');
    $('appView').classList.remove('hidden');
    $('whoami').textContent = username ? username : '管理员';
    switchView(state.view);
  }
  $('loginForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var msg = $('loginMsg');
    msg.className = 'msg hidden';
    $('loginBtn').disabled = true;
    fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ username: $('loginUser').value.trim(), password: $('loginPass').value })
    }).then(function (res) {
      return res.json().catch(function () { return { ok: false, error: 'HTTP ' + res.status }; }).then(function (data) {
        if (!res.ok || !data.ok) throw new Error(data.error || '登录失败');
        return data;
      });
    }).then(function (data) {
      $('loginPass').value = '';
      showApp(data.username);
      toast('欢迎回来，' + data.username);
    }).catch(function (err) {
      msg.textContent = err.message;
      msg.className = 'msg bad';
    }).finally(function () {
      $('loginBtn').disabled = false;
    });
  });

  function doLogout() {
    api('/api/admin/logout', { method: 'POST' }).catch(function () {}).finally(function () {
      state.view = 'overview';
      showLogin();
      toast('已退出登录');
    });
  }
  $('logoutBtn').addEventListener('click', doLogout);
  if ($('logoutBtnMobile')) $('logoutBtnMobile').addEventListener('click', doLogout);

  // ---------- 视图切换与折叠 ----------
  function switchView(view) {
    state.view = view;
    var navButtons = document.querySelectorAll('#nav button');
    for (var i = 0; i < navButtons.length; i += 1) {
      navButtons[i].classList.toggle('is-active', navButtons[i].getAttribute('data-view') === view);
    }
    var panels = document.querySelectorAll('[data-panel]');
    for (var j = 0; j < panels.length; j += 1) {
      panels[j].classList.toggle('hidden', panels[j].getAttribute('data-panel') !== view);
    }
    syncNavSlider(false);
    if (view === 'overview') loadOverview();
    if (view === 'users') loadUsers();
    if (view === 'invites') loadInvites();
    if (view === 'feedback') loadFeedback();
    if (view === 'system') loadSystem();
  }
  $('nav').addEventListener('click', function (ev) {
    if (typeof window !== 'undefined' && window.__xaNavDragSkip) return;
    var btn = ev.target.closest('button[data-view]');
    if (btn) switchView(btn.getAttribute('data-view'));
  });
  document.addEventListener('click', function (ev) {
    var goto = ev.target.closest('[data-goto]');
    if (goto) switchView(goto.getAttribute('data-goto'));
  });
  function doRefresh() { switchView(state.view); toast('已刷新'); }
  $('refreshBtn').addEventListener('click', doRefresh);
  if ($('refreshBtnMobile')) $('refreshBtnMobile').addEventListener('click', doRefresh);

  if ($('collapseBtn')) {
    $('collapseBtn').addEventListener('click', function () {
      state.collapsed = !state.collapsed;
      $('appView').classList.toggle('is-collapsed', state.collapsed);
      try { localStorage.setItem('xiaoan_admin_collapsed', state.collapsed ? '1' : '0'); } catch (e) {}
      syncNavSlider(true);
    });
  }

  // ---------- 主题 ----------
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    if ($('themeBtnLabel')) $('themeBtnLabel').textContent = theme === 'dark' ? '纯白模式' : '纯黑模式';
    if ($('themeBtnMobile')) $('themeBtnMobile').textContent = theme === 'dark' ? '纯白' : '深色';
    try { localStorage.setItem('xiaoan_admin_theme', theme); } catch (e) {}
  }
  function toggleTheme() {
    var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  }
  $('themeBtn').addEventListener('click', toggleTheme);
  if ($('themeBtnMobile')) $('themeBtnMobile').addEventListener('click', toggleTheme);

  // ---------- 概览 ----------
  function renderTrend() {
    var d = state.overview;
    if (!d || !$('trendBox')) return;
    var map = {
      registrations: { color: 'var(--accent)', vals: d.trends.registrations || [] },
      feedback: { color: 'var(--star)', vals: d.trends.feedback || [] },
      syncs: { color: 'var(--indigo)', vals: d.trends.syncs || [] }
    };
    var cur = map[state.trendMetric] || map.registrations;
    var vals = cur.vals;
    var max = Math.max.apply(null, vals.concat([1]));
    var start = d.seriesStart;
    var cols = vals.map(function (v, idx) {
      var h = Math.max(8, Math.round((v / max) * 82));
      var day = fmtDay(start + idx * 24 * 3600000);
      return '<div class="trend-col">' +
        '<div class="trend-bar" style="height:' + h + 'px;background:' + cur.color + ';opacity:' + (idx === vals.length - 1 ? '1' : '0.82') + '"><span>' + v + '</span></div>' +
        '<span class="trend-day tabular' + (idx === vals.length - 1 ? ' is-today' : '') + '">' + esc(day) + '</span>' +
      '</div>';
    }).join('');
    $('trendBox').innerHTML = '<div class="trend-bars">' + cols + '</div>';
  }
  function renderClientVersions() {
    var d = state.overview;
    var box = $('clientVersionBox');
    if (!d || !box) return;
    var list = d.clientVersions || [];
    if (!list.length) {
      box.innerHTML = '<div class="empty">暂无注册账号版本数据</div>';
      return;
    }
    var latest = (d.system && d.system.version) ? String(d.system.version).replace(/^v/i, '') : '';
    var total = list.reduce(function (s, item) { return s + Number(item.count || 0); }, 0) || 1;
    box.innerHTML = '<div class="ver-list">' + list.map(function (item) {
      var ver = String(item.version || '未上报 / 旧版');
      var normVer = ver.replace(/^v/i, '');
      var isUnreported = ver.indexOf('未上报') !== -1;
      var isLatest = latest && !isUnreported && normVer === latest;
      var pct = Math.round((Number(item.count || 0) / total) * 100);
      var pill = isUnreported
        ? '<span class="pill muted">未上报</span>'
        : (isLatest ? '<span class="pill good">最新</span>' : '<span class="pill warn">旧版</span>');
      var codeText = item.versionCode != null ? ' (build ' + esc(item.versionCode) + ')' : '';
      return '<div class="ver-row">' +
        '<div class="ver-meta">' +
          '<strong>' + esc(ver) + codeText + '</strong> ' + pill +
          '<span class="spacer"></span>' +
          '<span class="num">' + esc(item.count) + ' 人 · ' + pct + '%</span>' +
        '</div>' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + Math.max(4, pct) + '%"></div></div>' +
      '</div>';
    }).join('') + '</div>';
  }
  if ($('trendSeg')) {
    $('trendSeg').addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-trend]');
      if (!btn) return;
      state.trendMetric = btn.getAttribute('data-trend');
      var btns = $('trendSeg').querySelectorAll('button');
      for (var i = 0; i < btns.length; i += 1) btns[i].classList.toggle('is-active', btns[i] === btn);
      renderTrend();
    });
  }

  function statCard(goto, sqCls, badgeHtml, value, label, foot) {
    return '<button class="stat" type="button" data-goto="' + esc(goto) + '">' +
      '<div class="stat-top"><span class="sq ' + sqCls + '"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="12" cy="12" r="9"/><path d="M12 8v4l2.5 2.5"/></svg></span>' + badgeHtml + '</div>' +
      '<div><div class="stat-value tabular">' + esc(value) + '</div><div class="stat-label">' + esc(label) + '</div><div class="stat-foot">' + foot + '</div></div>' +
    '</button>';
  }

  function loadOverview() {
    $('statGrid').innerHTML = '<div class="loading">加载中…</div>';
    api('/api/admin/overview').then(function (d) {
      state.overview = d;
      var sys = d.system;
      var openFb = d.feedback.open || 0;
      $('statGrid').innerHTML =
        statCard('users', 'blue', '<span class="pill good">合规 ' + d.users.compliant + '</span>', d.users.total, '注册用户', '不合规 <b>' + d.users.nonCompliant + '</b>') +
        statCard('invites', 'green', '<span class="pill info">共 ' + d.invites.total + ' 个</span>', d.invites.available, '可用邀请码', '已用 <b>' + d.invites.used + '</b> 次') +
        statCard('feedback', openFb ? 'red' : 'teal', '<span class="pill ' + (openFb ? 'bad' : 'good') + '">' + (openFb ? '需关注' : '已清零') + '</span>', openFb, '待处理反馈', '总计 <b>' + d.feedback.total + '</b> 条') +
        statCard('system', 'indigo', '<span class="pill info">' + d.sync.profiles + ' 份</span>', fmtBytes(d.sync.bytes), '云端数据', '档案同步存储' + (d.syncV2 ? ' · 快照 <b>' + d.syncV2.snapshots + '</b> 份 (' + fmtBytes(d.syncV2.snapshotBytes) + ')' : '')) +
        statCard('system', 'teal', '<span class="pill ' + (sys.releaseMismatch ? 'bad' : 'good') + '">' + (sys.releaseMismatch ? '清单异常' : '清单一致') + '</span>', textOrMissing(sys.version), '线上版本', 'versionCode <b>' + textOrMissing(sys.versionCode) + '</b>') +
        statCard('system', 'orange', '<span class="pill ' + (sys.apkReady ? 'good' : 'bad') + '">' + (sys.apkReady ? 'APK 就绪' : '缺失') + '</span>', sys.apkReady ? fmtBytes(sys.apkBytes) : '缺失', '安装包', sys.apkReady ? 'APK ' + esc(sys.apkVersion || '') : 'releases/ 目录没有 APK');
      renderTrend();
      renderClientVersions();
      $('fbBadge').textContent = openFb;
      $('fbBadge').classList.toggle('hidden', openFb === 0);
    }).catch(function (err) {
      $('statGrid').innerHTML = '<div class="empty">读取失败：' + esc(err.message) + '</div>';
    });
    loadAnnouncement();
  }

  function loadAnnouncement() {
    if (!$('noticeEnabled')) return;
    api('/api/admin/announcement').then(function (d) {
      var ann = d && d.announcement;
      if (!ann) return;
      $('noticeEnabled').checked = Boolean(ann.enabled);
      $('noticeTitle').value = ann.title || '';
      $('noticeBody').value = ann.body || '';
      if ($('noticeMeta')) {
        $('noticeMeta').textContent = ann.updatedAt
          ? (ann.enabled ? '展示中' : '已暂停') + ' · 更新于 ' + fmtTime(ann.updatedAt) + (ann.updatedBy ? ' (' + ann.updatedBy + ')' : '')
          : '尚未发布公告';
      }
    }).catch(function () {});
  }

  function saveAnnouncement(enabled, title, body) {
    if (!$('noticeSaveBtn')) return;
    $('noticeSaveBtn').disabled = true;
    api('/api/admin/announcement', {
      method: 'POST',
      body: { enabled: enabled, title: title, body: body },
    }).then(function (d) {
      var ann = (d && d.announcement) || {};
      if ($('noticeEnabled')) $('noticeEnabled').checked = Boolean(ann.enabled);
      if ($('noticeTitle')) $('noticeTitle').value = ann.title || '';
      if ($('noticeBody')) $('noticeBody').value = ann.body || '';
      if ($('noticeMeta')) {
        $('noticeMeta').textContent = ann.enabled
          ? '展示中 · 更新于 ' + fmtTime(ann.updatedAt || Date.now())
          : '已下线清空 · ' + fmtTime(ann.updatedAt || Date.now());
      }
      toast(ann.enabled ? '全端公告已发布' : '公告已保存为关闭状态');
    }).catch(function (err) {
      toast(err.message, false);
    }).finally(function () {
      if ($('noticeSaveBtn')) $('noticeSaveBtn').disabled = false;
    });
  }

  if ($('noticeSaveBtn')) {
    $('noticeSaveBtn').addEventListener('click', function () {
      var title = $('noticeTitle') ? $('noticeTitle').value.trim() : '';
      var body = $('noticeBody') ? $('noticeBody').value.trim() : '';
      var enabled = $('noticeEnabled') ? Boolean($('noticeEnabled').checked) : false;
      if (enabled && !title && !body) {
        toast('开启展示前请至少填写标题或正文', false);
        return;
      }
      saveAnnouncement(enabled, title, body);
    });
  }
  if ($('noticeClearBtn')) {
    $('noticeClearBtn').addEventListener('click', function () {
      saveAnnouncement(false, '', '');
    });
  }

  // ---------- 用户 ----------
  function loadUsers() {
    $('userRows').innerHTML = '<tr><td colspan="8" class="loading">加载中…</td></tr>';
    var q = $('userSearch').value.trim();
    var compliant = $('userCompliant').value;
    var url = '/api/admin/users?limit=500';
    if (q) url += '&q=' + encodeURIComponent(q);
    if (compliant) url += '&compliant=' + compliant;
    api(url).then(function (d) {
      state.users = d.users;
      $('usersTotal').textContent = '共 ' + d.total + ' 人' + (q || compliant ? ' · 当前筛选 ' + d.users.length + ' 人' : '');
      if (!d.users.length) {
        $('userRows').innerHTML = '<tr><td colspan="8" class="empty">没有符合条件的用户</td></tr>';
        return;
      }
      $('userRows').innerHTML = d.users.map(function (u) {
        return '<tr>' +
          '<td class="code">' + (esc(u.username) || '<span class="pill muted">无账号名</span>') + '</td>' +
          '<td>' + esc(u.nickname) + '</td>' +
          '<td class="code">' + (u.inviteCode ? '<span class="pill info">' + esc(u.inviteCode) + '</span>' : '<span class="pill muted">老账号</span>') + '</td>' +
          '<td>' + (u.compliant ? '<span class="pill good">合规</span>' : '<span class="pill bad">不合规</span>') + '</td>' +
          '<td class="num">' + fmtTime(u.createdAt) + '</td>' +
          '<td class="num">' + fmtTime(u.syncedAt) + '</td>' +
          '<td class="num">' + fmtBytes(u.syncBytes) + '</td>' +
          '<td class="actions">' +
            '<button class="btn-link" data-user-detail="' + esc(u.id) + '">详情</button>' +
            ' · <button class="btn-link" data-user-toggle="' + esc(u.id) + '" data-compliant="' + (u.compliant ? '0' : '1') + '">' + (u.compliant ? '取消合规' : '恢复合规') + '</button>' +
            ' · <button class="btn-link" data-user-reset="' + esc(u.id) + '" data-username="' + esc(u.username || '') + '" data-nickname="' + esc(u.nickname || '') + '">重置密码</button>' +
            ' · <button class="btn-link" style="color:var(--bad)" data-user-del="' + esc(u.id) + '" data-username="' + esc(u.username || '') + '">删除</button>' +
          '</td></tr>';
      }).join('');
    }).catch(function (err) {
      $('userRows').innerHTML = '<tr><td colspan="8" class="empty">读取失败：' + esc(err.message) + '</td></tr>';
    });
  }
  $('userSearchBtn').addEventListener('click', loadUsers);
  $('userSearch').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') loadUsers(); });
  $('userCompliant').addEventListener('change', loadUsers);

  $('userRows').addEventListener('click', function (ev) {
    var detailBtn = ev.target.closest('[data-user-detail]');
    if (detailBtn) {
      openUserDetailModal(detailBtn.getAttribute('data-user-detail'));
      return;
    }
    var toggle = ev.target.closest('[data-user-toggle]');
    if (toggle) {
      var id = toggle.getAttribute('data-user-toggle');
      var want = toggle.getAttribute('data-compliant') === '1';
      api('/api/admin/users', { method: 'PATCH', body: { id: id, compliant: want } }).then(function () {
        toast(want ? '已标记为合规' : '已取消合规');
        loadUsers();
      }).catch(function (err) { toast(err.message, false); });
      return;
    }
    var resetBtn = ev.target.closest('[data-user-reset]');
    if (resetBtn) {
      confirmResetUserPassword(
        resetBtn.getAttribute('data-user-reset'),
        resetBtn.getAttribute('data-username') || '',
        resetBtn.getAttribute('data-nickname') || ''
      );
      return;
    }
    var del = ev.target.closest('[data-user-del]');
    if (del) {
      var delId = del.getAttribute('data-user-del');
      var username = del.getAttribute('data-username') || '';
      confirmDeleteUser(delId, username);
    }
  });

  function openUserDetailModal(id) {
    if (!id) return;
    openModal('<h3>读取用户详情…</h3><div class="loading">加载中…</div>');
    api('/api/admin/users/' + encodeURIComponent(id) + '/detail').then(function (d) {
      var u = (d && d.detail) || {};
      var st = u.stats || {};
      var recent = Array.isArray(u.recentActivities) ? u.recentActivities : [];
      var ver = u.lastAppVersion ? (esc(u.lastAppVersion) + (u.lastVersionCode ? ' (build ' + esc(u.lastVersionCode) + ')' : '')) : '未上报';
      var recentHtml = recent.length
        ? '<div class="detail-list">' + recent.map(function (item) {
            return '<div class="detail-row"><span><b>' + esc(item.label) + '</b> · ' + esc(item.meta) + '</span><span class="num">' + fmtTime(item.timestamp) + '</span></div>';
          }).join('') + '</div>'
        : '<div class="empty" style="padding:14px">暂无最近练习或专注记录</div>';
      openModal(
        '<h3>' + esc(u.nickname || u.username || u.id) + ' 的学习概况</h3>' +
        '<p class="num">账号：<b>' + esc(u.username || '微信/无账号名') + '</b> · 客户端：' + ver + '<br />最近同步：' + fmtTime(u.syncedAt) + '（' + fmtBytes(u.syncBytes) + '）</p>' +
        '<div class="detail-grid">' +
          '<div class="detail-stat"><strong>' + Number(st.totalQuestions || 0) + ' 题</strong><span>累计练习（' + Number(st.recordsCount || 0) + ' 组）</span></div>' +
          '<div class="detail-stat"><strong>' + Number(st.focusMinutesTotal || 0) + ' 分</strong><span>累计专注（' + Number(st.focusSessionsCount || 0) + ' 次）</span></div>' +
          '<div class="detail-stat"><strong>' + Number(st.mistakesCount || 0) + ' 题</strong><span>错题本（已斩 ' + Number(st.masteredMistakesCount || 0) + '）</span></div>' +
          '<div class="detail-stat"><strong>' + Number(st.planDoneCount || 0) + '/' + Number(st.planTodosCount || 0) + '</strong><span>计划完成</span></div>' +
          '<div class="detail-stat"><strong>' + Number(st.mockExamsCount || 0) + ' 场</strong><span>模考/微模考</span></div>' +
          '<div class="detail-stat"><strong>' + (u.compliant ? '合规' : '待核') + '</strong><span>邀请码 ' + esc(u.inviteCode || '老账号') + '</span></div>' +
        '</div>' +
        '<div style="font-size:12px;font-weight:700;color:var(--text-secondary)">最近 5 条学习动态</div>' +
        recentHtml +
        '<div class="modal-actions"><button class="btn btn-secondary btn-sm" data-modal-close type="button">关闭</button></div>',
        true
      );
    }).catch(function (err) {
      openModal('<h3>读取失败</h3><p>' + esc(err.message) + '</p><div class="modal-actions"><button class="btn btn-secondary btn-sm" data-modal-close type="button">关闭</button></div>');
    });
  }

  function confirmResetUserPassword(id, username, nickname) {
    var label = username ? username + (nickname ? '（' + nickname + '）' : '') : (nickname || id);
    openModal(
      '<h3>重置用户密码</h3>' +
      '<p>为用户 <b>' + esc(label) + '</b> 生成新的登录密码（原密码不可查看，新密码生效后该用户旧登录态会立即失效）。</p>' +
      '<label class="field">指定新密码（可选）' +
        '<input id="resetPwdInput" type="text" autocomplete="off" placeholder="留空则自动生成 8 位随机临时密码；也可输入 ≥6 位新密码" />' +
      '</label>' +
      '<div class="modal-actions">' +
        '<button class="btn btn-secondary btn-sm" data-modal-close type="button">取消</button>' +
        '<button class="btn btn-primary btn-sm" id="confirmResetPwdBtn" type="button">确认重置</button>' +
      '</div>'
    );
    $('confirmResetPwdBtn').addEventListener('click', function () {
      var val = $('resetPwdInput').value.trim();
      if (val && (val.length < 6 || val.length > 128)) {
        toast('新密码长度需在 6 到 128 位之间', false);
        return;
      }
      $('confirmResetPwdBtn').disabled = true;
      api('/api/admin/users/reset-password', {
        method: 'POST',
        body: val ? { id: id, newPassword: val } : { id: id },
      }).then(function (res) {
        var pwd = res.temporaryPassword || '';
        openModal(
          '<h3>密码重置成功</h3>' +
          '<p>账号 <b>' + esc(res.username || label) + '</b> 的临时密码如下（仅本次展示，数据库不保存明文）：</p>' +
          '<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:12px;background:var(--fill);margin:10px 0">' +
            '<code id="resetPwdOut" style="font-size:16px;font-weight:800;letter-spacing:0.06em">' + esc(pwd) + '</code>' +
            '<span class="spacer"></span>' +
            '<button class="btn btn-primary btn-sm" id="copyResetPwdBtn" type="button">复制密码</button>' +
          '</div>' +
          '<div class="modal-actions">' +
            '<button class="btn btn-secondary btn-sm" data-modal-close type="button">完成关闭</button>' +
          '</div>'
        );
        $('copyResetPwdBtn').addEventListener('click', function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(pwd).then(function () { toast('已复制临时密码'); }).catch(function () {});
          }
        });
      }).catch(function (err) {
        $('confirmResetPwdBtn').disabled = false;
        toast(err.message, false);
      });
    });
  }

  function confirmDeleteUser(id, username) {
    if (!username) { toast('该用户没有账号名，无法在后台删除', false); return; }
    openModal(
      '<h3>删除用户「' + esc(username) + '」</h3>' +
      '<p>该操作<b>不可恢复</b>：会同时删除其云端同步数据（练习记录、错题、讲义进度等）。本机数据不受影响。</p>' +
      '<label class="field">输入账号名 <b>' + esc(username) + '</b> 以确认' +
        '<input id="confirmUsername" type="text" autocomplete="off" placeholder="' + esc(username) + '" />' +
      '</label>' +
      '<div class="modal-actions">' +
        '<button class="btn btn-secondary btn-sm" data-modal-close type="button">取消</button>' +
        '<button class="btn btn-danger btn-sm" id="confirmDelBtn" type="button">确认删除</button>' +
      '</div>'
    );
    $('confirmDelBtn').addEventListener('click', function () {
      var typed = $('confirmUsername').value.trim();
      if (typed !== username) { toast('账号名不一致，未删除', false); return; }
      $('confirmDelBtn').disabled = true;
      api('/api/admin/users', { method: 'DELETE', body: { id: id, confirmUsername: typed } }).then(function () {
        closeModal();
        toast('已删除用户 ' + username);
        loadUsers();
      }).catch(function (err) {
        $('confirmDelBtn').disabled = false;
        toast(err.message, false);
      });
    });
  }

  // ---------- 邀请码 ----------
  function inviteState(c) {
    var left = c.maxUses - c.usedCount;
    var expired = c.expiresAt && Number(c.expiresAt) <= Date.now();
    if (c.disabled) return { cls: 'bad', text: '已停用', usable: false };
    if (expired) return { cls: 'warn', text: '已过期', usable: false };
    if (left <= 0) return { cls: 'warn', text: '已用完', usable: false };
    return { cls: 'good', text: '可用', usable: true };
  }
  function renderInvitesTable() {
    var list = state.invites.filter(function (c) {
      var st = inviteState(c);
      if (state.invFilter === 'usable') return st.usable;
      if (state.invFilter === 'exhausted') return !c.disabled && !st.usable;
      if (state.invFilter === 'disabled') return c.disabled;
      return true;
    });
    if (!list.length) {
      $('invRows').innerHTML = '<tr><td colspan="7" class="empty">当前筛选下没有邀请码</td></tr>';
      return;
    }
    $('invRows').innerHTML = list.map(function (c) {
      var st = inviteState(c);
      var pct = Math.min(100, Math.round((c.usedCount / Math.max(1, c.maxUses)) * 100));
      return '<tr>' +
        '<td class="code">' + esc(c.code) + '</td>' +
        '<td class="num"><div class="progress-cell"><div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;background:' + (st.usable ? 'var(--accent)' : 'var(--text-muted)') + '"></div></div><span>' + c.usedCount + '/' + c.maxUses + '</span></div></td>' +
        '<td><span class="pill ' + st.cls + '">' + st.text + '</span></td>' +
        '<td class="num">' + (c.expiresAt ? fmtTime(c.expiresAt) : '永久') + '</td>' +
        '<td>' + (esc(c.note) || '<span class="pill muted">无</span>') + '</td>' +
        '<td class="num">' + fmtTime(c.createdAt) + '</td>' +
        '<td class="actions">' +
          '<button class="btn-link" data-inv-copy="' + esc(c.code) + '">复制</button>' +
          ' · <button class="btn-link" data-inv-toggle="' + esc(c.code) + '" data-disabled="' + (c.disabled ? '0' : '1') + '">' + (c.disabled ? '启用' : '停用') + '</button>' +
        '</td></tr>';
    }).join('');
  }
  function loadInvites() {
    $('invRows').innerHTML = '<tr><td colspan="7" class="loading">加载中…</td></tr>';
    api('/api/admin/invites?limit=500').then(function (d) {
      state.invites = d.codes;
      var usable = d.codes.filter(function (c) { return inviteState(c).usable; }).length;
      $('invSummary').textContent = '共 ' + d.codes.length + ' 个 · 可用 ' + usable + ' 个';
      renderInvitesTable();
    }).catch(function (err) {
      $('invRows').innerHTML = '<tr><td colspan="7" class="empty">读取失败：' + esc(err.message) + '</td></tr>';
    });
  }
  if ($('invPresets')) {
    $('invPresets').addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-preset]');
      if (!btn) return;
      var parts = btn.getAttribute('data-preset').split(',');
      $('invCount').value = parts[0] || '1';
      $('invMaxUses').value = parts[1] || '1';
      $('invDays').value = parts[2] || '0';
      $('invNote').value = parts[3] || '';
      toast('已填入预设，点击「生成邀请码」即可创建');
    });
  }
  if ($('invFilterSeg')) {
    $('invFilterSeg').addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-inv-filter]');
      if (!btn) return;
      state.invFilter = btn.getAttribute('data-inv-filter');
      var btns = $('invFilterSeg').querySelectorAll('button');
      for (var i = 0; i < btns.length; i += 1) btns[i].classList.toggle('is-active', btns[i] === btn);
      renderInvitesTable();
    });
  }
  $('invCreateBtn').addEventListener('click', function () {
    var body = {
      count: Number($('invCount').value || 1),
      maxUses: Number($('invMaxUses').value || 1),
      expiresInDays: Number($('invDays').value || 0),
      note: $('invNote').value.trim()
    };
    $('invCreateBtn').disabled = true;
    api('/api/admin/invites', { method: 'POST', body: body }).then(function (d) {
      var codes = d.codes || [];
      $('invCreated').innerHTML = codes.map(function (c) {
        return '<button type="button" class="pill info code" style="border:0;font-size:13px;padding:5px 11px;cursor:pointer" data-inv-copy="' + esc(c.code) + '">' + esc(c.code) + '</button>';
      }).join('');
      toast('已生成 ' + codes.length + ' 个邀请码');
      loadInvites();
    }).catch(function (err) { toast(err.message, false); }).finally(function () {
      $('invCreateBtn').disabled = false;
    });
  });
  $('invCreated').addEventListener('click', function (ev) {
    var copy = ev.target.closest('[data-inv-copy]');
    if (copy) copyText(copy.getAttribute('data-inv-copy'), '已复制 ' + copy.getAttribute('data-inv-copy'));
  });
  $('invCopyBtn').addEventListener('click', function () {
    var usable = state.invites.filter(function (c) { return inviteState(c).usable; });
    if (!usable.length) { toast('没有可用邀请码', false); return; }
    copyText(usable.map(function (c) { return c.code; }).join('\n'), '已复制 ' + usable.length + ' 个可用邀请码');
  });
  $('invRows').addEventListener('click', function (ev) {
    var copy = ev.target.closest('[data-inv-copy]');
    if (copy) { copyText(copy.getAttribute('data-inv-copy'), '已复制 ' + copy.getAttribute('data-inv-copy')); return; }
    var toggle = ev.target.closest('[data-inv-toggle]');
    if (toggle) {
      var code = toggle.getAttribute('data-inv-toggle');
      var disabled = toggle.getAttribute('data-disabled') === '1';
      api('/api/admin/invites', { method: 'PATCH', body: { code: code, disabled: disabled } }).then(function () {
        toast((disabled ? '已停用 ' : '已启用 ') + code);
        loadInvites();
      }).catch(function (err) { toast(err.message, false); });
    }
  });
  function copyText(text, okMsg) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }).catch(function () { fallbackCopy(text, okMsg); });
    } else {
      fallbackCopy(text, okMsg);
    }
  }
  function fallbackCopy(text, okMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast(okMsg); } catch (e) { toast('复制失败，请手动选中复制', false); }
    ta.remove();
  }

  // ---------- 反馈消息 ----------
  var KIND_MAP = { errata: '勘误', suggestion: '建议', bug: '缺陷', invite: '邀请码申请' };
  var KIND_CLS = { errata: 'warn', suggestion: 'info', bug: 'bad', invite: 'good' };
  var INVITE_RE = /^\[邀请码申请\]\[([^\]]*)\]\s*([\s\S]*?)(?:\s*｜\s*称呼[：:]\s*([\s\S]*))?$/;
  function parseInviteApply(message) {
    var m = INVITE_RE.exec(String(message || ''));
    if (!m) return null;
    return {
      channel: (m[1] || '').trim(),
      contact: (m[2] || '').trim(),
      nickname: (m[3] || '').trim()
    };
  }
  function loadFeedback() {
    $('fbList').innerHTML = '<div class="loading">加载中…</div>';
    var kind = $('fbKind').value;
    var status = $('fbStatus').value;
    var url = '/api/admin/feedback?limit=300';
    if (kind) url += '&kind=' + encodeURIComponent(kind);
    if (status) url += '&status=' + encodeURIComponent(status);
    api(url).then(function (d) {
      state.feedback = d.entries;
      var open = d.entries.filter(function (e) { return e.status === 'open'; }).length;
      $('fbSummary').textContent = '共 ' + d.total + ' 条 · 当前 ' + d.entries.length + ' 条 · 待处理 ' + open + ' 条';
      if (!d.entries.length) {
        $('fbList').innerHTML = '<div class="empty">没有符合条件的反馈</div>';
        return;
      }
      $('fbList').innerHTML = d.entries.map(function (e) {
        var handled = e.status === 'handled';
        var inv = e.kind === 'invite' ? parseInviteApply(e.message) : null;
        return '<div class="fb">' +
          '<div class="fb-head">' +
            '<span class="pill ' + (KIND_CLS[e.kind] || 'muted') + '">' + esc(KIND_MAP[e.kind] || e.kind) + '</span>' +
            '<span class="pill ' + (handled ? 'good' : 'bad') + '">' + (handled ? '已处理' : '待处理') + '</span>' +
            '<span class="fb-time">' + fmtTime(e.createdAt) + '</span>' +
          '</div>' +
          '<div class="fb-msg">' + esc(e.message) + '</div>' +
          '<div class="fb-meta">' +
            (inv
              ? '渠道：' + (esc(inv.channel) || '未填') +
                ' · 联系方式：' + (esc(inv.contact) || '未填') +
                (inv.nickname ? ' · 称呼：' + esc(inv.nickname) : '')
              : '对象：' + (esc(e.targetTitle) || esc(e.targetId) || '未指定')) +
            ' · 版本：' + (esc(e.appVersion) || '—') +
            (e.handledAt ? ' · 处理于 ' + fmtTime(e.handledAt) : '') +
          '</div>' +
          '<div class="fb-note">' +
            '<div class="fb-note-row">' +
              '<input type="text" data-fb-note="' + esc(e.id) + '" value="' + esc(e.adminNote || '') + '" placeholder="处理备注（如：已核对，下版修正）" maxlength="500" />' +
              '<button class="btn btn-secondary btn-sm" data-fb-save="' + esc(e.id) + '" type="button">存备注</button>' +
              (e.kind === 'invite' && !handled
                ? '<button class="btn btn-soft btn-sm" data-fb-issue="' + esc(e.id) + '" data-fb-label="' + esc(inv ? ((inv.channel || '官网') + '·' + (inv.nickname || inv.contact || '申请')) : '邀请码申请') + '" type="button">生成并复制邀请码</button>'
                : '') +
              (e.kind === 'errata'
                ? '<button class="btn btn-soft btn-sm" data-fb-patch="' + esc(e.id) + '" type="button">转为勘误补丁</button>'
                : '') +
              '<button class="btn ' + (handled ? 'btn-secondary' : 'btn-primary') + ' btn-sm" data-fb-toggle="' + esc(e.id) + '" data-status="' + (handled ? 'open' : 'handled') + '" type="button">' + (handled ? '退回待处理' : '标记已处理') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('');
    }).catch(function (err) {
      $('fbList').innerHTML = '<div class="empty">读取失败：' + esc(err.message) + '</div>';
    });
  }
  $('fbFilterBtn').addEventListener('click', loadFeedback);
  $('fbKind').addEventListener('change', loadFeedback);
  $('fbStatus').addEventListener('change', loadFeedback);
  $('fbList').addEventListener('click', function (ev) {
    var save = ev.target.closest('[data-fb-save]');
    if (save) {
      var saveId = save.getAttribute('data-fb-save');
      var noteEl = document.querySelector('[data-fb-note="' + saveId + '"]');
      api('/api/admin/feedback', { method: 'PATCH', body: { id: saveId, adminNote: noteEl ? noteEl.value : '' } }).then(function () {
        toast('备注已保存');
      }).catch(function (err) { toast(err.message, false); });
      return;
    }
    var issue = ev.target.closest('[data-fb-issue]');
    if (issue) {
      var issueId = issue.getAttribute('data-fb-issue');
      var label = issue.getAttribute('data-fb-label') || '邀请码申请';
      issue.disabled = true;
      api('/api/admin/invites', { method: 'POST', body: { count: 1, maxUses: 1, expiresInDays: 0, note: label } }).then(function (invRes) {
        var code = (invRes.codes && invRes.codes[0] && invRes.codes[0].code) || '';
        if (!code) throw new Error('未能生成邀请码');
        copyText(code, '已生成并复制邀请码 ' + code);
        return api('/api/admin/feedback', {
          method: 'PATCH',
          body: { id: issueId, status: 'handled', adminNote: '已发邀请码 ' + code }
        });
      }).then(function () {
        loadFeedback();
        refreshBadge();
      }).catch(function (err) {
        issue.disabled = false;
        toast(err.message, false);
      });
      return;
    }
    var patchBtn = ev.target.closest('[data-fb-patch]');
    if (patchBtn) {
      var patchId = patchBtn.getAttribute('data-fb-patch');
      var fbEntry = state.feedback.filter(function (x) { return x.id === patchId; })[0];
      if (!fbEntry) return;
      openModal(
        '<h3 class="modal-title">发布轻量勘误补丁</h3>' +
        '<p class="modal-sub">仅同步题号对应勘误补充文案，不改动随包题库。</p>' +
        '<form id="errataPatchForm" class="stack">' +
          '<label class="field"><span>题号 (questionId)</span><input id="epQid" type="text" required maxlength="100" value="' + esc(fbEntry.targetId || '') + '" placeholder="如 ic_0123 / lg_45" /></label>' +
          '<label class="field"><span>模块名称</span><input id="epMod" type="text" maxlength="80" value="' + esc(fbEntry.targetTitle || '') + '" placeholder="如 逻辑填空" /></label>' +
          '<label class="field"><span>勘误要点（展示给用户）</span><textarea id="epNote" rows="3" required maxlength="600">' + esc(fbEntry.message || '') + '</textarea></label>' +
          '<label class="field"><span>核验依据/出处（可选）</span><input id="epSrc" type="text" maxlength="200" placeholder="如 《现代汉语词典》第7版 / 官方真题校对" /></label>' +
          '<div class="modal-actions">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-modal-close="1">取消</button>' +
            '<button type="submit" class="btn btn-primary btn-sm">发布勘误补丁</button>' +
          '</div>' +
        '</form>',
        false
      );
      if ($('errataPatchForm')) {
        $('errataPatchForm').addEventListener('submit', function (subEv) {
          subEv.preventDefault();
          var qid = $('epQid').value.trim();
          var note = $('epNote').value.trim();
          if (!qid || !note) return;
          api('/api/admin/errata', {
            method: 'PUT',
            body: {
              questionId: qid,
              moduleTitle: $('epMod').value.trim(),
              correctionNote: note,
              verifiedSource: $('epSrc').value.trim()
            }
          }).then(function () {
            toast('勘误补丁已发布：' + qid);
            closeModal();
            return api('/api/admin/feedback', {
              method: 'PATCH',
              body: { id: patchId, status: 'handled', adminNote: '已转为线上勘误补丁 ' + qid }
            });
          }).then(function () {
            loadFeedback();
            refreshBadge();
          }).catch(function (err) { toast(err.message, false); });
        });
      }
      return;
    }
    var toggle = ev.target.closest('[data-fb-toggle]');
    if (toggle) {
      var toggleId = toggle.getAttribute('data-fb-toggle');
      var status = toggle.getAttribute('data-status');
      api('/api/admin/feedback', { method: 'PATCH', body: { id: toggleId, status: status } }).then(function () {
        toast(status === 'handled' ? '已标记为已处理' : '已退回待处理');
        loadFeedback();
        refreshBadge();
      }).catch(function (err) { toast(err.message, false); });
    }
  });
  function refreshBadge() {
    api('/api/admin/overview').then(function (d) {
      $('fbBadge').textContent = d.feedback.open;
      $('fbBadge').classList.toggle('hidden', d.feedback.open === 0);
    }).catch(function () {});
  }

  // ---------- 系统与操作审计日志 ----------
  var AUDIT_ACTION_LABELS = {
    admin_login: '登录后台',
    create_invites: '生成邀请码',
    toggle_invite: '启停邀请码',
    toggle_user_compliant: '变更合规态',
    reset_user_password: '重置密码',
    delete_user: '删除用户',
    update_feedback: '处理反馈',
    update_announcement: '更新公告',
    publish_errata_patch: '发布勘误补丁',
    delete_errata_patch: '下线勘误补丁',
  };
  function loadSystem() {
    $('sysKv').innerHTML = '<div class="loading">加载中…</div>';
    api('/api/admin/overview').then(function (d) {
      var s = d.system;
      var rows = [
        ['blue', '线上版本', textOrMissing(s.version) + '（versionCode ' + textOrMissing(s.versionCode) + '）'],
        ['green', '安装包', s.apkReady ? fmtBytes(s.apkBytes) + ' · ' + (s.apkVersion || '') : '缺失'],
        ['teal', '发版一致性', s.releaseMismatch ? '清单与实际 APK 不一致' : '一致'],
        ['indigo', '存储引擎', s.storageEngine],
        ['orange', '限流与会话', '限流桶 ' + s.rateLimitBuckets + ' · 管理员会话 ' + s.adminSessions],
        ['blue', '微信登录', s.wechatConfigured ? '已配置' : '未配置（接口保留，返回 501）'],
        ['green', '云端数据', fmtBytes(d.sync.bytes) + ' / ' + d.sync.profiles + ' 份'],
        ['teal', '统计时间', fmtTime(d.now)]
      ];
      $('sysKv').innerHTML = rows.map(function (r) {
        return '<div class="kv-row">' +
          '<span class="sq ' + r[0] + '"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></span>' +
          '<div class="kv-body"><dt>' + esc(r[1]) + '</dt><dd>' + esc(r[2]) + '</dd></div>' +
        '</div>';
      }).join('');
    }).catch(function (err) {
      $('sysKv').innerHTML = '<div class="empty">读取失败：' + esc(err.message) + '</div>';
    });
    if ($('auditRows')) {
      $('auditRows').innerHTML = '<tr><td colspan="5" class="loading">加载中…</td></tr>';
      api('/api/admin/audit-logs?limit=50').then(function (d) {
        var logs = Array.isArray(d && d.logs) ? d.logs : [];
        if (!logs.length) {
          $('auditRows').innerHTML = '<tr><td colspan="5" class="empty">暂无管理员操作记录</td></tr>';
          return;
        }
        $('auditRows').innerHTML = logs.map(function (log) {
          return '<tr>' +
            '<td class="num">' + fmtTime(log.createdAt) + '</td>' +
            '<td class="code">' + esc(log.actor || 'admin') + '</td>' +
            '<td><span class="pill info">' + esc(AUDIT_ACTION_LABELS[log.action] || log.action) + '</span></td>' +
            '<td class="code">' + esc(log.target || '—') + '</td>' +
            '<td>' + esc(log.detail || '—') + '</td>' +
          '</tr>';
        }).join('');
      }).catch(function (err) {
        $('auditRows').innerHTML = '<tr><td colspan="5" class="empty">读取失败：' + esc(err.message) + '</td></tr>';
      });
    }
    if ($('errataPatchRows')) {
      $('errataPatchRows').innerHTML = '<tr><td colspan="5" class="loading">加载中…</td></tr>';
      api('/api/admin/errata').then(function (d) {
        var list = Array.isArray(d && d.patches) ? d.patches : [];
        if ($('errataPatchMeta')) $('errataPatchMeta').textContent = '共 ' + list.length + ' 条轻量勘误补丁';
        if (!list.length) {
          $('errataPatchRows').innerHTML = '<tr><td colspan="5" class="empty">暂无已发布的轻量勘误补丁</td></tr>';
          return;
        }
        $('errataPatchRows').innerHTML = list.map(function (p) {
          return '<tr>' +
            '<td class="code">' + esc(p.questionId) + '</td>' +
            '<td>' + esc(p.moduleTitle || '—') + '</td>' +
            '<td>' + esc(p.correctionNote) + (p.verifiedSource ? '<div class="card-sub">依据：' + esc(p.verifiedSource) + '</div>' : '') + '</td>' +
            '<td class="num">' + fmtTime(p.updatedAt) + '</td>' +
            '<td><button class="btn btn-secondary btn-sm" type="button" data-del-patch="' + esc(p.questionId) + '">下线</button></td>' +
          '</tr>';
        }).join('');
      }).catch(function (err) {
        $('errataPatchRows').innerHTML = '<tr><td colspan="5" class="empty">读取失败：' + esc(err.message) + '</td></tr>';
      });
    }
    if ($('diagRows')) {
      $('diagRows').innerHTML = '<tr><td colspan="5" class="loading">加载中…</td></tr>';
      api('/api/admin/diagnostics?limit=30').then(function (d) {
        var sum = (d && d.summary) || {};
        if ($('diagSummaryText')) {
          var vers = sum.byVersion ? Object.keys(sum.byVersion).map(function (k) { return k + '(' + sum.byVersion[k] + ')'; }).join(' · ') : '—';
          $('diagSummaryText').textContent = '近 24 小时 ' + (sum.last24h || 0) + ' 条 · 累计缓冲 ' + (sum.total || 0) + ' 条 · 版本分布：' + vers;
        }
        var entries = Array.isArray(d && d.entries) ? d.entries : [];
        if (!entries.length) {
          $('diagRows').innerHTML = '<tr><td colspan="5" class="empty">暂无客户端脱敏诊断上报</td></tr>';
          return;
        }
        $('diagRows').innerHTML = entries.map(function (item) {
          return '<tr>' +
            '<td class="num">' + fmtTime(item.receivedAt || item.createdAt) + '</td>' +
            '<td class="code">' + esc(item.appVersion) + '</td>' +
            '<td>' + esc(item.scope) + '</td>' +
            '<td>' + esc((item.platform || 'web') + ' / ' + (item.syncStatus || 'idle')) + '</td>' +
            '<td>' + esc(item.errorMessage) + '</td>' +
          '</tr>';
        }).join('');
      }).catch(function (err) {
        $('diagRows').innerHTML = '<tr><td colspan="5" class="empty">读取失败：' + esc(err.message) + '</td></tr>';
      });
    }
  }
  if ($('errataPatchRows')) {
    $('errataPatchRows').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-del-patch]');
      if (!btn) return;
      var qid = btn.getAttribute('data-del-patch');
      api('/api/admin/errata?questionId=' + encodeURIComponent(qid), { method: 'DELETE' }).then(function () {
        toast('已下线勘误补丁 ' + qid);
        loadSystem();
      }).catch(function (err) { toast(err.message, false); });
    });
  }
  $('sysRefreshBtn').addEventListener('click', loadSystem);

  // ---------- 弹窗 ----------
  function openModal(html, wide) {
    if ($('modalBox').classList) {
      $('modalBox').classList.toggle('modal-wide', Boolean(wide));
    }
    $('modalBox').innerHTML = html;
    $('modalHost').classList.remove('hidden');
    var input = $('modalBox').querySelector('input');
    if (input) input.focus();
  }
  function closeModal() {
    $('modalHost').classList.add('hidden');
    $('modalBox').innerHTML = '';
  }
  $('modalHost').addEventListener('click', function (ev) {
    if (ev.target === $('modalHost') || ev.target.closest('[data-modal-close]')) closeModal();
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !$('modalHost').classList.contains('hidden')) closeModal();
  });

  // ---------- 启动 ----------
  try { applyTheme(localStorage.getItem('xiaoan_admin_theme') === 'dark' ? 'dark' : 'light'); } catch (e) { applyTheme('light'); }
  try {
    if (localStorage.getItem('xiaoan_admin_collapsed') === '1') {
      state.collapsed = true;
      $('appView').classList.add('is-collapsed');
    }
  } catch (e) {}
  bindNavDrag();
  api('/api/admin/session').then(function (d) {
    showApp(d.username);
  }).catch(function () {
    showLogin();
  });
})();
