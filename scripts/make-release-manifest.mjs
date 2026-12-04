#!/usr/bin/env node
// 从 APK 二进制里读出真实的 version / versionCode / 大小 / SHA-256 / 签名证书 SHA-256，
// 写成 <downloadName>.release-manifest.json（纯 ASCII 文件名，查找只走这个文件）。
//
// 目的：让「发出去的 APK」自己说话，服务端/发布脚本不再靠文件名猜版本。
// 零依赖：ZIP 中央目录、AndroidManifest.xml 二进制 XML（AXML）、APK Signing Block（v2/v3）
// 全部由本脚本自己解析，服务器上只要 Node 就能跑（不需要 aapt / apksigner）。
//
// 用法：
//   node scripts/make-release-manifest.mjs <path/to/app.apk> [--out <manifest.json>] [--download-name <xiaoan-v0.0.6.apk>]
// 退出码：0 成功；1 参数/解析/校验失败。
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function fail(message) {
  console.error(`[release-manifest] ❌ ${message}`);
  process.exit(1);
}

function info(message) {
  console.log(`[release-manifest] ${message}`);
}

// ---------------------------------------------------------------------------
// ZIP（只读：中央目录 → 本地文件头 → 单文件 inflate）
// ---------------------------------------------------------------------------
const EOCD_SIG = 0x06054b50;
const CEN_SIG = 0x02014b50;
const LOC_SIG = 0x04034b50;

function readZipEntries(buf) {
  // EOCD 在文件尾部，最多 22 + 65535 字节注释
  const minPos = Math.max(0, buf.length - 22 - 0xffff);
  let eocd = -1;
  for (let i = buf.length - 22; i >= minPos; i -= 1) {
    if (buf.readUInt32LE(i) === EOCD_SIG) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('不是合法 ZIP/APK：找不到中央目录结尾记录（EOCD）');

  const entryCount = buf.readUInt16LE(eocd + 10);
  const cenOffset = buf.readUInt32LE(eocd + 16);
  if (cenOffset <= 0 || cenOffset >= buf.length) throw new Error('ZIP 中央目录偏移非法');

  const entries = new Map();
  let p = cenOffset;
  for (let i = 0; i < entryCount; i += 1) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== CEN_SIG) break;
    const method = buf.readUInt16LE(p + 10);
    const compressedSize = buf.readUInt32LE(p + 20);
    const uncompressedSize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    entries.set(name, { name, method, compressedSize, uncompressedSize, localOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return { entries, eocd, cenOffset };
}

function readZipFile(buf, entry) {
  const p = entry.localOffset;
  if (buf.readUInt32LE(p) !== LOC_SIG) throw new Error(`ZIP 本地文件头损坏：${entry.name}`);
  const nameLen = buf.readUInt16LE(p + 26);
  const extraLen = buf.readUInt16LE(p + 28);
  const dataStart = p + 30 + nameLen + extraLen;
  const dataEnd = dataStart + entry.compressedSize;
  if (entry.method === 0) return buf.subarray(dataStart, dataEnd);
  if (entry.method === 8) return zlib.inflateRawSync(buf.subarray(dataStart, dataEnd));
  throw new Error(`不支持的 ZIP 压缩方式 ${entry.method}：${entry.name}`);
}

// ---------------------------------------------------------------------------
// AXML（AndroidManifest.xml 是二进制 XML）
// ---------------------------------------------------------------------------
const RES_STRING_POOL = 0x0001;
const RES_XML_START_ELEMENT = 0x0102;

function parseStringPool(chunk) {
  const stringCount = chunk.readUInt32LE(8);
  const flags = chunk.readUInt32LE(16);
  const stringsStart = chunk.readUInt32LE(20);
  const utf8 = (flags & 0x100) !== 0;
  const base = 8 + 20; // chunk header 8 + pool header 20
  const offsets = [];
  for (let i = 0; i < stringCount; i += 1) offsets.push(chunk.readUInt32LE(base + i * 4));

  const strings = offsets.map((off) => {
    let p = stringsStart + off;
    if (utf8) {
      // UTF-8：先 1-2 字节字符数，再 1-2 字节字节数（都是变长）
      p += (chunk[p] & 0x80) !== 0 ? 2 : 1;
      let byteLen = chunk[p];
      if ((byteLen & 0x80) !== 0) {
        byteLen = ((byteLen & 0x7f) << 8) | chunk[p + 1];
        p += 2;
      } else {
        p += 1;
      }
      return chunk.toString('utf8', p, p + byteLen);
    }
    // UTF-16：1-2 字节字符数 + 2 字节字符串（null 结尾）
    let len = chunk.readUInt16LE(p);
    p += 2;
    if ((len & 0x8000) !== 0) {
      len = ((len & 0x7fff) << 16) | chunk.readUInt16LE(p);
      p += 2;
    }
    return chunk.toString('utf16le', p, p + len * 2);
  });
  return strings;
}

function readAttributeValue(attrBuf, p, strings) {
  const rawValue = attrBuf.readInt32LE(p + 8);
  const dataType = attrBuf.readUInt8(p + 15);
  const data = attrBuf.readUInt32LE(p + 16);
  if (rawValue >= 0 && rawValue < strings.length) return strings[rawValue];
  if (dataType === 0x03) {
    return data < strings.length ? strings[data] : String(data);
  }
  if (dataType === 0x10) return data | 0; // INT_DEC（versionCode）
  if (dataType === 0x11) return `0x${data.toString(16)}`;
  if (dataType === 0x12) return data === 1; // boolean
  return data;
}

function parseManifest(axml) {
  if (axml.readUInt16LE(0) !== 0x0003) throw new Error('AndroidManifest.xml 不是二进制 XML');
  let strings = [];
  let pos = axml.readUInt16LE(2);
  const total = axml.readUInt32LE(4);
  while (pos + 8 <= total) {
    const type = axml.readUInt16LE(pos);
    const headerSize = axml.readUInt16LE(pos + 2);
    const size = axml.readUInt32LE(pos + 4);
    if (size < 8) break;

    if (type === RES_STRING_POOL) {
      strings = parseStringPool(axml.subarray(pos, pos + size));
    } else if (type === RES_XML_START_ELEMENT) {
      const body = pos + headerSize;
      const nameIdx = axml.readUInt32LE(body + 4);
      const elName = strings[nameIdx] || '';
      if (elName === 'manifest') {
        const attributeStart = axml.readUInt16LE(body + 8);
        const attributeSize = axml.readUInt16LE(body + 10);
        const attributeCount = axml.readUInt16LE(body + 12);
        const attrs = {};
        for (let i = 0; i < attributeCount; i += 1) {
          const ap = body + attributeStart + i * attributeSize;
          const attrName = strings[axml.readUInt32LE(ap + 4)] || '';
          attrs[attrName] = readAttributeValue(axml, ap, strings);
        }
        return attrs;
      }
    }
    pos += size;
  }
  throw new Error('AndroidManifest.xml 里找不到 <manifest> 元素');
}

// ---------------------------------------------------------------------------
// APK Signing Block（v2 / v3）：取第一张签名证书的 SHA-256
//
// 定义：证书 DER 字节（即 APK 签名块里原样存储的字节）的 SHA-256，与 Android
// 侧 Signature / Java Certificate.getEncoded() 的语义一致，可被任何工具从 APK 复算。
// 注意：keytool / `openssl x509 -fingerprint` 打印的是证书按 X.509 重新编码后的摘要，
// 本仓库这张证书两者不同（DER 摘要 646dcb… vs keytool 029ce0…）。比对时请用本脚本
// 或 `sha256sum` 算 DER，不要拿 keytool 指纹来对比。
// ---------------------------------------------------------------------------
const APK_SIG_MAGIC = 'APK Sig Block 42';
const V2_BLOCK_ID = 0x7109871a;
const V3_BLOCK_ID = 0xf05368c0;

function readLengthPrefixed(buf, offset) {
  if (offset + 4 > buf.length) throw new Error('签名块长度前缀越界');
  const len = buf.readUInt32LE(offset);
  const start = offset + 4;
  const end = start + len;
  if (end > buf.length) throw new Error('签名块长度越界');
  return { value: buf.subarray(start, end), next: end };
}

function parseCertificateDigest(signedData) {
  // signedData = digests(seq) + certificates(seq) + attributes(seq)
  const digests = readLengthPrefixed(signedData, 0);
  const certificates = readLengthPrefixed(signedData, digests.next);
  if (certificates.value.length === 0) return null;
  const first = readLengthPrefixed(certificates.value, 0);
  return crypto.createHash('sha256').update(first.value).digest('hex');
}

function readSignerSha256(buf, cenOffset) {
  // APK Signing Block 紧贴在中央目录（central directory）之前，footer 的 magic 在 cenOffset-16。
  if (cenOffset < 32) return null;
  if (buf.toString('latin1', cenOffset - 16, cenOffset) !== APK_SIG_MAGIC) return null;

  const sizeInFooter = Number(buf.readBigUInt64LE(cenOffset - 24));
  const blockStart = cenOffset - sizeInFooter - 8;
  if (!Number.isFinite(sizeInFooter) || blockStart < 0) return null;

  let p = blockStart + 8;
  const end = cenOffset - 24;
  let v3Cert = null;
  while (p + 12 <= end) {
    const len = Number(buf.readBigUInt64LE(p));
    if (len < 4) break;
    const id = buf.readUInt32LE(p + 8);
    const value = buf.subarray(p + 12, p + 8 + len);

    if (id === V2_BLOCK_ID || id === V3_BLOCK_ID) {
      try {
        const signers = readLengthPrefixed(value, 0).value;
        const signer = readLengthPrefixed(signers, 0).value;
        const signedData = readLengthPrefixed(signer, 0).value;
        const digest = parseCertificateDigest(signedData);
        if (digest && id === V2_BLOCK_ID) return digest;
        if (digest && !v3Cert) v3Cert = digest;
      } catch {
        // 结构不认识就跳过，继续看下一个块
      }
    }
    p += 8 + len;
  }
  return v3Cert;
}

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const args = { apk: '', out: '', downloadName: '' };
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--out') args.out = argv[++i] || '';
    else if (a === '--download-name') args.downloadName = argv[++i] || '';
    else if (a.startsWith('--')) fail(`未知参数 ${a}`);
    else rest.push(a);
  }
  args.apk = rest[0] || '';
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.apk) fail('用法: node scripts/make-release-manifest.mjs <app.apk> [--out <manifest.json>]');
  if (!fs.existsSync(args.apk) || !fs.statSync(args.apk).isFile()) {
    fail(`找不到 APK 文件：${args.apk}`);
  }

  const buf = fs.readFileSync(args.apk);
  const { entries, cenOffset } = readZipEntries(buf);

  const manifestEntry = entries.get('AndroidManifest.xml');
  if (!manifestEntry) fail('APK 内没有 AndroidManifest.xml，不是可安装的 APK');

  const attrs = parseManifest(readZipFile(buf, manifestEntry));
  const versionName = String(attrs.versionName ?? '').trim();
  const versionCode = Number(attrs.versionCode);
  if (!versionName) fail('APK 的 AndroidManifest.xml 没有 versionName');
  if (!Number.isInteger(versionCode) || versionCode <= 0) {
    fail(`APK 的 versionCode 非法：${attrs.versionCode}`);
  }

  const sizeBytes = buf.length;
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const signerSha256 = readSignerSha256(buf, cenOffset);

  const displayName = path.basename(args.apk);
  const downloadName = args.downloadName || `xiaoan-v${versionName}.apk`;
  if (!/^[A-Za-z0-9._-]+\.apk$/.test(downloadName)) {
    fail(`downloadName 必须是纯 ASCII 的 *.apk：${downloadName}`);
  }

  const manifest = {
    appName: '小岸',
    version: versionName,
    versionCode,
    filename: displayName,
    downloadName,
    sizeBytes,
    sha256,
    signerSha256,
    generatedAt: new Date().toISOString(),
    generatedBy: 'scripts/make-release-manifest.mjs',
  };

  const outPath = args.out || path.join(path.dirname(args.apk), `${downloadName}.release-manifest.json`);
  fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  info(`✅ v${versionName} (versionCode ${versionCode})`);
  info(`   size      ${sizeBytes} bytes`);
  info(`   sha256    ${sha256}`);
  info(`   signer    ${signerSha256 || '(未找到 v2/v3 签名，可能是 debug 包)'}`);
  info(`   manifest  ${outPath}`);
  if (!signerSha256) {
    console.warn('[release-manifest] ⚠️ 该 APK 没有 APK Signing Block（v2/v3），signerSha256 为 null');
  }
}

try {
  main();
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
}
