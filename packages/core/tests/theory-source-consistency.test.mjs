import assert from 'node:assert/strict';
import test from 'node:test';
import {
  POLITICAL_COMBO_DRILLS,
  POLITICAL_THEORY_CARDS,
  buildPoliticalComboBatch,
  politicalComboToPracticeQuestion,
} from '../dist/esm/index.js';

/* ============================================================================
 * 政治理论卡出处序数的自洽守卫
 * ----------------------------------------------------------------------------
 * 背景：本项目在出处上已出过两次问题——
 *   ① th_15 的出处补标曾把对的改错（后来核对政府网原文才确认原表述是对的）；
 *   ② th_18 的 sourceLocation 写「第二部分第（5）、（6）项」，
 *     而引文内容是要素价格 / 自然垄断改革 / 有效投资；
 *     同文件 th_04 却写「第二部分第（五）条《坚持和落实"两个毫不动摇"》」。
 *     同一份《决定》的同一部分不可能把两处不同内容都编在第（5）项——
 *     至少一处序数必错，而「哪一处错」需要核对原文才能定。
 *
 * 修法是保守的：把 th_18 的序数去掉，只写「第二部分《构建高水平社会主义市场经济体制》」，
 * 与同文件 th_03 / th_14 的写法一致——不编造正确序号。
 *
 * 本守卫防止同类问题再出现：同一份文件、同一部分，序数不得被两张卡安上不同的条目标题。
 * ========================================================================== */

// 形如「第二部分第（五）条《…》」或「第二部分第（5）、（6）项《…》」
// 序号段可能是「第（5）、（6）」这种连写——后续括号省略了重复的「第」，
// 因此只要求第一个括号带「第」，其余括号用 [、，]? 连接。
const ORDINAL_RE = /第([一二三四五六七八九十\d]+)部分[^《]*?(第（[^）]+）[、，]?(?:（[^）]+）[、，]?)*)\s*(?:条|项)/;
const ITEM_NUM_RE = /（([^）]+)）/g;

// 中文数字与阿拉伯数字必须归一，否则「第（五）条」与「第（5）项」会被当成不同序数而漏检
const CN_NUM = { 一: '1', 二: '2', 三: '3', 四: '4', 五: '5', 六: '6', 七: '7', 八: '8', 九: '9', 十: '10' };
function normalizeOrdinal(s) {
  const t = s.trim();
  return CN_NUM[t] ?? t;
}

function parseOrdinal(location) {
  const m = ORDINAL_RE.exec(location || '');
  if (!m) return null;
  const part = normalizeOrdinal(m[1]);
  const nums = [...m[2].matchAll(ITEM_NUM_RE)].map((x) => normalizeOrdinal(x[1]));
  return { part, nums };
}

/**
 * 把 sourceName 归一成「文件标识」，否则同一份文件的两种写法会被当成两份文件，
 * 守卫永远判不出冲突（实测：th_04 写「党的二十届三中全会《决定》 / 党章与宪法基本经济制度表述」，
 * th_18 写「《中共中央关于进一步全面深化改革、推进中国式现代化的决定》」——同一份文件）。
 * 规则：先查别名表，再退回到 sourceName 里第一个《》的书名号内容。
 */
const SOURCE_ALIASES = [
  [/二十届三中全会《决定》|进一步全面深化改革、推进中国式现代化的决定/, '二十届三中全会《决定》'],
];
function normalizeSource(sourceName) {
  const s = String(sourceName || '');
  for (const [re, canonical] of SOURCE_ALIASES) {
    if (re.test(s)) return canonical;
  }
  const m = /《([^》]+)》/.exec(s);
  return m ? m[1] : s;
}

test('政治理论卡：同一文件同一部分的序数不得安上不同的条目标题', () => {
  // 键 = 文件 + 部分 + 序数；值 = 该序数被安上的条目标题
  const claimed = new Map();
  const conflicts = [];

  for (const card of POLITICAL_THEORY_CARDS) {
    const parsed = parseOrdinal(card.sourceLocation);
    if (!parsed) continue;

    // 提取「《…》」里的条目标题
    const titleMatch = /《([^》]+)》/.exec(card.sourceLocation);
    const itemTitle = titleMatch ? titleMatch[1] : '';

    for (const num of parsed.nums) {
      const key = `${normalizeSource(card.sourceName)}｜第${parsed.part}部分｜第${num}`;
      const prev = claimed.get(key);
      if (prev !== undefined && prev.itemTitle !== itemTitle) {
        conflicts.push(
          `${key}：${prev.cardId} 标为「${prev.itemTitle}」，${card.id} 标为「${itemTitle}」`,
        );
      } else if (prev === undefined) {
        claimed.set(key, { cardId: card.id, itemTitle });
      }
    }
  }

  assert.deepEqual(
    conflicts,
    [],
    `同一份文件的同一部分把不同条目标题安在了同一个序数上，至少一处出处必错：\n${conflicts.join('\n')}`,
  );
});

test('反向夹具：解析器确实能抓到互斥的序数声明', () => {
  // 证明上面的守卫不是空的：构造一组必然互斥的声明，必须被解析出来
  const a = parseOrdinal('第二部分第（五）条《坚持和落实"两个毫不动摇"》');
  const b = parseOrdinal('第二部分第（5）、（6）项《构建高水平社会主义市场经济体制》');
  assert.ok(a && b, '解析器应当识别出序数声明');
  assert.equal(a.part, b.part, '两者应当属于同一部分');
  // 「五」与「5」必须归一到同一序数，否则守卫会漏
  assert.ok(a.nums.includes('5') && b.nums.includes('5'), '「五」与「5」必须归一为同一序数');
});

test('反向夹具：把 th_18 改回修复前的写法，主守卫必须报出冲突', () => {
  // 上一版反向夹具只验证了解析器，没验证主守卫本身——而主守卫的键原本用 sourceName，
  // 两卡引同一份文件却写法不同（th_04「党的二十届三中全会《决定》/党章…」vs
  // th_18「《中共中央关于进一步全面深化改革…的决定》」），导致守卫判不出冲突。
  // 这条断言直接锁住「守卫会红」这件事：把 th_18 改回带序数的旧写法，必须检测到冲突。
  const broken = POLITICAL_THEORY_CARDS.map((card) =>
    card.id === 'th_18_factor_price_and_investment'
      ? { ...card, sourceLocation: '第二部分第（5）、（6）项《构建高水平社会主义市场经济体制》' }
      : card,
  );

  const claimed = new Map();
  const conflicts = [];
  for (const card of broken) {
    const parsed = parseOrdinal(card.sourceLocation);
    if (!parsed) continue;
    const itemTitle = (/《([^》]+)》/.exec(card.sourceLocation) || [])[1] || '';
    for (const num of parsed.nums) {
      const key = `${normalizeSource(card.sourceName)}｜第${parsed.part}部分｜第${num}`;
      const prev = claimed.get(key);
      if (prev !== undefined && prev.itemTitle !== itemTitle) {
        conflicts.push(`${prev.cardId} vs ${card.id} @ ${key}`);
      } else if (prev === undefined) {
        claimed.set(key, { cardId: card.id, itemTitle });
      }
    }
  }

  assert.ok(
    conflicts.length > 0,
    '把 th_18 改回旧写法后主守卫必须报出冲突——若这里不红，说明守卫的键设计漏掉了「同一文件不同措辞」的情况',
  );
});

test('政治理论卡：每张卡的出处三要素齐备且不自相矛盾', () => {
  for (const card of POLITICAL_THEORY_CARDS) {
    assert.ok(card.sourceName && card.sourceName.length > 0, `${card.id} 缺 sourceName`);
    // 未核实的日期必须显式写「待核实」，不得留空、不得编造一个看似合法的日期
    assert.ok(
      /^\d{4}-\d{2}/.test(card.sourceDate) || card.sourceDate === '待核实',
      `${card.id} 的 sourceDate 格式异常：${card.sourceDate}（要么是 YYYY-MM，要么显式写「待核实」）`,
    );
    assert.ok(card.sourceLocation && card.sourceLocation.length > 0, `${card.id} 缺 sourceLocation`);
    assert.ok(card.originalQuote && card.originalQuote.length > 0, `${card.id} 缺 originalQuote`);
    // 出处不得残留占位符
    for (const field of ['sourceName', 'sourceLocation', 'originalQuote']) {
      assert.ok(
        !/undefined|NaN|\[object|TODO|FIXME/.test(card[field]),
        `${card.id} 的 ${field} 残留占位符`,
      );
    }
  }
});

test('政治理论组合判断：原文卡与公开资料分别可追溯，组合答案与逐项判断自洽', () => {
  assert.ok(POLITICAL_COMBO_DRILLS.length >= 12, `组合判断题量不少于 12，当前 ${POLITICAL_COMBO_DRILLS.length}`);
  const cardIds = new Set(POLITICAL_THEORY_CARDS.map((c) => c.id));
  const seenIds = new Set();

  for (const item of POLITICAL_COMBO_DRILLS) {
    assert.ok(!seenIds.has(item.id), `重复题目 id：${item.id}`);
    seenIds.add(item.id);
    assert.equal(item.statements.length, 4, `${item.id} 必须恰有 ①②③④ 4 条判断`);
    assert.deepEqual(
      item.statements.map((s) => s.num),
      ['①', '②', '③', '④'],
      `${item.id} 编号必须是 ①②③④`,
    );
    assert.equal(item.options.length, 4, `${item.id} 必须有 4 个选项`);
    assert.equal(new Set(item.options).size, 4, `${item.id} 四个组合选项必须互不相同`);
    assert.ok(item.answerIndex >= 0 && item.answerIndex <= 3, `${item.id} answerIndex 越界`);

    for (const cid of item.sourceCardIds) {
      assert.ok(cardIds.has(cid), `${item.id} 引用了不存在的卡片 ${cid}`);
    }
    for (const s of item.statements) {
      if (s.cardId) {
        assert.ok(cardIds.has(s.cardId), `${item.id} 条目 ${s.num} 引用了不存在的卡片 ${s.cardId}`);
        assert.ok(item.sourceCardIds.includes(s.cardId), `${item.id} sourceCardIds 漏收录 ${s.cardId}`);
      } else {
        if (item.id.startsWith('v023_philosophy_')) {
          assert.ok(item.sourceRefs?.some(source => /^《(?:唯物论|辩证法|认识论|历史唯物主义)思维导图》/.test(source.label)
            && source.location?.startsWith('PDF 第 1 页')), `${item.id} 缺少讲义定位`);
          assert.ok(s.reason.length >= 16, `${item.id} 缺少情境判据`);
          continue;
        }
        const hasIndependentSource = item.sourceRefs?.some(source => source.url?.includes('/blob/'))
          || (item.id.startsWith('quality_') && item.review?.status === 'reviewed' && item.sourceRefs?.some(source => source.url?.startsWith('https://')));
        assert.ok(item.id.startsWith('major_') || item.id.startsWith('quality_'), `${item.id} 缺少独立题卷来源`);
        assert.ok(hasIndependentSource, `${item.id} 缺少独立公开来源`);
        assert.ok(s.reason.length >= 25, `${item.id} 缺少参考解析`);
      }
    }

    const expectedCombo = item.statements
      .filter((s) => (item.mode === 'correct' ? s.isCorrect : !s.isCorrect))
      .map((s) => s.num)
      .join('');
    assert.equal(
      item.options[item.answerIndex],
      expectedCombo,
      `${item.id} 正确选项「${item.options[item.answerIndex]}」与逐条真假推导「${expectedCombo}」不一致`,
    );

    const pq = politicalComboToPracticeQuestion(item);
    assert.equal(pq.category, 'theory');
    assert.equal(pq.answerType, 'choice');
    assert.equal(pq.options?.length, 4);
    assert.equal(pq.expectedValue, expectedCombo);
  }

  assert.equal(buildPoliticalComboBatch(6).length, 6);
  assert.throws(() => buildPoliticalComboBatch(0));
  assert.throws(() => buildPoliticalComboBatch(-2));
  assert.throws(() => buildPoliticalComboBatch(1.5));
});
