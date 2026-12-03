const core = require('../../core/index.js');
const store = require('../../utils/store.js');

function formatHms(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 3600)}:${Math.floor((s % 3600) / 60)}:${s % 60}`;
}

Page({
  data: {
    theme: 'light',
    keypadOrder: 'asc',
    quickFeedback: false,
    types: core.BASIC_CALC_TYPES,
    selectedType: 'random',
    difficulty: 'medium',
    count: 10,
    customCount: '',
    isRetry: false,
    inSession: false,
    finished: false,
    questions: [],
    index: 0,
    currentQ: null,
    inputValue: '',
    timerText: '0:0:0',
    pace: core.getPaceThresholds(10),
    logs: [],
    feedback: null,
    scratchOpen: false,
    resultAccuracy: 0,
    resultCorrect: 0,
    resultSec: 0,
    resultPace: '合格',
  },
  onLoad(options) {
    const p = store.getPayload();
    store.applyNavigationTheme(p.preferences.theme);
    this.setData({
      theme: p.preferences.theme,
      keypadOrder: p.preferences.keypadOrder,
      quickFeedback: p.preferences.quickFeedback,
    });
    if (options && options.retry === '1') {
      const retryPool = p.mistakes
        .filter((m) => !m.mastered && m.questionSnapshot)
        .slice(0, 15)
        .map((m) => m.questionSnapshot);
      if (retryPool.length > 0) {
        wx.setNavigationBarTitle({ title: '错题专项重练' });
        this.beginWithQuestions(retryPool, true);
      }
    }
  },
  onUnload() {
    if (this._timer) clearInterval(this._timer);
  },
  toggleKeypadOrder() {
    const next = this.data.keypadOrder === 'asc' ? 'desc' : 'asc';
    store.updatePreferences({ keypadOrder: next });
    this.setData({ keypadOrder: next });
  },
  toggleQuickFeedback(e) {
    store.updatePreferences({ quickFeedback: e.detail.value });
    this.setData({ quickFeedback: e.detail.value });
  },
  selectType(e) {
    this.setData({ selectedType: e.currentTarget.dataset.id });
  },
  selectDifficulty(e) {
    this.setData({ difficulty: e.currentTarget.dataset.d });
  },
  selectCount(e) {
    this.setData({ count: Number(e.currentTarget.dataset.c), customCount: '' });
  },
  onCustomCountInput(e) {
    this.setData({ customCount: e.detail.value });
  },
  startSession() {
    const n = this.data.customCount
      ? Math.max(1, Math.min(100, Number(this.data.customCount) || 10))
      : this.data.count;
    const qs = core.generateBasicBatch(this.data.selectedType, this.data.difficulty, n);
    this.beginWithQuestions(qs, false);
  },
  beginWithQuestions(qs, isRetry) {
    if (this._timer) clearInterval(this._timer);
    this._startMs = Date.now();
    this.setData({
      isRetry,
      inSession: true,
      finished: false,
      questions: qs,
      index: 0,
      currentQ: qs[0],
      inputValue: '',
      timerText: '0:0:0',
      pace: core.getPaceThresholds(qs.length),
      logs: [],
      feedback: null,
    });
    this._timer = setInterval(() => {
      this.setData({ timerText: formatHms(Date.now() - this._startMs) });
    }, 300);
  },
  exitSession() {
    if (this._timer) clearInterval(this._timer);
    if (this.data.isRetry) {
      wx.navigateBack();
    } else {
      this.setData({ inSession: false, finished: false });
    }
  },
  openScratch() {
    this.setData({ scratchOpen: true });
  },
  closeScratch() {
    this.setData({ scratchOpen: false });
  },
  onKeyInput(e) {
    const ch = e.detail.char;
    const cur = this.data.inputValue;
    if (ch === '.' && cur.includes('.')) return;
    if (ch === '/' && cur.includes('/')) return;
    this.setData({ inputValue: cur + ch });
  },
  onKeySign() {
    const cur = this.data.inputValue;
    this.setData({ inputValue: cur.startsWith('-') ? cur.slice(1) : `-${cur}` });
  },
  onKeyBackspace() {
    this.setData({ inputValue: this.data.inputValue.slice(0, -1) });
  },
  onKeyClear() {
    this.setData({ inputValue: '' });
  },
  onChoiceTap(e) {
    this.submitValue(e.currentTarget.dataset.id);
  },
  onSubmitAnswer() {
    this.submitValue(this.data.inputValue);
  },
  submitValue(raw) {
    if (!raw || !String(raw).trim() || this.data.feedback) return;
    const q = this.data.currentQ;
    const res = core.gradeAnswer(q, String(raw));
    const nextLogs = [...this.data.logs, { question: q, result: res }];
    this.setData({ logs: nextLogs });
    if (this.data.quickFeedback || !res.correct) {
      this.setData({ feedback: { question: q, result: res } });
    } else {
      this.advance(nextLogs);
    }
  },
  onNextAfterFeedback() {
    this.advance(this.data.logs);
  },
  advance(logs) {
    const nextIdx = this.data.index + 1;
    if (nextIdx >= this.data.questions.length) {
      if (this._timer) clearInterval(this._timer);
      const durMs = Date.now() - this._startMs;
      const correct = logs.filter((l) => l.result.correct).length;
      const acc = Math.round((correct / this.data.questions.length) * 100);
      const pace = core.evaluatePace(durMs, this.data.questions.length);
      const first = this.data.questions[0];
      const meta = this.data.types.find((t) => t.id === this.data.selectedType);
      const record = {
        id: core.uid('rec'),
        timestamp: Date.now(),
        category: first.category,
        subType: first.subType,
        subTypeLabel: this.data.isRetry ? '错题重练' : `基础计算·${meta ? meta.label : '综合'}`,
        totalCount: this.data.questions.length,
        correctCount: correct,
        durationMs: durMs,
        paceGrade: this.data.isRetry ? undefined : pace,
      };
      const mistakes = logs
        .filter((l) => !l.result.correct)
        .map((l) => ({
          id: core.uid('mis'),
          timestamp: Date.now(),
          category: l.question.category,
          subType: l.question.subType,
          subTypeLabel: l.question.subTypeLabel,
          prompt: l.question.prompt,
          materialText: l.question.materialText,
          userAnswer: l.result.userAnswer,
          expectedAnswer: l.result.expectedDisplay,
          formula: l.question.formula,
          explanation: l.question.explanation,
          mastered: false,
          questionSnapshot: l.question,
        }));
      store.addSessionResult(record, mistakes);
      this.setData({
        finished: true,
        feedback: null,
        resultAccuracy: acc,
        resultCorrect: correct,
        resultSec: Math.round(durMs / 100) / 10,
        resultPace: pace,
      });
    } else {
      this.setData({
        index: nextIdx,
        currentQ: this.data.questions[nextIdx],
        inputValue: '',
        feedback: null,
      });
    }
  },
});
