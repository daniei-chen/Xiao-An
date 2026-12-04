#!/usr/bin/env node
/**
 * 官网对外口径守卫（白名单全行匹配，v0.0.7）。
 *
 * 为什么不是「正则零命中」：能力词（训练 / 模考 / 全真 / 上岸 / 提分）与裸「真题」
 * 在否定句、引用、说明里出现是合法的，正则会把它们一起打红。这里改成白名单：
 * 只有被人工签过（signedBy）的整行文案才算数，其余行不做事后猜测。
 *
 * 两条检查：
 * 1) 覆盖：scope 范围内凡带数字、带能力词或裸「真题」的行，必须被某条 claim 覆盖；
 *    新塞一句没入表的宣传语（哪怕只是一句话）会在这里报错。
 * 2) 一致：每条 claim 的 anchor 必须唯一命中一行，且该行文本必须等于 template
 *    用 facts 渲染后的结果——数字只写在 facts 里，文案里不该有第二份副本。
 *
 * 用法：node apps/web/scripts/check-copy.mjs
 * 口径与条目：apps/web/scripts/copy-claims.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..', '..');
const TABLE_FILE = path.join(here, 'copy-claims.json');

const problems = [];
const fail = (msg) => problems.push(msg);

// ---------------------------------------------------------------------------
// 读表 + 基础校验
// ---------------------------------------------------------------------------
if (!fs.existsSync(TABLE_FILE)) {
  console.error(`找不到口径表：${path.relative(repo, TABLE_FILE)}`);
  process.exit(1);
}

let table;
try {
  table = JSON.parse(fs.readFileSync(TABLE_FILE, 'utf8'));
} catch (err) {
  console.error(`口径表不是合法 JSON：${err instanceof Error ? err.message : err}`);
  process.exit(1);
}

const facts = table.facts || {};
const trigger = table.trigger || {};
const scopes = Array.isArray(table.scopes) ? table.scopes : [];
const claims = Array.isArray(table.claims) ? table.claims : [];

const readRepoFile = (rel) => {
  const abs = path.join(repo, rel);
  if (!fs.existsSync(abs)) {
    fail(`找不到文件 ${rel}`);
    return null;
  }
  return fs.readFileSync(abs, 'utf8');
};

const fileCache = new Map();
function linesOf(rel) {
  if (!fileCache.has(rel)) {
    const text = readRepoFile(rel);
    fileCache.set(rel, text === null ? null : text.split(/\r?\n/));
  }
  return fileCache.get(rel);
}

// ---------------------------------------------------------------------------
// 模板渲染：{{a.b.c}} 全部取自 facts
// ---------------------------------------------------------------------------
function lookup(key) {
  return key.split('.').reduce((acc, part) => {
    if (acc && typeof acc === 'object' && part in acc) return acc[part];
    return undefined;
  }, facts);
}

function render(template) {
  return String(template).replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (raw, key) => {
    const value = lookup(key);
    if (value === undefined || value === null || String(value) === '') {
      fail(`模板占位符 {{${key}}} 在 facts 里取不到值`);
      return raw;
    }
    return String(value);
  });
}

// ---------------------------------------------------------------------------
// 文本提取
// ---------------------------------------------------------------------------
const CJK = /[\u4e00-\u9fa5]/;

function stripTags(line) {
  return line
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

const squash = (text) => String(text).replace(/\s+/g, ' ').trim();

function triggerReason(text) {
  if (trigger.digits !== false && /[0-9]/.test(text)) return '含数字';
  for (const word of trigger.words || []) {
    if (text.includes(word)) return `含能力/承诺词「${word}」`;
  }
  if (trigger.bareZhenTi) {
    // 只允许「可核真题」；把合法的四字先摘掉，再找剩下的「真题」
    if (text.split('可核真题').join('').includes('真题')) return '有没加「可核」的「真题」';
  }
  return '';
}

// ---------------------------------------------------------------------------
// 1. scope 定位
// ---------------------------------------------------------------------------
const scopeIndex = new Map();
for (const scope of scopes) {
  if (!scope.id || !scope.file) {
    fail(`scope 缺少 id 或 file：${JSON.stringify(scope)}`);
    continue;
  }
  if (scope.jsonPointer) {
    const text = readRepoFile(scope.file);
    if (text === null) continue;
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      fail(`${scope.file} 不是合法 JSON：${err instanceof Error ? err.message : err}`);
      continue;
    }
    const value = scope.jsonPointer
      .split('.')
      .reduce((acc, k) => (acc && typeof acc === 'object' ? acc[k] : undefined), parsed);
    if (typeof value !== 'string') {
      fail(`${scope.file} 读不到 ${scope.jsonPointer}`);
      continue;
    }
    scopeIndex.set(scope.id, { kind: 'json', scope, value });
    continue;
  }

  const lines = linesOf(scope.file);
  if (!lines) continue;
  const startHits = lines.reduce((acc, line, i) => (line.includes(scope.start) ? [...acc, i] : acc), []);
  const endHits = lines.reduce((acc, line, i) => (line.includes(scope.end) ? [...acc, i] : acc), []);
  if (startHits.length !== 1 || endHits.length !== 1) {
    fail(
      `scope「${scope.label || scope.id}」的边界标记应各出现一次（现为 ${startHits.length}/${endHits.length}），` +
        `${scope.file} 里的 <!-- copy-scope:* --> 可能被改掉了`
    );
    continue;
  }
  if (endHits[0] <= startHits[0]) {
    fail(`scope「${scope.label || scope.id}」的结束标记在开始标记之前`);
    continue;
  }
  scopeIndex.set(scope.id, {
    kind: 'html',
    scope,
    lines,
    start: startHits[0],
    end: endHits[0],
  });
}

// ---------------------------------------------------------------------------
// 2. claim 逐条校验
// ---------------------------------------------------------------------------
const claimLineIndex = new Map(); // `${file}#${line}` -> claim id
const claimedJsonScopes = new Set();

for (const claim of claims) {
  const label = claim.id || claim.anchor || '(未命名条目)';
  for (const field of ['file', 'anchor', 'template', 'since']) {
    if (!claim[field] || !String(claim[field]).trim()) fail(`${label} 缺少 ${field}`);
  }
  // 硬性要求：没有签发人就不算入表
  if (!claim.signedBy || !String(claim.signedBy).trim()) {
    fail(`${label} 缺少 signedBy：口径文案必须有人签字，空着不算入表`);
    continue;
  }
  if (!claim.file || !claim.anchor || !claim.template) continue;

  const scope = claim.scope ? scopeIndex.get(claim.scope) : null;
  if (claim.scope && !scope) {
    fail(`${label} 指向不存在的 scope「${claim.scope}」`);
    continue;
  }

  const expected = render(claim.template);
  // 数字必须来自 facts：整句照抄数字就是第二份副本
  if (/[0-9]/.test(expected) && !/\{\{/.test(String(claim.template))) {
    fail(`${label} 的 template 里有数字却没有 {{...}} 占位符，请把数字挪进 facts`);
  }

  if (scope && scope.kind === 'json') {
    if (claim.match !== 'json') fail(`${label} 在 JSON scope 里，match 应为 "json"`);
    if (squash(scope.value) !== squash(expected)) {
      fail(
        `${label} 与 ${claim.file} 的 ${scope.scope.jsonPointer} 不一致\n` +
          `      表里：${squash(expected)}\n` +
          `      实际：${squash(scope.value)}`
      );
    }
    claimedJsonScopes.add(claim.scope);
    continue;
  }

  const lines = linesOf(claim.file);
  if (!lines) continue;
  const hits = lines.reduce((acc, line, i) => (line.includes(claim.anchor) ? [...acc, i] : acc), []);
  if (hits.length !== 1) {
    fail(`${label} 的 anchor 在 ${claim.file} 命中 ${hits.length} 次（要求恰好 1 次）`);
    continue;
  }
  const lineNo = hits[0];

  if (scope && scope.kind === 'html') {
    if (lineNo < scope.start || lineNo > scope.end) {
      fail(
        `${label} 命中第 ${lineNo + 1} 行，落在 scope「${scope.scope.label || scope.scope.id}」之外，` +
          `scope 边界可能被改动了`
      );
    }
  }

  const actual = claim.match === 'line' ? lines[lineNo].trim() : stripTags(lines[lineNo]);
  if (squash(actual) !== squash(expected)) {
    fail(
      `${label} 与第 ${lineNo + 1} 行不一致（${claim.match === 'line' ? '整行' : '整行文本'}匹配）\n` +
        `      表里：${squash(expected)}\n` +
        `      实际：${squash(actual)}`
    );
  }

  const key = `${claim.file}#${lineNo}`;
  if (claimLineIndex.has(key)) {
    fail(`${label} 与 ${claimLineIndex.get(key)} 指向同一行（第 ${lineNo + 1} 行）`);
  }
  claimLineIndex.set(key, label);
}

// ---------------------------------------------------------------------------
// 3. 覆盖：scope 里不允许出现没入表的数字 / 能力词 / 裸「真题」
// ---------------------------------------------------------------------------
let scanned = 0;
let skipped = 0;
// data-copy-skip 可以整段跳过（直到闭合标签），等于把这段文案从口径守卫里摘出去。
// 不设上限时它就是个静默后门：加一个属性就能让任意多行文案不再被检查。
// 上限按「总共跳过的行数」算，超过就失败，逼着改的人解释清楚而不是顺手扩大豁免。
const MAX_SKIPPED_LINES = 10;
const skipStarts = [];

for (const entry of scopeIndex.values()) {
  if (entry.kind !== 'html') continue;
  const { lines, start, end, scope } = entry;
  let skipUntilTag = '';
  for (let i = start + 1; i < end; i += 1) {
    const line = lines[i];

    if (skipUntilTag) {
      skipped += 1;
      if (line.includes(`</${skipUntilTag}`)) skipUntilTag = '';
      continue;
    }
    if (line.includes(trigger.skipAttr || 'data-copy-skip')) {
      const tagMatch = line.match(new RegExp(`<(\\w+)[^>]*${trigger.skipAttr || 'data-copy-skip'}`));
      const tag = tagMatch ? tagMatch[1] : '';
      if (tag && !line.includes(`</${tag}`)) skipUntilTag = tag;
      skipped += 1;
      skipStarts.push(`${scope.file}:${i + 1}`);
      continue;
    }

    const text = stripTags(line);
    if (!text) continue;
    if (trigger.cjkOnly !== false && !CJK.test(text)) continue;
    scanned += 1;

    const reason = triggerReason(text);
    if (!reason) continue;
    if (claimLineIndex.has(`${scope.file}#${i}`)) continue;

    fail(
      `${scope.file}:${i + 1} 有未入表的文案（${reason}）\n` +
        `      ${text.length > 120 ? `${text.slice(0, 120)}…` : text}\n` +
        `      改口径请先更新 apps/web/scripts/copy-claims.json，再改页面`
    );
  }
}

// 跳过的行数设上限：超过就说明 data-copy-skip 被当成绕过口径检查的捷径
if (skipped > MAX_SKIPPED_LINES) {
  const where = skipStarts.slice(0, 5).join('、') + (skipStarts.length > 5 ? ' …' : '');
  fail(
    `data-copy-skip 跳过了 ${skipped} 行，超过上限 ${MAX_SKIPPED_LINES} 行（${where}）。\n` +
      '      它会整段跳过 DOM 直到闭合标签，等于把文案摘出口径守卫；' +
      '请缩小跳过范围，或把动态/示例文案改成不触发口径检查的写法'
  );
}

// JSON scope 也要求被覆盖
for (const [id, entry] of scopeIndex) {
  if (entry.kind !== 'json') continue;
  if (!claimedJsonScopes.has(id)) {
    fail(`scope「${entry.scope.label || id}」没有任何 claim 覆盖 ${entry.scope.file}`);
  }
  const reason = triggerReason(entry.value);
  if (reason) scanned += 1;
}

// ---------------------------------------------------------------------------
// 结果
// ---------------------------------------------------------------------------
if (problems.length > 0) {
  console.error('官网口径不一致：');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

const numericClaims = claims.filter((c) => /[0-9]/.test(render(c.template))).length;
console.log(
  `口径一致：${claims.length} 条白名单（其中 ${numericClaims} 条带数字，数字全部来自 facts）；` +
    `扫描 ${scopeIndex.size} 个区域 / ${scanned} 行待查文案，` +
    `跳过 ${skipped} 行动态与示例（data-copy-skip，上限 ${MAX_SKIPPED_LINES} 行）`
);
console.log('范围：server/portal/index.html 的 meta/og/hero/bento/邀请/footer + server/releases.json 的 subtitle');
