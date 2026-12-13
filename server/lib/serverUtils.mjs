import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { DEFAULT_PROFILE, createEmptyPayload } from '../../packages/core/dist/esm/index.js';
import { MIME_TYPES } from './httpHelpers.mjs';

export function sanitizeSyncKey(raw) {
  const cleaned = String(raw || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,64}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

// 近 N 天按天计数（服务端本地时区的自然日）
export function buildDailySeries(timestamps, days, nowMs) {
  const dayMs = 24 * 3600_000;
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const start = startOfToday.getTime() - (days - 1) * dayMs;
  const buckets = new Array(days).fill(0);
  for (const raw of timestamps || []) {
    const t = Number(raw);
    if (!Number.isFinite(t) || t < start) continue;
    const idx = Math.min(days - 1, Math.floor((t - start) / dayMs));
    if (idx >= 0) buckets[idx] += 1;
  }
  return { start, buckets };
}

export const SYNC_BUCKETS = [
  'records',
  'mistakes',
  'idiomProgress',
  'planTodos',
  'focusSessions',
  'theoryProgress',
  'lectureProgress',
  'preferences',
  'profile',
  'auxiliaryState',
  'deletedTombstones',
  'lastBackupExportAt',
  'customClozeNotes',
  'customIdioms',
  'fsrsStates',
  'dailyCheckIn',
  'mockExams',
  'cognitiveScores',
  'resetAt',
  'shenlunSavedIds',
  'shenlunMasteredIds',
  'idiomXp',
  'idiomBestStreak',
];

export function computeSyncBucketHashes(payload) {
  const out = {};
  for (const key of SYNC_BUCKETS) {
    const raw = payload && Object.prototype.hasOwnProperty.call(payload, key) ? payload[key] : null;
    const val = raw === undefined ? null : raw;
    out[key] = crypto.createHash('sha256').update(JSON.stringify(val)).digest('hex').slice(0, 12);
  }
  return out;
}

export function sendCompressedJson(req, res, status, data, extraHeaders = {}) {
  const raw = JSON.stringify(data);
  const acceptGzip = String(req?.headers?.['accept-encoding'] || '').toLowerCase().includes('gzip');
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Content-Encoding, X-Sync-Key, X-Admin-Token, Authorization, X-App-Version, X-App-Version-Code',
    'Vary': 'Accept-Encoding',
    ...extraHeaders,
  };
  if (acceptGzip && Buffer.byteLength(raw, 'utf8') >= 512) {
    const gz = zlib.gzipSync(raw);
    headers['Content-Encoding'] = 'gzip';
    res.writeHead(status, headers);
    res.end(gz);
    return;
  }
  res.writeHead(status, headers);
  res.end(raw);
}

export function extractBearerToken(req) {
  const raw = String(req.headers.authorization || '').trim();
  if (!raw.toLowerCase().startsWith('bearer ')) return null;
  const tok = raw.slice(7).trim();
  return tok.length >= 16 && tok.length <= 256 ? tok : null;
}

export function safeDecodeURIComponent(value) {
  try {
    return decodeURIComponent(String(value ?? ''));
  } catch {
    return null;
  }
}

export function readJsonBody(req, limitBytes = 4 * 1024 * 1024, opts = {}) {
  const allowGzip = opts?.allowGzip ?? limitBytes >= 512 * 1024;
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        let buf = Buffer.concat(chunks);
        const enc = String(req.headers?.['content-encoding'] || '').toLowerCase();
        if (enc.includes('gzip')) {
          if (!allowGzip) {
            reject(new Error('Unsupported gzip encoding for this endpoint'));
            return;
          }
          if (buf.length > 0) {
            const maxOut = Math.min(limitBytes * 2, 8 * 1024 * 1024);
            buf = zlib.gunzipSync(buf, { maxOutputLength: maxOut });
          }
        }
        const raw = buf.toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

export const INVALID_URI = Symbol('INVALID_URI');

export function resolveSafeFile(baseDir, relPath) {
  const resolvedBase = path.resolve(baseDir);
  const decoded = safeDecodeURIComponent(relPath || '/');
  if (decoded === null) return INVALID_URI;
  const cleaned = decoded.replace(/^\/+/, '');
  const target = path.resolve(resolvedBase, cleaned);
  if (target !== resolvedBase && !target.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return target;
}

export function userSyncKey(userId) {
  return `user:${userId}`;
}

export function generateTempPassword(length = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  while (out.length < length) {
    const idx = crypto.randomInt(0, chars.length);
    out += chars[idx];
  }
  return out;
}

export function extractClientVersion(req, body) {
  const rawVer = String(req?.headers?.['x-app-version'] ?? body?.appVersion ?? '').trim();
  const appVersion = /^[0-9A-Za-z._-]{1,32}$/.test(rawVer) ? rawVer : null;
  const rawCode = Number(req?.headers?.['x-app-version-code'] ?? body?.versionCode);
  const versionCode = Number.isInteger(rawCode) && rawCode > 0 ? rawCode : null;
  return { appVersion, versionCode };
}

export function aggregateClientVersions(users) {
  const buckets = new Map();
  for (const u of users || []) {
    const version = u?.last_app_version ? String(u.last_app_version) : '未上报 / 旧版';
    const versionCode = u?.last_version_code == null ? null : Number(u.last_version_code);
    const seenAt = u?.last_seen_at == null ? null : Number(u.last_seen_at);
    const key = `${version}::${versionCode ?? ''}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      if (seenAt != null && (existing.lastSeenAt == null || seenAt > existing.lastSeenAt)) {
        existing.lastSeenAt = seenAt;
      }
    } else {
      buckets.set(key, {
        version,
        versionCode,
        count: 1,
        lastSeenAt: seenAt,
      });
    }
  }
  return [...buckets.values()].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return (b.versionCode ?? -1) - (a.versionCode ?? -1);
  });
}

export function syncProfileIntoPayload(userRow, payload) {
  const next = { ...(payload || createEmptyPayload()) };
  const serverUpdatedAt = Number(userRow.updated_at || Date.now());
  const existingProfile = next.profile || { ...DEFAULT_PROFILE };
  const useUserRow = serverUpdatedAt >= Number(existingProfile.updatedAt || 0);
  next.profile = {
    nickname: useUserRow ? userRow.nickname : existingProfile.nickname || userRow.nickname,
    avatarUrl: useUserRow ? userRow.avatar_url || undefined : existingProfile.avatarUrl,
    avatarPreset: useUserRow ? userRow.avatar_preset || 'bear-default' : existingProfile.avatarPreset || 'bear-default',
    authProvider: userRow.auth_provider || 'account',
    accountUsername: userRow.username || undefined,
    wechatBound: Boolean(userRow.wechat_openid),
    updatedAt: Math.max(serverUpdatedAt, Number(existingProfile.updatedAt || 0)),
  };
  next.updatedAt = Math.max(Number(next.updatedAt || 0), Date.now());
  return next;
}

export function serveStaticFile(req, res, filePath, cacheControl = 'no-cache') {
  const ext = path.extname(filePath).toLowerCase();
  const stat = fs.statSync(filePath);
  const headers = {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
  };
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

export function serveApkWithRange(req, res, apkInfo, downloadName) {
  const { fullPath, filename, stat } = apkInfo;
  const total = stat.size;
  const asciiName = (downloadName || 'xiaoan-latest.apk').replace(/[^a-zA-Z0-9._-]/g, '-');
  const utf8Name = encodeURIComponent(filename);
  const etag = `"${stat.size}-${Math.trunc(stat.mtimeMs)}"`;
  const baseHeaders = {
    'Content-Type': 'application/vnd.android.package-archive',
    'Content-Disposition': `attachment; filename="${asciiName}"; filename*=UTF-8''${utf8Name}`,
    'Accept-Ranges': 'bytes',
    ETag: etag,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
  };

  const rangeHeader = req.headers.range;
  if (rangeHeader && typeof rangeHeader === 'string') {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(total - 1, Number.parseInt(match[2], 10)) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < total) {
        const chunkSize = end - start + 1;
        res.writeHead(206, {
          ...baseHeaders,
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Content-Length': chunkSize,
        });
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(fullPath, { start, end }).pipe(res);
        return;
      }
    }
    res.writeHead(416, { 'Content-Range': `bytes */${total}` });
    res.end();
    return;
  }

  res.writeHead(200, {
    ...baseHeaders,
    'Content-Length': total,
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(fullPath).pipe(res);
}

export const DEFAULT_HOTSPOTS_PACK = {
  packVersion: '2026.12-genesis',
  updatedAt: '2026-12-07',
  items: [
    {
      id: 'hot_01',
      title: '全国统一大市场“五统一、一开放”纵深推进',
      dateTag: '经济改革高频',
      summary: '破除地方保护和市场分割，清理妨碍公平竞争政策措施，打通要素资源跨区域流动卡点。',
      examAngle: '常识/政治单选重点辨析“市场决定性作用 vs 政府更好发挥作用”；申论 A 卷常考营商环境与区域协同。',
      quizPrompt: '建设全国统一大市场的核心要求之一，是严禁以备案、认证等名义变相实施地方保护，从而发挥（ ）在资源配置中的决定性作用。',
      quizOptions: ['市场', '行政审批', '地方财政补贴', '行业壁垒'],
      answerIndex: 0,
      explanation: '必须坚定发挥市场在资源配置中的决定性作用，更好发挥政府宏观调控与公正监管作用。',
    },
    {
      id: 'hot_02',
      title: '因地制宜发展新质生产力与科技金融融合',
      dateTag: '科技创新焦点',
      summary: '引导“耐心资本”投早、投小、投长期、投硬科技，加速科技成果向产业链和专精特新企业转化。',
      examAngle: '高频考察“耐心资本”“全要素生产率”“科技创新与产业创新深度融合”表述。',
      quizPrompt: '关于“因地制宜发展新质生产力”，下列理解符合政策精神的是（ ）。',
      quizOptions: ['防止一哄而上、盲目照搬，根据本地产业基础与比较优势分类推进', '各地必须同时布局完全一致的未来产业项目', '只需扩建低端产能规模即可', '完全放弃传统制造业改造升级'],
      answerIndex: 0,
      explanation: '“因地制宜”强调实事求是、分类指导，既培育未来产业也运用数智绿色技术改造提升传统产业。',
    },
    {
      id: 'hot_03',
      title: '深化整治形式主义为基层减负工作条例',
      dateTag: '基层治理 B 卷',
      summary: '明确规范考核督查、清理冗余“指尖打卡”群组、严守履职事项清单边界，推动资源下沉一线。',
      examAngle: '申论 B 卷与公文写作高度相关，常要求剖析“指尖留痕”“考核异化”并提对策。',
      quizPrompt: '某镇在整治形式主义为基层减负过程中，下列做法符合要求的是（ ）。',
      quizOptions: ['整合多头报表数据一次采集多方共用，并取消无效签到留痕群', '要求网格员每天拍 6 张工作照发到 5 个群', '把所有原本属于县级部门的审批责任下放到村级', '单纯以线上积分排名代替入户实地办实事'],
      answerIndex: 0,
      explanation: '打通跨部门数据共享、精简无效留痕、编制权责清单才是实质性减负。',
    },
    {
      id: 'hot_04',
      title: '“两重”“两新”政策扩围提效促进内需修复',
      dateTag: '宏观政策必考',
      summary: '统筹推进国家重大战略实施和重点领域安全能力建设（两重），及大规模设备更新和消费品以旧换新（两新）。',
      examAngle: '常识政治多直接考“两重”“两新”准确含义，莫把以旧换新和保障性住房混淆。',
      quizPrompt: '政策语境中的“两新”是指大规模设备更新和（ ）。',
      quizOptions: ['消费品以旧换新', '新能源全面替代', '新型城镇化户籍清零', '新增建设用地翻倍'],
      answerIndex: 0,
      explanation: '“两新”即推动大规模设备更新和消费品以旧换新，是畅通国内大循环的关键抓手。',
    },
  ],
};

export function readHotspotsPack(dataDir) {
  try {
    const file = path.join(dataDir, 'hotspots.json');
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback cleanly
  }
  return DEFAULT_HOTSPOTS_PACK;
}

export function buildOtaManifest(webDistDir) {
  try {
    if (!fs.existsSync(webDistDir)) {
      return { otaReady: false, bundleHash: '', assetCount: 0, updatedAt: 0 };
    }
    const files = [];
    const walkDist = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkDist(full);
        else if (entry.isFile()) files.push(full);
      }
    };
    walkDist(webDistDir);
    files.sort();
    const hasher = crypto.createHash('sha256');
    let latestMtime = 0;
    for (const f of files) {
      const st = fs.statSync(f);
      if (st.mtimeMs > latestMtime) latestMtime = st.mtimeMs;
      hasher.update(path.relative(webDistDir, f).replace(/\\/g, '/'));
      hasher.update(String(st.size));
    }
    return {
      otaReady: files.length > 0,
      bundleHash: hasher.digest('hex').slice(0, 16),
      assetCount: files.length,
      updatedAt: Math.round(latestMtime),
    };
  } catch {
    return { otaReady: false, bundleHash: '', assetCount: 0, updatedAt: 0 };
  }
}
