import assert from 'node:assert/strict';
import test from 'node:test';
import { POLITICAL_THEORY_CARDS } from '../dist/esm/index.js';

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
      const key = `${card.sourceName}｜第${parsed.part}部分｜第${num}`;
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
