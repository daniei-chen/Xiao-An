const core = require('../../core/index.js');
const store = require('../../utils/store.js');

function formatSec(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

Page({
  data: {
    theme: 'light',
    presets: core.FOCUS_PRESETS,
    presetId: 'data_20',
    activeLabel: '资料分析考场计时',
    totalSec: 1200,
    remainSec: 1200,
    timeDisplay: '20:00',
    running: false,
    note: '',
    sessions: [],
  },
  onShow() {
    const p = store.getPayload();
    store.applyNavigationTheme(p.preferences.theme);
    this.refreshSessions(p);
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setSelected(1);
    }
  },
  onUnload() {
    if (this._timer) clearInterval(this._timer);
  },
  refreshSessions(payload) {
    const list = payload.focusSessions.slice(0, 8).map((s) => ({
      ...s,
      minutesText: `${Math.max(1, Math.round(s.actualSeconds / 60))} 分钟`,
    }));
    this.setData({ theme: payload.preferences.theme, sessions: list });
  },
  onNoteInput(e) {
    this.setData({ note: e.detail.value });
  },
  onSelectPreset(e) {
    if (this._timer) clearInterval(this._timer);
    const { id, min, label } = e.currentTarget.dataset;
    const sec = Number(min) * 60;
    this.setData({
      running: false,
      presetId: id,
      activeLabel: label,
      totalSec: sec,
      remainSec: sec,
      timeDisplay: formatSec(sec),
    });
  },
  onToggleRun() {
    if (this.data.running) {
      clearInterval(this._timer);
      this.setData({ running: false });
      return;
    }
    const startSec = this.data.remainSec === 0 ? this.data.totalSec : this.data.remainSec;
    this.setData({ running: true, remainSec: startSec, timeDisplay: formatSec(startSec) });
    this._timer = setInterval(() => {
      const next = this.data.remainSec - 1;
      if (next <= 0) {
        clearInterval(this._timer);
        const updated = store.addFocusSession({
          id: core.uid('foc'),
          timestamp: Date.now(),
          presetId: this.data.presetId,
          label: this.data.activeLabel,
          targetSeconds: this.data.totalSec,
          actualSeconds: this.data.totalSec,
          completed: true,
          note: this.data.note.trim() || undefined,
        });
        this.setData({ running: false, remainSec: 0, timeDisplay: '00:00' });
        this.refreshSessions(updated);
        wx.vibrateShort({ type: 'medium' });
        wx.showToast({ title: '专注完成！', icon: 'success' });
      } else {
        this.setData({ remainSec: next, timeDisplay: formatSec(next) });
      }
    }, 1000);
  },
  onReset() {
    if (this._timer) clearInterval(this._timer);
    this.setData({
      running: false,
      remainSec: this.data.totalSec,
      timeDisplay: formatSec(this.data.totalSec),
    });
  },
  onStopEarly() {
    if (this._timer) clearInterval(this._timer);
    const elapsed = this.data.totalSec - this.data.remainSec;
    if (elapsed >= 10) {
      const updated = store.addFocusSession({
        id: core.uid('foc'),
        timestamp: Date.now(),
        presetId: this.data.presetId,
        label: this.data.activeLabel,
        targetSeconds: this.data.totalSec,
        actualSeconds: elapsed,
        completed: false,
        note: this.data.note.trim() || undefined,
      });
      this.refreshSessions(updated);
    }
    this.onReset();
  },
});
