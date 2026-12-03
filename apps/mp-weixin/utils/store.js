const core = require('../core/index.js');

const STORAGE_KEY = 'xingce_mp_payload_v2';
let cached = null;

function load() {
  if (cached) return cached;
  try {
    const raw = wx.getStorageSync(STORAGE_KEY);
    if (raw) {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      cached = {
        ...core.createEmptyPayload(),
        ...parsed,
        preferences: { ...core.DEFAULT_PREFERENCES, ...(parsed.preferences || {}) },
      };
      return cached;
    }
  } catch (e) {
    // ignore
  }
  cached = core.createEmptyPayload();
  return cached;
}

function save(next) {
  cached = next;
  try {
    wx.setStorageSync(STORAGE_KEY, JSON.stringify(next));
  } catch (e) {
    // ignore
  }
  return cached;
}

function getPayload() {
  return load();
}

function applyNavigationTheme(theme) {
  const isDark = theme === 'dark';
  wx.setNavigationBarColor({
    frontColor: isDark ? '#ffffff' : '#000000',
    backgroundColor: isDark ? '#000000' : '#F6F6F7',
    animation: { duration: 150, timingFunc: 'easeIn' },
  });
}

function updatePreferences(patch) {
  const prev = load();
  const next = {
    ...prev,
    updatedAt: Date.now(),
    preferences: { ...prev.preferences, ...patch },
  };
  save(next);
  if (patch.theme) applyNavigationTheme(patch.theme);
  return next;
}

function addSessionResult(record, mistakes) {
  const prev = load();
  const next = {
    ...prev,
    updatedAt: Date.now(),
    records: [record, ...prev.records].slice(0, 600),
    mistakes: [...(mistakes || []), ...prev.mistakes].slice(0, 400),
  };
  return save(next);
}

function toggleMistakeMastered(id) {
  const prev = load();
  const next = {
    ...prev,
    updatedAt: Date.now(),
    mistakes: prev.mistakes.map((m) => (m.id === id ? { ...m, mastered: !m.mastered } : m)),
  };
  return save(next);
}

function addFocusSession(session) {
  const prev = load();
  const next = {
    ...prev,
    updatedAt: Date.now(),
    focusSessions: [session, ...prev.focusSessions].slice(0, 300),
  };
  return save(next);
}

function addCognitiveScore(score) {
  const prev = load();
  const next = {
    ...prev,
    updatedAt: Date.now(),
    cognitiveScores: [score, ...prev.cognitiveScores].slice(0, 400),
  };
  return save(next);
}

function clearRecords() {
  const prev = load();
  const next = {
    ...core.createEmptyPayload(),
    preferences: prev.preferences,
    updatedAt: Date.now(),
  };
  return save(next);
}

function syncWithServer() {
  return new Promise((resolve, reject) => {
    const local = load();
    const serverUrl = (local.preferences.serverUrl || '').trim().replace(/\/+$/, '');
    const syncKey = (local.preferences.syncKey || '').trim();
    if (!serverUrl || !syncKey) {
      reject(new Error('请先填写服务器地址与同步口令'));
      return;
    }
    wx.request({
      url: `${serverUrl}/api/sync`,
      method: 'POST',
      header: { 'Content-Type': 'application/json' },
      data: { key: syncKey, payload: local },
      success(res) {
        if (res.statusCode === 200 && res.data && res.data.ok && res.data.payload) {
          const merged = core.mergeSyncPayloads(local, res.data.payload);
          merged.preferences = {
            ...merged.preferences,
            serverUrl: local.preferences.serverUrl,
            syncKey: local.preferences.syncKey,
          };
          save(merged);
          resolve(merged);
        } else {
          reject(new Error((res.data && res.data.error) || `HTTP ${res.statusCode}`));
        }
      },
      fail(err) {
        reject(new Error(err.errMsg || '网络请求失败'));
      },
    });
  });
}

module.exports = {
  load,
  getPayload,
  applyNavigationTheme,
  updatePreferences,
  addSessionResult,
  toggleMistakeMastered,
  addFocusSession,
  addCognitiveScore,
  clearRecords,
  syncWithServer,
};
