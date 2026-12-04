/**
 * 小测选项展示顺序（v0.0.7）。
 *
 * 起因：政治理论与申论小测的选项顺序固定，而题库曾出现 `answerIndex` 全为 0 的情况，
 * 表现就是「一路点 A 全对」。教研已经逐题修正了答案位置，但这类缺陷还会随着新增题目复发，
 * 所以这里在展示层再加一道保险：选项顺序由题号派生，答案不再永远落在同一个位置。
 *
 * 两个刻意的设计：
 * 1. 确定性（同一个 seed 永远得到同一个顺序）。用户答错后组件重渲染、或退出重进同一题，
 *    选项不会跳位，否则「我刚才点的第二个」会错乱，复习也更难记。
 * 2. 只做置换、不改数据。返回的是原始下标数组，点击时回传真实下标，
 *    所有既有的 `picked === answerIndex` 比较逻辑保持原样，改动面最小。
 */

/** 由字符串派生顺序：FNV-1a 哈希 + mulberry32，够用且无依赖。 */
function seedFrom(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 返回 [0..count-1] 的一个稳定置换。
 * seed 用「卡片 id + 题号」或题目自身 id，保证同一题每次一致。
 */
export function stableOptionOrder(count: number, seed: string): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  if (count < 2) return order;

  const rand = mulberry32(seedFrom(seed));
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
