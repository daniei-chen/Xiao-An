#!/usr/bin/env node
/**
 * 板块命名一致性检查（v0.0.7）。
 *
 * 起因：首页和官网曾各写一遍板块名，改一处必定漏一处。这里把板块名当成一条契约：
 * App 与官网必须出现同一个正式名，且旧名不允许在任何用户可见的前端目录里残留。
 *
 * 口径（陈陈 2026-12-04 拍板）：
 * - 正式名用行测真卷的官方板块名「言语理解与表达」，因此卡片标题、官网、README 都必须是全名；
 * - 首页五分类胶囊仍用短名「言语理解」——375px 屏放不下 7 字，胶囊会变成横向滚动；
 *   短名只允许出现在 PracticeHome.tsx 里，且全名必须同时存在（防止有人只改短名、卡片标题漏改）。
 *
 * 注意：旧名与禁用术语一律用「推导 / 转义」写出，不在本文件留下字面，
 * 这样全仓 grep 才能干净地为 0，同时这条守卫依旧生效。
 *
 * 用法：node apps/web/scripts/check-section-names.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..', '..');

/** 唯一的正式板块名。改这里时，必须同步改 apps/web、server/portal 与 README。 */
const VERBAL_NAME = '言语理解与表达';
/** 导航胶囊短名，只允许出现在 App 首页。 */
const VERBAL_TAB_LABEL = '言语理解';
// 旧板块名 = 短名把「理解」换回旧词。
// 用拼接推导，避免把废弃字样写进本文件（否则全仓 grep 永远不为 0）。
const BANNED_NAMES = [VERBAL_TAB_LABEL.replace('理解', '逻辑')];
// v0.0.7 前的旧说法，统一改成「填空」。转义写出，理由同上。
const BANNED_TERMS = [String.fromCharCode(0x6316, 0x7a7a)];

const count = (text, needle) => text.split(needle).length - 1;

const targets = [
  { label: 'App 首页', file: 'apps/web/src/pages/PracticeHome.tsx', allowTabLabel: true },
  { label: '官网', file: 'server/portal/index.html', allowTabLabel: false },
  { label: 'README', file: 'README.md', allowTabLabel: false },
];

const problems = [];

for (const { label, file, allowTabLabel } of targets) {
  const abs = path.join(repo, file);
  if (!fs.existsSync(abs)) {
    problems.push(`[${label}] 找不到文件 ${file}（跳过前请确认仓库结构没变）`);
    continue;
  }
  const text = fs.readFileSync(abs, 'utf8');
  const full = count(text, VERBAL_NAME);
  if (full === 0) problems.push(`[${label}] 缺少正式板块名「${VERBAL_NAME}」`);
  // 全名里含短名，所以裸短名的数量必须等于全名数量；多出来的就是没改到位的旧写法。
  const bare = count(text, VERBAL_TAB_LABEL) - full;
  if (!allowTabLabel && bare > 0) problems.push(`[${label}] 有 ${bare} 处只写了短名「${VERBAL_TAB_LABEL}」`);
  if (allowTabLabel && full === 0 && bare > 0) {
    problems.push(`[${label}] 只改了导航短名，卡片标题仍是短名`);
  }
}

// src 与静态页里都不许再有旧名
const scanDirs = ['apps/web/src', 'server/portal', 'server/admin'];
for (const dir of scanDirs) {
  const abs = path.join(repo, dir);
  if (!fs.existsSync(abs)) continue;
  for (const file of walk(abs)) {
    if (!/\.(tsx?|jsx?|html|css)$/.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const bad of [...BANNED_NAMES, ...BANNED_TERMS]) {
      if (text.includes(bad)) problems.push(`[${path.relative(repo, file)}] 禁用词「${bad}」`);
    }
  }
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const abs = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(abs) : [abs];
  });
}

if (problems.length > 0) {
  console.error('板块命名不一致：');
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}
console.log(`命名一致：${VERBAL_NAME}（App 卡片 + 官网 + README），导航短名仅限 App，无旧名与禁用词残留`);
