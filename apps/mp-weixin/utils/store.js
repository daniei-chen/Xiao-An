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
        // 老存档里改名前的旧 id（视如敝履 / 百家齐放）要与当前 id 视为同一条，
        // 否则「复习完仍待复习」、同步也会把旧键反复带回。
        idiomProgress: core.normalizeIdiomProgress(
          parsed.idiomProgress && typeof parsed.idiomProgress === 'object' ? parsed.idiomProgress : {}
        ),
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
    // 删除水位：云端据此丢弃水位之前的学习数据。不写这一条，点「清空」后任意一次同步
    // 都会把旧记录全部合并回来（与 Web 端 clearLocalRecords 语义对齐）。
    resetAt: Date.now(),
    preferences: prev.preferences,
    // 资料（昵称/头像）与学习记录无关，与 Web 端一致地保留。
    profile: prev.profile,
    // 个人词条与申论收藏/掌握不参与水位过滤（没有时间戳），清空学习记录时明确保留，
    // 否则下一次同步会被云端原样带回来。成语经验值与最佳连击同理（取最大，清 0 即复活）。
    customIdioms: prev.customIdioms || [],
    shenlunSavedIds: prev.shenlunSavedIds || [],
    shenlunMasteredIds: prev.shenlunMasteredIds || [],
    idiomXp: prev.idiomXp || 0,
    idiomBestStreak: prev.idiomBestStreak || 0,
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
          // 本机存档的 resetAt 可能是「时钟快时清空、之后校正」留下的未来值：按 clamp 处理
          // 才能让清空继续生效；远端来的未来水位仍走默认严格口径（判 0，防止一票清空）。
          const merged = core.mergeSyncPayloads(local, res.data.payload, { localResetAt: 'clamp' });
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
