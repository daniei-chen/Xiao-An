#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

/*
 * 首屏体积守卫：只统计 index.html 里必须加载的资源
 *   - <script src>（入口 chunk）
 *   - <link rel="modulepreload">（入口静态依赖）
 *   - <link rel="stylesheet">（首屏样式）
 * 体积按 gzip(level 9) 计算；超过阈值非零退出。
 *
 * 接入点：`npm run build:web` 的后置步骤（内部就是 `npm run check:bundle`）。
 * 放在构建之后而不是 test 里，是因为它量的是 apps/web/dist 的产物：
 * 干净检出上 dist 不存在，挂到 test 会把「没构建」误判成「体积超标」。
 *
 * 阈值 252,036 B（约 246.1 KiB）是按早期实测值加约 5% 余量定的；当前实测已逼近它
 * （2026-12-05 实测 249,304 B，余量仅 2,732 B ≈ 1.1%）。
 * 不要在这里写死「实测值」——它每次加题库都会变，写死必然过期（这条注释此前就过期过一次）。
 * 当前实测值看 `npm run build:web` 的输出；余量见 `check:bundle` 打印的差值。
 *
 * 注意：这里只统计 index.html 里必须加载的资源（入口 script / modulepreload / 首屏样式）。
 * 懒加载分块不计入，所以新功能走懒加载不会被这个守卫拦。
 */
const MAX_FIRST_SCREEN_GZIP_BYTES = 252_036;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIR = path.join(ROOT, 'apps', 'web', 'dist');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');

function fail(message) {
  console.error(`[bundle-size] ${message}`);
  process.exit(1);
}

function readAttr(tag, attr) {
  const match = tag.match(new RegExp(`\\b${attr}=["']([^"']+)["']`, 'i'));
  return match ? match[1] : null;
}

function formatKiB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

if (!fs.existsSync(INDEX_HTML)) {
  fail(
    `未找到 ${path.relative(ROOT, INDEX_HTML)}。` +
      '请先运行 npm run build:web（或至少构建 apps/web）后再执行体积检查。',
  );
}

const html = fs.readFileSync(INDEX_HTML, 'utf8');
const refs = [];

for (const tag of html.match(/<script\b[^>]*>/gi) || []) {
  const src = readAttr(tag, 'src');
  if (src) refs.push({ kind: 'js', href: src });
}

for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
  const rel = (readAttr(tag, 'rel') || '').toLowerCase();
  if (rel !== 'modulepreload' && rel !== 'stylesheet') continue;
  const href = readAttr(tag, 'href');
  if (href) refs.push({ kind: rel === 'stylesheet' ? 'css' : 'js', href });
}

const uniqueRefs = [...new Map(refs.map((ref) => [ref.href, ref])).values()];
if (uniqueRefs.length === 0) {
  fail('index.html 中没有找到入口 script / modulepreload / stylesheet，无法统计首屏体积。');
}

let total = 0;
for (const ref of uniqueRefs) {
  const relPath = ref.href.replace(/^\.?\//, '');
  const filePath = path.resolve(DIST_DIR, relPath);
  if (filePath !== DIST_DIR && !filePath.startsWith(DIST_DIR + path.sep)) {
    fail(`资源路径越界：${ref.href}`);
  }
  if (!fs.existsSync(filePath)) {
    fail(`首屏资源不存在：${ref.href}（构建产物不完整？请重新 npm run build:web）`);
  }
  const bytes = fs.readFileSync(filePath);
  const gzipBytes = zlib.gzipSync(bytes, { level: 9 }).length;
  total += gzipBytes;
  console.log(`  ${ref.href}  ${bytes.length} B → ${gzipBytes} B (gzip, ${ref.kind})`);
}

if (total > MAX_FIRST_SCREEN_GZIP_BYTES) {
  fail(
    `首屏 JS+CSS（gzip）${total} B（${formatKiB(total)}）超过上限 ` +
      `${MAX_FIRST_SCREEN_GZIP_BYTES} B（${formatKiB(MAX_FIRST_SCREEN_GZIP_BYTES)}）。` +
      '请检查是否把数据包塞回了首屏。',
  );
}

console.log(
  `[bundle-size] 通过：首屏 ${uniqueRefs.length} 个文件，gzip ${total} B（${formatKiB(total)}），` +
    `上限 ${MAX_FIRST_SCREEN_GZIP_BYTES} B（${formatKiB(MAX_FIRST_SCREEN_GZIP_BYTES)}）。`,
);

// 额外防线：禁止任何产物生成 @xingce/core 全量桶 esm-*.js（动态 import('@xingce/core') 曾拉起 21MB 全量分包）。
const ASSETS_DIR = path.join(DIST_DIR, 'assets');
if (fs.existsSync(ASSETS_DIR)) {
  const barrelFiles = fs
    .readdirSync(ASSETS_DIR)
    .filter((name) => /^esm-[A-Za-z0-9_-]+\.js$/.test(name));
  if (barrelFiles.length > 0) {
    fail(
      `检测到 @xingce/core 全量入口分块 (${barrelFiles.join(', ')})，` +
        '请将 import("@xingce/core") 替换为具体子路径 @xingce/core/<module>。',
    );
  }
}
