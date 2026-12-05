import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

/* ============================================================================
 * 排版棘轮（v0.0.8）
 * ----------------------------------------------------------------------------
 * 为什么要棘轮：字号曾有 23 档、圆角 23 档、行高 19 档——同一用途的不同写法各自漂移。
 * v0.0.8 把它们收敛到 11 / 8（含 3 个胶囊档）/ 5 档。收敛本身是机械替换，
 * 真正的风险是**下次又漂回去**：没有人会在加新页面时回头数档位。
 *
 * 做法照抄 gates.test.mjs 的导出棘轮：新值不在白名单即失败，老值放行。
 * 白名单是「收敛后的档位」，不是「曾经出现过的所有值」——后者等于不约束。
 *
 * 只扫字面量，不解析 CSS：零依赖（硬约束），且不引入浏览器自动化。
 * ========================================================================== */

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(TESTS_DIR, '..', '..', '..');
const SRC_DIR = path.join(REPO_DIR, 'apps', 'web', 'src');

/** 收敛后的字号白名单（11 档）。 */
const FONT_SIZES = new Set([10, 11, 12, 13, 14, 16, 20, 24, 28, 42, 56]);

/** 收敛后的圆角白名单（5 档数值 + 3 档胶囊语义 + 1 档浮动面板）。 */
const RADII = new Set([6, 10, 14, 18, 24, 32, 99, 999, 9999]);

/** 收敛后的行高白名单（5 档）。 */
const LINE_HEIGHTS = new Set(['1.1', '1.4', '1.5', '1.7', '1.8']);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (/\.(?:tsx|ts|css)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

/**
 * 纯判定：从源码里扫出所有字面量取值。
 * 只认两种写法：`fontSize: 12`（JS 内联）与 `font-size: 12px`（CSS）。
 * @param {string} source
 * @returns {{ fonts: number[], radii: number[], lines: string[] }}
 */
export function scanTypographyLiterals(source) {
  const fonts = [];
  const radii = [];
  const lines = [];
  for (const m of source.matchAll(/fontSize:\s*(\d+)(?!\d)/g)) fonts.push(Number(m[1]));
  for (const m of source.matchAll(/font-size:\s*(\d+)px/g)) fonts.push(Number(m[1]));
  for (const m of source.matchAll(/borderRadius:\s*(\d+)(?!\d)/g)) radii.push(Number(m[1]));
  for (const m of source.matchAll(/border-radius:\s*(\d+)px/g)) radii.push(Number(m[1]));
  for (const m of source.matchAll(/lineHeight:\s*([\d.]+)(?!\d)/g)) lines.push(m[1]);
  return { fonts, radii, lines };
}

function collectAll() {
  const fonts = new Set();
  const radii = new Set();
  const lines = new Set();
  const files = walk(SRC_DIR);
  for (const file of files) {
    const { fonts: f, radii: r, lines: l } = scanTypographyLiterals(fs.readFileSync(file, 'utf8'));
    for (const v of f) fonts.add(v);
    for (const v of r) radii.add(v);
    for (const v of l) lines.add(v);
  }
  return { fonts: [...fonts].sort((a, b) => a - b), radii: [...radii].sort((a, b) => a - b), lines: [...lines].sort() };
}

test('排版棘轮：字号档位不得超出白名单', () => {
  const { fonts } = collectAll();
  const offenders = fonts.filter((v) => !FONT_SIZES.has(v));
  assert.deepEqual(
    offenders,
    [],
    `出现白名单外的字号：${offenders.join(', ')}。` +
      `允许的档位：${[...FONT_SIZES].sort((a, b) => a - b).join(', ')}。` +
      '新增字号请复用现有档位；确需新档位时同步更新本白名单。',
  );
});

test('排版棘轮：圆角档位不得超出白名单', () => {
  const { radii } = collectAll();
  const offenders = radii.filter((v) => !RADII.has(v));
  assert.deepEqual(
    offenders,
    [],
    `出现白名单外的圆角：${offenders.join(', ')}。` +
      `允许的档位：${[...RADII].sort((a, b) => a - b).join(', ')}（99/999/9999 是胶囊/圆形语义，保留）。`,
  );
});

test('排版棘轮：行高档位不得超出白名单', () => {
  const { lines } = collectAll();
  const offenders = lines.filter((v) => !LINE_HEIGHTS.has(v));
  assert.deepEqual(
    offenders,
    [],
    `出现白名单外的行高：${offenders.join(', ')}。允许的档位：${[...LINE_HEIGHTS].sort().join(', ')}。`,
  );
});

test('反向夹具：白名单外的取值必须被扫出来', () => {
  const sample = `
    const a = { fontSize: 17, borderRadius: 15, lineHeight: 1.65 };
    .b { font-size: 19px; border-radius: 22px; }
  `;
  const { fonts, radii, lines } = scanTypographyLiterals(sample);
  assert.deepEqual(fonts.sort((a, b) => a - b), [17, 19], '两种字号写法都要扫到');
  assert.deepEqual(radii.sort((a, b) => a - b), [15, 22]);
  assert.deepEqual(lines, ['1.65']);

  const fontOff = fonts.filter((v) => !FONT_SIZES.has(v));
  const radiusOff = radii.filter((v) => !RADII.has(v));
  const lineOff = lines.filter((v) => !LINE_HEIGHTS.has(v));
  assert.ok(fontOff.length > 0 && radiusOff.length > 0 && lineOff.length > 0, '这些值都应判为违规');
});

test('反向夹具：胶囊圆角必须放行（语义保留，不是漏网）', () => {
  const { radii } = scanTypographyLiterals('const a = { borderRadius: 999 }; const b = { borderRadius: 99 };');
  assert.ok(radii.every((v) => RADII.has(v)), '99/999 是胶囊语义，必须在白名单内');
});

test('收敛成果记录：档位数确实降下来了', () => {
  const { fonts, radii, lines } = collectAll();
  // 收敛前：字号 23 档、圆角 23 档、行高 19 档
  assert.ok(fonts.length <= 11, `字号档位数 ${fonts.length} 超过收敛目标 11`);
  assert.ok(radii.length <= 9, `圆角档位数 ${radii.length} 超过收敛目标 9（5 数值 + 3 胶囊 + 1 浮动面板）`);
  assert.ok(lines.length <= 5, `行高档位数 ${lines.length} 超过收敛目标 5`);
});
