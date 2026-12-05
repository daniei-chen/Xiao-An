import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

/* ============================================================================
 * 对比度守卫（v0.0.8）
 * ----------------------------------------------------------------------------
 * 为什么必须自动断言：这是排版里**唯一**能自动判定的质量项。字号/圆角/行高能扫字面量，
 * 但「看起来发不发闷」只能人工看；对比度是纯数学，可判定。
 *
 * 关键设计：**从 theme.css 实际解析变量再算 WCAG**，不写死期望的 hex。
 * 写死期望值的话，谁改了颜色守卫都不会响——那等于没有守卫。
 *
 * 判定口径：正文 ≥ 4.5:1（WCAG AA）。--text-muted 常用于辅助说明文字，
 * 属正文而非大字，不能用 3:1 的大字标准放宽。
 * ========================================================================== */

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(TESTS_DIR, '..', '..', '..');
const THEME_CSS = path.join(REPO_DIR, 'apps', 'web', 'src', 'styles', 'theme.css');

/** WCAG 正文最低对比度。 */
const MIN_CONTRAST = 4.5;

/** 相对亮度（WCAG 2.x 定义）。 */
export function relativeLuminance(hex) {
  const h = String(hex).replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`不是 6 位 hex：${hex}`);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const f = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** 对比度（WCAG 2.x）。 */
export function contrastRatio(fg, bg) {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * 纯判定：从 theme.css 解析出各主题的变量。
 * 靠 `[data-theme="dark"]` 之类的作用域区分；找不到就用 `:root` 的值。
 * @param {string} css
 * @returns {{ light: Record<string,string>, dark: Record<string,string> }}
 */
export function parseThemeVars(css) {
  const pick = (block) => {
    const out = {};
    for (const m of block.matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
      out[m[1]] = m[2];
    }
    return out;
  };
  // 深色作用域：兼容 [data-theme="dark"] 与 .dark
  const darkMatch = css.match(/\[data-theme=["']dark["']\][^{]*\{([\s\S]*?)\n\}/) || css.match(/\.dark[^{]*\{([\s\S]*?)\n\}/);
  const dark = darkMatch ? pick(darkMatch[1]) : {};
  // 浅色：第一个 :root 块
  const lightMatch = css.match(/:root\s*\{([\s\S]*?)\n\}/);
  const light = lightMatch ? pick(lightMatch[1]) : {};
  return { light, dark };
}

function readTheme() {
  assert.ok(fs.existsSync(THEME_CSS), `找不到 theme.css：${THEME_CSS}`);
  return parseThemeVars(fs.readFileSync(THEME_CSS, 'utf8'));
}

test('对比度：浅色 text-muted 在白底上 ≥ 4.5', () => {
  const { light } = readTheme();
  const fg = light['--text-muted'];
  const bg = light['--bg'];
  assert.ok(fg && bg, `解析不到变量：--text-muted=${fg} --bg=${bg}`);
  const r = contrastRatio(fg, bg);
  assert.ok(r >= MIN_CONTRAST, `--text-muted ${fg} 在 ${bg} 上只有 ${r.toFixed(2)}:1，低于 ${MIN_CONTRAST}:1`);
});

test('对比度：深色 text-muted 在黑底上 ≥ 4.5', () => {
  const { dark } = readTheme();
  const fg = dark['--text-muted'];
  const bg = dark['--bg'];
  assert.ok(fg && bg, `解析不到深色变量：--text-muted=${fg} --bg=${bg}`);
  const r = contrastRatio(fg, bg);
  assert.ok(r >= MIN_CONTRAST, `深色 --text-muted ${fg} 在 ${bg} 上只有 ${r.toFixed(2)}:1，低于 ${MIN_CONTRAST}:1`);
});

test('对比度：浅色 accent 压白字 ≥ 4.5', () => {
  const { light } = readTheme();
  const accent = light['--accent'];
  const onAccent = light['--accent-contrast'];
  assert.ok(accent && onAccent, `解析不到变量：--accent=${accent} --accent-contrast=${onAccent}`);
  const r = contrastRatio(onAccent, accent);
  assert.ok(r >= MIN_CONTRAST, `--accent ${accent} 上压 ${onAccent} 只有 ${r.toFixed(2)}:1，低于 ${MIN_CONTRAST}:1`);
});

test('对比度：深色 accent 压白字 ≥ 4.5', () => {
  const { dark } = readTheme();
  const accent = dark['--accent'];
  const onAccent = dark['--accent-contrast'];
  assert.ok(accent && onAccent, `解析不到深色变量：--accent=${accent} --accent-contrast=${onAccent}`);
  const r = contrastRatio(onAccent, accent);
  assert.ok(r >= MIN_CONTRAST, `深色 --accent ${accent} 上压 ${onAccent} 只有 ${r.toFixed(2)}:1，低于 ${MIN_CONTRAST}:1`);
});

test('对比度：次要文字两套主题都 ≥ 4.5', () => {
  const { light, dark } = readTheme();
  const cases = [
    ['浅色', light['--text-secondary'], light['--bg']],
    ['深色', dark['--text-secondary'], dark['--bg']],
  ];
  for (const [name, fg, bg] of cases) {
    assert.ok(fg && bg, `${name}解析不到 --text-secondary / --bg`);
    const r = contrastRatio(fg, bg);
    assert.ok(r >= MIN_CONTRAST, `${name} --text-secondary ${fg} 在 ${bg} 上只有 ${r.toFixed(2)}:1`);
  }
});

test('反向夹具：WCAG 计算口径正确', () => {
  // 纯白 vs 纯黑 = 21:1（理论最大值）
  assert.ok(Math.abs(contrastRatio('#ffffff', '#000000') - 21) < 0.01, '白对黑应为 21:1');
  // 同色 = 1:1
  assert.ok(Math.abs(contrastRatio('#123456', '#123456') - 1) < 1e-9, '同色应为 1:1');
  // 顺序无关
  assert.ok(Math.abs(contrastRatio('#ffffff', '#000000') - contrastRatio('#000000', '#ffffff')) < 1e-9);
  // 修复前的值必须判为不达标（证明守卫真的在防回归）
  assert.ok(contrastRatio('#86868b', '#ffffff') < MIN_CONTRAST, '#86868b 是修复前的值，应不达标');
  assert.ok(contrastRatio('#007aff', '#ffffff') < MIN_CONTRAST, '#007aff 是修复前的值，应不达标');
  assert.ok(contrastRatio('#0a84ff', '#ffffff') < MIN_CONTRAST, '#0a84ff 是修复前的值，应不达标');
});

test('反向夹具：非法 hex 必须抛错而不是静默算错', () => {
  assert.throws(() => relativeLuminance('#fff'), /6 位 hex/);
  assert.throws(() => relativeLuminance('rgb(0,0,0)'), /6 位 hex/);
  assert.throws(() => relativeLuminance(''), /6 位 hex/);
});

test('反向夹具：theme.css 解析能区分两套主题', () => {
  const { light, dark } = readTheme();
  assert.notEqual(light['--bg'], dark['--bg'], '浅色与深色背景应不同，否则解析失败');
  assert.ok(light['--text-muted'] && dark['--text-muted'], '两套主题都必须解析到 --text-muted');
});
