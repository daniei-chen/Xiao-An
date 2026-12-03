Component({
  properties: {
    order: { type: String, value: 'asc' },
    allowSlash: { type: Boolean, value: false },
    submitLabel: { type: String, value: '确定' },
    theme: { type: String, value: 'light' },
  },
  data: {
    digits: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
    scale: 1,
    offsetX: 0,
    keyH: 88,
    cardWidth: 100,
  },
  observers: {
    order(val) {
      this.setData({
        digits:
          val === 'desc'
            ? ['7', '8', '9', '4', '5', '6', '1', '2', '3']
            : ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
      });
    },
  },
  lifetimes: {
    attached() {
      this._lastTap = 0;
    },
  },
  methods: {
    onInput(e) {
      this.triggerEvent('input', { char: e.currentTarget.dataset.val });
    },
    onToggleSign() {
      this.triggerEvent('togglesign');
    },
    onClear() {
      this.triggerEvent('clear');
    },
    onBackspace() {
      this.triggerEvent('backspace');
    },
    onSubmit() {
      this.triggerEvent('submit');
    },
    shiftLeft() {
      this.setData({ offsetX: Math.max(-45, this.data.offsetX - 15) });
    },
    shiftRight() {
      this.setData({ offsetX: Math.min(45, this.data.offsetX + 15) });
    },
    onHandleTap() {
      const now = Date.now();
      if (now - this._lastTap < 300) {
        this.setData({ scale: 1, offsetX: 0, keyH: 88, cardWidth: 100 });
      }
      this._lastTap = now;
    },
    onDragStart(e) {
      const t = e.touches[0];
      if (!t) return;
      this._startX = t.clientX;
      this._startY = t.clientY;
      this._baseScale = this.data.scale;
      this._baseOffset = this.data.offsetX;
    },
    onDragMove(e) {
      const t = e.touches[0];
      if (!t) return;
      const dx = t.clientX - this._startX;
      const dy = this._startY - t.clientY;
      const nextScale = Math.max(0.75, Math.min(1.25, this._baseScale + dy / 220));
      const nextOffset = Math.max(-50, Math.min(50, Math.round(this._baseOffset + dx)));
      this.setData({
        scale: nextScale,
        offsetX: nextOffset,
        keyH: Math.round(88 * nextScale),
        cardWidth: Math.round(85 + nextScale * 15),
      });
    },
    onDragEnd() {},
  },
});
