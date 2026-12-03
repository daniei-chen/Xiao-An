Component({
  properties: {
    open: { type: Boolean, value: false },
    theme: { type: String, value: 'light' },
  },
  data: {
    lineWidth: 2.5,
  },
  observers: {
    open(val) {
      if (val) {
        setTimeout(() => this.initCanvas(), 40);
      }
    },
  },
  lifetimes: {
    attached() {
      this._strokes = [];
      this._current = null;
      this._ctx = null;
      this._canvas = null;
      this._dpr = 1;
    },
  },
  methods: {
    initCanvas() {
      const query = this.createSelectorQuery();
      query.select('#scratchCanvas').fields({ node: true, size: true }).exec((res) => {
        if (!res || !res[0] || !res[0].node) return;
        const canvas = res[0].node;
        const win = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
        const dpr = win.pixelRatio || 2;
        canvas.width = res[0].width * dpr;
        canvas.height = res[0].height * dpr;
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        this._canvas = canvas;
        this._ctx = ctx;
        this._dpr = dpr;
        this.redraw();
      });
    },
    redraw() {
      const ctx = this._ctx;
      const canvas = this._canvas;
      if (!ctx || !canvas) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = this.data.theme === 'dark' ? '#FFFFFF' : '#0A0A0B';
      const list = this._current ? [...this._strokes, this._current] : this._strokes;
      for (const s of list) {
        if (!s.points.length) continue;
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo(s.points[0].x, s.points[0].y);
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x, s.points[i].y);
        }
        ctx.stroke();
      }
    },
    onTouchStart(e) {
      const t = e.touches[0];
      if (!t) return;
      this._current = { points: [{ x: t.x, y: t.y }], width: this.data.lineWidth };
      this.redraw();
    },
    onTouchMove(e) {
      const t = e.touches[0];
      if (!t || !this._current) return;
      this._current.points.push({ x: t.x, y: t.y });
      this.redraw();
    },
    onTouchEnd() {
      if (this._current) {
        this._strokes.push(this._current);
        this._current = null;
        this.redraw();
      }
    },
    onToggleWidth() {
      this.setData({ lineWidth: this.data.lineWidth === 2.5 ? 4.5 : 2.5 });
    },
    onUndo() {
      this._strokes.pop();
      this.redraw();
    },
    onClear() {
      this._strokes = [];
      this._current = null;
      this.redraw();
    },
    onClose() {
      this.triggerEvent('close');
    },
  },
});
