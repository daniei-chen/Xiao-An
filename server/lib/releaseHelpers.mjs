import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const shaCache = new Map();
const shaCacheStats = { hits: 0, misses: 0, fresh: 0 };

export function getShaCacheStats() {
  return { ...shaCacheStats, size: shaCache.size };
}

export function getFileSha256(filePath, stat, options = {}) {
  const key = `${filePath}:${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}`;
  if (!options.fresh) {
    const cached = shaCache.get(key);
    if (cached) {
      shaCacheStats.hits += 1;
      return cached;
    }
    shaCacheStats.misses += 1;
  } else {
    shaCacheStats.fresh += 1;
  }
  const hash = crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
  if (shaCache.size > 16) shaCache.clear();
  shaCache.set(key, hash);
  return hash;
}

export function readReleaseManifest(manifestPath) {
  try {
    if (!fs.existsSync(manifestPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || !parsed.latest) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function resolveLatestApk(releasesDir, manifest, strictMode = false) {
  const declaredName = manifest?.latest?.filename;
  if (declaredName) {
    const declaredPath = path.join(releasesDir, declaredName);
    if (fs.existsSync(declaredPath) && fs.statSync(declaredPath).isFile()) {
      return {
        filename: declaredName,
        fullPath: declaredPath,
        stat: fs.statSync(declaredPath),
      };
    }
  }
  if (strictMode) return null;
  if (!fs.existsSync(releasesDir)) return null;
  const apks = fs
    .readdirSync(releasesDir)
    .filter((f) => f.toLowerCase().endsWith('.apk'))
    .map((f) => {
      const fullPath = path.join(releasesDir, f);
      return { filename: f, fullPath, stat: fs.statSync(fullPath) };
    })
    .filter((x) => x.stat.isFile())
    .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);
  return apks[0] ?? null;
}

export function extractVersionFromFilename(filename, fallback) {
  const stem = String(filename || '').replace(/\.apk$/i, '');
  const m = stem.match(/v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?)/i);
  return m ? m[1] : fallback;
}
