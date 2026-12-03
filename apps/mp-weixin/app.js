const store = require('./utils/store.js');

App({
  onLaunch() {
    store.load();
  },
  globalData: {
    store,
  },
});
