const store = require('../utils/store.js');

Component({
  data: {
    selected: 0,
    pillPos: 0,
    roundPos: 0,
    dragging: false,
    theme: 'light',
    mistakeBadge: 0,
    list: [
      { pagePath: '/pages/index/index', text: '练习', icon: '◫' },
      { pagePath: '/pages/focus/focus', text: '专注', icon: '◷' },
      { pagePath: '/pages/review/review', text: '复盘', icon: '▤' },
      { pagePath: '/pages/profile/profile', text: '我的', icon: '◎' },
    ],
  },
  lifetimes: {
    attached() {
      this.syncMeta();
      this._barRect = null;
      this._startX = 0;
      this._moved = false;
    },
  },
  methods: {
    syncMeta() {
      const payload = store.getPayload();
      const mistakeBadge = payload.mistakes.filter((m) => !m.mastered).length;
      this.setData({
        theme: payload.preferences.theme,
        mistakeBadge,
      });
    },
    setSelected(index) {
      this.syncMeta();
      this.setData({
        selected: index,
        pillPos: index,
        roundPos: index,
      });
    },
    onTapTab(e) {
      if (this._moved) return;
      const idx = Number(e.currentTarget.dataset.index);
      const path = e.currentTarget.dataset.path;
      this.setData({ selected: idx, pillPos: idx, roundPos: idx });
      wx.switchTab({ url: path });
    },
    onTouchStart(e) {
      const touch = e.touches[0];
      if (!touch) return;
      this._startX = touch.clientX;
      this._moved = false;
      const query = this.createSelectorQuery();
      query.select('#pillBar').boundingClientRect((rect) => {
        if (rect) this._barRect = rect;
      }).exec();
    },
    onTouchMove(e) {
      const touch = e.touches[0];
      if (!touch || !this._barRect) return;
      if (Math.abs(touch.clientX - this._startX) > 8) {
        this._moved = true;
        const rect = this._barRect;
        const innerW = Math.max(100, rect.width - 10);
        const slotW = innerW / 4;
        const rel = Math.max(0, Math.min(innerW, touch.clientX - rect.left - 5));
        const ratio = Math.max(0, Math.min(3, (rel - slotW / 2) / slotW));
        this.setData({
          dragging: true,
          pillPos: ratio,
          roundPos: Math.round(ratio),
        });
      }
    },
    onTouchEnd() {
      if (!this._moved) {
        this.setData({ dragging: false });
        return;
      }
      const targetIdx = Math.max(0, Math.min(3, Math.round(this.data.pillPos)));
      const target = this.data.list[targetIdx];
      this.setData({
        dragging: false,
        selected: targetIdx,
        pillPos: targetIdx,
        roundPos: targetIdx,
      });
      if (target) {
        wx.switchTab({ url: target.pagePath });
      }
      setTimeout(() => {
        this._moved = false;
      }, 60);
    },
    onTouchCancel() {
      this._moved = false;
      this.setData({
        dragging: false,
        pillPos: this.data.selected,
        roundPos: this.data.selected,
      });
    },
  },
});
