(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var state = { view: 'overview', overview: null, users: [], invites: [], feedback: [] };

  // ---------- 工具 ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // 清单缺失（releases.json 不存在 / 版本字段为空）时统一显示「未配置」，
  // 旧实现直接拼 sys.version / sys.versionCode，后台会显示 "null（versionCode null）"。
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
    var el = document.createElement('div');
    el.className = 'toast ' + (ok === false ? 'bad' : 'ok');
    el.textContent = text;
    host.appendChild(el);
    window.setTimeout(function () { el.remove(); }, 2600);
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
    $('whoami').textContent = username ? '管理员 · ' + username : '';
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

  $('logoutBtn').addEventListener('click', function () {
    api('/api/admin/logout', { method: 'POST' }).catch(function () {}).finally(function () {
      state.view = 'overview';
      showLogin();
      toast('已退出登录');
    });
  });

  // ---------- 视图切换 ----------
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
    if (view === 'overview') loadOverview();
    if (view === 'users') loadUsers();
    if (view === 'invites') loadInvites();
    if (view === 'feedback') loadFeedback();
    if (view === 'system') loadSystem();
  }
  $('nav').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-view]');
    if (btn) switchView(btn.getAttribute('data-view'));
  });
  document.addEventListener('click', function (ev) {
    var goto = ev.target.closest('[data-goto]');
    if (goto) switchView(goto.getAttribute('data-goto'));
  });
  $('refreshBtn').addEventListener('click', function () { switchView(state.view); toast('已刷新'); });

  // ---------- 主题 ----------
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    $('themeBtn').textContent = theme === 'dark' ? '浅色' : '深色';
    try { localStorage.setItem('xiaoan_admin_theme', theme); } catch (e) {}
  }
  $('themeBtn').addEventListener('click', function () {
    applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });

  // ---------- 概览 ----------
  function trendRow(name, buckets) {
    var max = Math.max.apply(null, buckets.concat([1]));
    var bars = buckets.map(function (v) {
      var h = Math.max(3, Math.round((v / max) * 54));
      return '<div class="trend-bar" style="height:' + h + 'px"><span>' + v + '</span></div>';
    }).join('');
    return '<div class="trend-row"><div class="trend-name">' + esc(name) + '</div><div class="trend-bars">' + bars + '</div></div>';
  }
  function loadOverview() {
    $('statGrid').innerHTML = '<div class="loading">加载中…</div>';
    api('/api/admin/overview').then(function (d) {
      state.overview = d;
      var sys = d.system;
      $('statGrid').innerHTML =
        statCard('注册用户', d.users.total, '合规 <b>' + d.users.compliant + '</b> · 不合规 <b>' + d.users.nonCompliant + '</b>') +
        statCard('可用邀请码', d.invites.available, '共 <b>' + d.invites.total + '</b> 个 · 已用 <b>' + d.invites.used + '</b> 次') +
        statCard('待处理反馈', d.feedback.open, '共 <b>' + d.feedback.total + '</b> 条') +
        statCard('云端数据', fmtBytes(d.sync.bytes), '<b>' + d.sync.profiles + '</b> 份同步档案') +
        statCard('线上版本', textOrMissing(sys.version), 'versionCode <b>' + textOrMissing(sys.versionCode) + '</b>' + (sys.releaseMismatch ? ' · <span style="color:var(--bad)">清单不一致</span>' : '')) +
        statCard('安装包', sys.apkReady ? fmtBytes(sys.apkBytes) : '缺失', sys.apkReady ? 'APK ' + esc(sys.apkVersion || '') : 'releases/ 目录没有 APK');
      var start = d.seriesStart;
      var axis = '';
      for (var i = 0; i < d.days; i += 1) axis += '<span>' + fmtDay(start + i * 24 * 3600_000) + '</span>';
      $('trendBox').innerHTML =
        trendRow('新注册', d.trends.registrations) +
        trendRow('反馈', d.trends.feedback) +
        trendRow('同步', d.trends.syncs) +
        '<div class="trend-axis"><div></div><div>' + axis + '</div></div>';
      $('fbBadge').textContent = d.feedback.open;
      $('fbBadge').classList.toggle('hidden', d.feedback.open === 0);
    }).catch(function (err) {
      $('statGrid').innerHTML = '<div class="empty">读取失败：' + esc(err.message) + '</div>';
    });
  }
  function statCard(label, value, foot) {
    return '<div class="stat"><div class="stat-label">' + esc(label) + '</div>' +
      '<div class="stat-value tabular">' + esc(value) + '</div>' +
      '<div class="stat-foot">' + foot + '</div></div>';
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
          '<td class="code">' + (esc(u.inviteCode) || '<span class="pill muted">老账号</span>') + '</td>' +
          '<td>' + (u.compliant ? '<span class="pill good">合规</span>' : '<span class="pill bad">不合规</span>') + '</td>' +
          '<td class="num">' + fmtTime(u.createdAt) + '</td>' +
          '<td class="num">' + fmtTime(u.syncedAt) + '</td>' +
          '<td class="num">' + fmtBytes(u.syncBytes) + '</td>' +
          '<td class="actions">' +
            '<button class="btn-link" data-user-toggle="' + esc(u.id) + '" data-compliant="' + (u.compliant ? '0' : '1') + '">' + (u.compliant ? '取消合规' : '恢复合规') + '</button>' +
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
    var del = ev.target.closest('[data-user-del]');
    if (del) {
      var delId = del.getAttribute('data-user-del');
      var username = del.getAttribute('data-username') || '';
      confirmDeleteUser(delId, username);
    }
  });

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
  function loadInvites() {
    $('invRows').innerHTML = '<tr><td colspan="7" class="loading">加载中…</td></tr>';
    api('/api/admin/invites?limit=500').then(function (d) {
      state.invites = d.codes;
      var usable = d.codes.filter(function (c) { return inviteState(c).usable; }).length;
      $('invSummary').textContent = '共 ' + d.codes.length + ' 个 · 可用 ' + usable + ' 个';
      if (!d.codes.length) {
        $('invRows').innerHTML = '<tr><td colspan="7" class="empty">还没有邀请码，先在上面生成几个</td></tr>';
        return;
      }
      $('invRows').innerHTML = d.codes.map(function (c) {
        var st = inviteState(c);
        return '<tr>' +
          '<td class="code">' + esc(c.code) + '</td>' +
          '<td class="num">' + c.usedCount + ' / ' + c.maxUses + '</td>' +
          '<td><span class="pill ' + st.cls + '">' + st.text + '</span></td>' +
          '<td class="num">' + (c.expiresAt ? fmtTime(c.expiresAt) : '永久') + '</td>' +
          '<td>' + (esc(c.note) || '<span class="pill muted">无</span>') + '</td>' +
          '<td class="num">' + fmtTime(c.createdAt) + '</td>' +
          '<td class="actions">' +
            '<button class="btn-link" data-inv-copy="' + esc(c.code) + '">复制</button>' +
            ' · <button class="btn-link" data-inv-toggle="' + esc(c.code) + '" data-disabled="' + (c.disabled ? '0' : '1') + '">' + (c.disabled ? '启用' : '停用') + '</button>' +
          '</td></tr>';
      }).join('');
    }).catch(function (err) {
      $('invRows').innerHTML = '<tr><td colspan="7" class="empty">读取失败：' + esc(err.message) + '</td></tr>';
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
        return '<span class="pill info code" style="font-size:13px;padding:5px 11px">' + esc(c.code) + '</span>';
      }).join('');
      toast('已生成 ' + codes.length + ' 个邀请码');
      loadInvites();
    }).catch(function (err) { toast(err.message, false); }).finally(function () {
      $('invCreateBtn').disabled = false;
    });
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
    if (navigator.clipboard && navigator.clipboard.writeText) {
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
  // 官网邀请码申请表复用 /api/feedback，message 形如「[邀请码申请][小红书] wx_abc ｜ 称呼：小明」。
  // 解析失败时整条原样显示，不丢信息。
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
              '<button class="btn btn-soft btn-sm" data-fb-save="' + esc(e.id) + '" type="button">存备注</button>' +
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

  // ---------- 系统 ----------
  function loadSystem() {
    $('sysKv').innerHTML = '<div class="loading">加载中…</div>';
    api('/api/admin/overview').then(function (d) {
      var s = d.system;
      var rows = [
        ['线上版本', textOrMissing(s.version) + '（versionCode ' + textOrMissing(s.versionCode) + '）'],
        ['安装包', s.apkReady ? fmtBytes(s.apkBytes) + ' · ' + (s.apkVersion || '') : '缺失'],
        ['发版一致性', s.releaseMismatch ? '清单与实际 APK 不一致' : '一致'],
        ['存储引擎', s.storageEngine],
        ['限流桶', String(s.rateLimitBuckets)],
        ['管理员会话', String(s.adminSessions)],
        ['微信登录', s.wechatConfigured ? '已配置' : '未配置（接口保留，返回 501）'],
        ['云端数据', fmtBytes(d.sync.bytes) + ' / ' + d.sync.profiles + ' 份'],
        ['统计时间', fmtTime(d.now)]
      ];
      $('sysKv').innerHTML = rows.map(function (r) {
        return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>';
      }).join('');
    }).catch(function (err) {
      $('sysKv').innerHTML = '<div class="empty">读取失败：' + esc(err.message) + '</div>';
    });
  }
  $('sysRefreshBtn').addEventListener('click', loadSystem);

  // ---------- 弹窗 ----------
  function openModal(html) {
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
  api('/api/admin/session').then(function (d) {
    showApp(d.username);
  }).catch(function () {
    showLogin();
  });
})();
