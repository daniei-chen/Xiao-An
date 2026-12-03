const core = require('../../core/index.js');
const store = require('../../utils/store.js');

Page({
  data: {
    theme: 'light',
    prefs: core.DEFAULT_PREFERENCES,
    syncMsg: '',
    cheatsheetOpen: false,
    csTab: 'pct',
    pctList: core.PERCENT_FRACTIONS,
    powList: core.POWER_TABLE.filter((p) => p.base >= 11 || p.cube !== null),
    formulaList: core.CORE_FORMULAS,
  },
  onShow() {
    const p = store.getPayload();
    store.applyNavigationTheme(p.preferences.theme);
    this.setData({ theme: p.preferences.theme, prefs: p.preferences });
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setSelected(3);
    }
  },
  onThemeSwitch(e) {
    const next = e.detail.value ? 'dark' : 'light';
    const updated = store.updatePreferences({ theme: next });
    this.setData({ theme: next, prefs: updated.preferences });
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().syncMeta();
    }
  },
  toggleKeypadOrder() {
    const next = this.data.prefs.keypadOrder === 'asc' ? 'desc' : 'asc';
    const updated = store.updatePreferences({ keypadOrder: next });
    this.setData({ prefs: updated.preferences });
  },
  onQuickFeedbackSwitch(e) {
    const updated = store.updatePreferences({ quickFeedback: e.detail.value });
    this.setData({ prefs: updated.preferences });
  },
  onServerUrlInput(e) {
    const updated = store.updatePreferences({ serverUrl: e.detail.value });
    this.setData({ prefs: updated.preferences });
  },
  onSyncKeyInput(e) {
    const updated = store.updatePreferences({ syncKey: e.detail.value });
    this.setData({ prefs: updated.preferences });
  },
  onSyncNow() {
    this.setData({ syncMsg: '正在同步...' });
    store
      .syncWithServer()
      .then(() => {
        this.setData({ syncMsg: `同步成功 · ${new Date().toLocaleTimeString()}` });
      })
      .catch((err) => {
        this.setData({ syncMsg: `同步失败：${err.message}` });
      });
  },
  onClearRecords() {
    wx.showModal({
      title: '确认清空',
      content: '将清空本地刷题统计、错题本和专注记录（保留偏好设置）',
      success: (res) => {
        if (res.confirm) {
          store.clearRecords();
          wx.showToast({ title: '已清空', icon: 'success' });
        }
      },
    });
  },
  openCheatsheet() {
    this.setData({ cheatsheetOpen: true });
  },
  closeCheatsheet() {
    this.setData({ cheatsheetOpen: false });
  },
  setCsTab(e) {
    this.setData({ csTab: e.currentTarget.dataset.t });
  },
});
