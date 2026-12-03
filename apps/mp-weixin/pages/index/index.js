const core = require('../../core/index.js');
const store = require('../../utils/store.js');

Page({
  data: {
    theme: 'light',
    daExpanded: true,
    scratchOpen: false,
    stats: core.computeReviewSummary(core.createEmptyPayload()),
  },
  onShow() {
    const payload = store.getPayload();
    store.applyNavigationTheme(payload.preferences.theme);
    this.setData({
      theme: payload.preferences.theme,
      stats: core.computeReviewSummary(payload),
    });
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setSelected(0);
    }
  },
  toggleTheme() {
    const next = this.data.theme === 'dark' ? 'light' : 'dark';
    store.updatePreferences({ theme: next });
    this.setData({ theme: next });
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().syncMeta();
    }
  },
  toggleDa() {
    this.setData({ daExpanded: !this.data.daExpanded });
  },
  openScratchpad() {
    this.setData({ scratchOpen: true });
  },
  closeScratchpad() {
    this.setData({ scratchOpen: false });
  },
  goBasicCalc() {
    wx.navigateTo({ url: '/pages/basic-calc/basic-calc' });
  },
  goOneTable() {
    wx.navigateTo({ url: '/pages/data-analysis/data-analysis?mode=one_table' });
  },
  goDataAnalysis() {
    wx.navigateTo({ url: '/pages/data-analysis/data-analysis' });
  },
  goCognitive() {
    wx.navigateTo({ url: '/pages/cognitive/cognitive' });
  },
  goNumberSeries() {
    wx.navigateTo({ url: '/pages/number-series/number-series' });
  },
});
