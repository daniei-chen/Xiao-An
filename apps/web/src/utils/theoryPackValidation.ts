import type { PoliticalTheoryCard } from '@xingce/core';

/**
 * 远端政治理论包的结构校验（v0.0.7）。
 *
 * 服务端可以在不发版的情况下换掉 /api/content/theory 的内容，所以一个坏包会在所有用户
 * 下次打开时同时生效，且没有任何回退路径。这里把「App 真要渲染的每一个字段」都验一遍：
 * 只要有一处不对就整包拒收，客户端继续用随包内置的那份。
 *
 * 故意做成纯函数、零依赖，方便在 React 碰到数据之前就拦下来。
 */

const VALID_SCOPES = ['基础概念', '近期文件', '安徽补充'];
const VALID_AUDIT = ['已核验', '待复核'];
/** 内置 24 篇（与 contentStats.theoryCards 同源，勿手写数字）；留足时政补卡的空间，同时挡住把接口打歪造成的异常大包。 */
const MAX_CARDS = 400;

export interface TheoryPackCheck {
  ok: boolean;
  cards: PoliticalTheoryCard[];
  reason?: string;
}

function filled(v: unknown): boolean {
  return typeof v === 'string' && v.trim().length > 0;
}

export function validateTheoryPack(raw: unknown): TheoryPackCheck {
  const fail = (reason: string): TheoryPackCheck => ({ ok: false, cards: [], reason });

  if (!Array.isArray(raw)) return fail('not-array');
  if (raw.length === 0) return fail('empty');
  if (raw.length > MAX_CARDS) return fail('too-many-cards');

  const seenIds = new Set<string>();
  const cards: PoliticalTheoryCard[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') return fail('bad-card');
    const c = item as PoliticalTheoryCard;

    if (!filled(c.id)) return fail('bad-id');
    if (seenIds.has(c.id)) return fail('duplicate-id:' + c.id);
    if (!filled(c.title) || !filled(c.originalQuote) || !filled(c.plainExplain)) {
      return fail('bad-text:' + c.id);
    }
    if (!VALID_SCOPES.includes(c.scope)) return fail('bad-scope:' + c.id);
    if (!VALID_AUDIT.includes(c.auditStatus)) return fail('bad-audit:' + c.id);

    const kd = c.keyDistinction;
    if (!kd || !filled(kd.leftText) || !filled(kd.rightText)) {
      return fail('bad-distinction:' + c.id);
    }

    // quizzes 为空 => 卡片详情页的「理解检查」整块消失，属于内容事故，按坏包处理
    if (!Array.isArray(c.quizzes) || c.quizzes.length === 0) return fail('empty-quizzes:' + c.id);
    for (const q of c.quizzes) {
      if (!q || !filled(q.question)) return fail('bad-quiz-question:' + c.id);
      if (!Array.isArray(q.options) || q.options.length < 2) return fail('bad-quiz-options:' + c.id);
      if (q.options.some((opt) => !filled(opt))) return fail('bad-quiz-option-text:' + c.id);
      // 关键：answerIndex 越界会让判分永远判错，且没有任何界面提示
      if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex >= q.options.length) {
        return fail('answer-index-out-of-range:' + c.id);
      }
      if (!filled(q.explanation)) return fail('bad-quiz-explanation:' + c.id);
    }

    seenIds.add(c.id);
    cards.push(c);
  }

  return { ok: true, cards };
}
