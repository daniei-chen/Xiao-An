#!/usr/bin/env node
// 构建后生成 apps/web/dist/offline-manifest.json，供 Web / iPad PWA 按模块一键离线预缓存。
// 用法：node scripts/gen-offline-manifest.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DEFAULT_DIST_DIR = path.join(ROOT, 'apps', 'web', 'dist');
const VERSION_PATH = path.join(ROOT, 'version.json');

export const OFFLINE_GROUP_ORDER = [
  { id: 'core', label: '核心框架与基础题库' },
  { id: 'verbal', label: '言语理解与词库' },
  { id: 'judgment', label: '判断推理题库' },
  { id: 'common_sense', label: '常识判断题库' },
  { id: 'theory', label: '政治理论与马克讲义' },
  { id: 'shenlun', label: '申论提分宝库' },
  { id: 'corpus', label: '语料 / 资料分析 / 母题与模考' },
  { id: 'search', label: '全站离线搜索索引' },
];

/**
 * 纯函数：将构建产物相对路径归入 8 个可读模块。
 * @param {string} relPath 相对于 dist 根目录的正斜杠路径（不含 ./）
 */
export function classifyOfflineAsset(relPath) {
  const norm = String(relPath).replace(/\\/g, '/').replace(/^\.\//, '');
  const base = norm.split('/').pop() || norm;

  if (
    base.startsWith('data-search-index') ||
    base.startsWith('searchIndex.generated') ||
    base.startsWith('GlobalSearchModal')
  ) {
    return 'search';
  }
  if (
    base.startsWith('data-idioms') ||
    base.startsWith('data-idiom-context') ||
    base.startsWith('data-reading-fragments') ||
    base.startsWith('data-verbal-extra') ||
    base.startsWith('IdiomStudyPage') ||
    base.startsWith('VerbalChoiceRunner') ||
    base.startsWith('VerbalConfusableView') ||
    base.startsWith('VerbalSentenceView') ||
    base.startsWith('IdiomContextRunner') ||
    base.startsWith('ReadingFragmentRunner')
  ) {
    return 'verbal';
  }
  if (base.startsWith('data-judgment') || base.startsWith('JudgmentPage')) {
    return 'judgment';
  }
  if (base.startsWith('data-common-sense') || base.startsWith('CommonSensePage')) {
    return 'common_sense';
  }
  if (
    base.startsWith('data-theory') ||
    base.startsWith('data-mark-lecture') ||
    base.startsWith('TheoryPage') ||
    base.startsWith('MarkLectureReader') ||
    base.startsWith('PoliticalComboRunner')
  ) {
    return 'theory';
  }
  if (
    base.startsWith('data-shenlun') ||
    base.startsWith('ShenlunPage') ||
    base.startsWith('ShenlunGridWorkshop')
  ) {
    return 'shenlun';
  }
  if (
    base.startsWith('data-verbal-corpus') ||
    base.startsWith('VerbalCorpusPage') ||
    base.startsWith('ContentAuditPage') ||
    base.startsWith('data-da-sets') ||
    base.startsWith('data-quant-templates') ||
    base.startsWith('data-micro-mock')
  ) {
    return 'corpus';
  }
  return 'core';
}

function walkAssets(rootDir, curDir = rootDir, out = []) {
  if (!fs.existsSync(curDir)) return out;
  for (const entry of fs.readdirSync(curDir, { withFileTypes: true })) {
    const full = path.join(curDir, entry.name);
    if (entry.isDirectory()) {
      walkAssets(rootDir, full, out);
      continue;
    }
    if (!entry.isFile()) continue;
    const rel = path.relative(rootDir, full).replace(/\\/g, '/');
    if (rel === 'sw.js' || rel === 'offline-manifest.json' || rel.endsWith('.map')) continue;
    const isRootStatic =
      rel === 'index.html' ||
      rel === 'manifest.webmanifest' ||
      rel === 'favicon.png' ||
      rel === 'apple-touch-icon.png';
    const isBundledAsset =
      (rel.startsWith('assets/') && /\.(?:js|css|json|png|svg|woff2?)$/i.test(rel)) ||
      (rel.startsWith('data/') && /\.json$/i.test(rel));
    if (!isRootStatic && !isBundledAsset) continue;
    const stat = fs.statSync(full);
    out.push({ path: `./${rel}`, rel, bytes: stat.size });
  }
  return out;
}

/**
 * 扫描 distDir 生成确定性离线清单对象。
 */
export function buildOfflineManifest({ distDir, version, versionCode, cacheName }) {
  const rawFiles = walkAssets(distDir).sort((a, b) => a.path.localeCompare(b.path));
  const buckets = new Map(OFFLINE_GROUP_ORDER.map((g) => [g.id, []]));

  for (const file of rawFiles) {
    const groupId = classifyOfflineAsset(file.rel);
    const list = buckets.get(groupId) ?? buckets.get('core');
    list.push({ path: file.path, bytes: file.bytes });
  }

  const groups = OFFLINE_GROUP_ORDER.map((g) => {
    const files = buckets.get(g.id) ?? [];
    const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
    return {
      id: g.id,
      label: g.label,
      files,
      totalBytes,
    };
  });

  const totalBytes = rawFiles.reduce((sum, f) => sum + f.bytes, 0);
  return {
    version,
    versionCode,
    cacheName,
    totalFiles: rawFiles.length,
    totalBytes,
    groups,
  };
}

function main() {
  if (!fs.existsSync(DEFAULT_DIST_DIR)) {
    console.error(`[gen-offline-manifest] ❌ 找不到 ${path.relative(ROOT, DEFAULT_DIST_DIR)}`);
    process.exit(1);
  }
  const v = JSON.parse(fs.readFileSync(VERSION_PATH, 'utf8'));
  const version = String(v.version);
  const versionCode = Number(v.versionCode);
  const cacheName = `xiaoan-web-assets-v${version}-${versionCode}`;

  const manifest = buildOfflineManifest({
    distDir: DEFAULT_DIST_DIR,
    version,
    versionCode,
    cacheName,
  });

  const outPath = path.join(DEFAULT_DIST_DIR, 'offline-manifest.json');
  fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(
    `[gen-offline-manifest] ✅ 已生成 ${path.relative(ROOT, outPath)}：${manifest.totalFiles} 个静态资源，总计 ${(
      manifest.totalBytes /
      (1024 * 1024)
    ).toFixed(2)} MB`
  );
}

const isEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isEntry) {
  main();
}
