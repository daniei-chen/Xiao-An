const core = require('../../core/index.js');
const store = require('../../utils/store.js');

Page({
  data: {
    theme: 'light',
    filter: 'active',
    summary: core.computeReviewSummary(core.createEmptyPayload()),
    trends: [],
    weakness: [],
    filteredMistakes: [],
    retryCount: 0,
  },
  onShow() {
    this.refresh();
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setSelected(2);
    }
  },
  refresh() {
    const p = store.getPayload();
    store.applyNavigationTheme(p.preferences.theme);
    const filter = this.data.filter;
    const filteredMistakes = p.mistakes
      .filter((m) => (filter === 'active' ? !m.mastered : filter === 'mastered' ? m.mastered : true))
      .slice(0, 40);
    const retryCount = Math.min(
      15,
      p.mistakes.filter((m) => !m.mastered && m.questionSnapshot).length
    );
    this.setData({
      theme: p.preferences.theme,
      summary: core.computeReviewSummary(p),
      trends: core.computeDailyTrends(p.records, 7),
      weakness: core.computeWeaknessRanking(p.records).slice(0, 6),
      filteredMistakes,
      retryCount,
    });
  },
  setFilter(e) {
    this.setData({ filter: e.currentTarget.dataset.f }, () => this.refresh());
  },
  toggleMastered(e) {
    store.toggleMistakeMastered(e.currentTarget.dataset.id);
    this.refresh();
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().syncMeta();
    }
  },
  startRetry() {
    wx.navigateTo({ url: '/pages/basic-calc/basic-calc?retry=1' });
  },
});
