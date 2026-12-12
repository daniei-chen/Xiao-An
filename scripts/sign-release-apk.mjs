#!/usr/bin/env node
/**
 * 对 Capacitor Android `assembleRelease` 产出的未签名 APK 进行 zipalign 与同证书 v1+v2+v3 外部签名：
 * - 不修改 app/build.gradle（严守 hard-constraints.test.mjs 不得出现 signingConfig 的硬约束）
 * - 强制使用与历代版本完全一致的签名证书（SHA-256: 029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b）
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const EXPECTED_SIGNER_SHA256 = '029ce0db5bff74afea2efcc10dff0f1b80a55d874dcf63b6dfde0ceba18d1c0b';

function fail(msg) {
  console.error(`[sign-release-apk] ❌ ${msg}`);
  process.exit(1);
}

function findBuildTools() {
  const sdkCandidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk') : '',
    'D:\\phone\\Android\\android-sdk',
  ].filter(Boolean);

  const isWin = process.platform === 'win32';
  const zipalignName = isWin ? 'zipalign.exe' : 'zipalign';
  const apksignerName = isWin ? 'apksigner.bat' : 'apksigner';

  for (const sdk of sdkCandidates) {
    const btDir = path.join(sdk, 'build-tools');
    if (!fs.existsSync(btDir)) continue;
    const versions = fs
      .readdirSync(btDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort()
      .reverse();
    for (const ver of versions) {
      const zipalign = path.join(btDir, ver, zipalignName);
      const apksigner = path.join(btDir, ver, apksignerName);
      if (fs.existsSync(zipalign) && fs.existsSync(apksigner)) {
        return { zipalign, apksigner, version: ver };
      }
    }
  }
  fail('未找到 Android SDK build-tools（需要 zipalign 与 apksigner）');
}

function resolveKeystore() {
  const candidates = [
    process.env.XIAOAN_KEYSTORE_PATH,
    process.env.ANDROID_USER_HOME ? path.join(process.env.ANDROID_USER_HOME, 'debug.keystore') : '',
    path.join(os.homedir(), '.android', 'debug.keystore'),
  ].filter(Boolean);

  for (const ks of candidates) {
    if (fs.existsSync(ks)) return ks;
  }
  fail(`未找到签名密钥库 debug.keystore，已检查: ${candidates.join(', ')}`);
}

function runTool(cmd, args, label) {
  const res = spawnSync(cmd, args, {
    cwd: rootDir,
    encoding: 'utf8',
    shell: process.platform === 'win32' && cmd.endsWith('.bat'),
  });
  if (res.status !== 0) {
    if (res.stdout) process.stdout.write(res.stdout);
    if (res.stderr) process.stderr.write(res.stderr);
    fail(`${label} 失败（退出码 ${res.status ?? 'null'}）`);
  }
  return res.stdout || '';
}

function main() {
  const versionJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'version.json'), 'utf8'));
  const version = String(versionJson.version || '').trim();
  if (!version) fail('version.json 缺少 version');

  const unsignedApk = path.join(
    rootDir,
    'apps',
    'web',
    'android',
    'app',
    'build',
    'outputs',
    'apk',
    'release',
    'app-release-unsigned.apk'
  );
  if (!fs.existsSync(unsignedApk)) {
    fail(`找不到未签名 release APK：${unsignedApk}（请先运行 assembleRelease）`);
  }

  const tools = findBuildTools();
  const keystore = resolveKeystore();
  const releasesDir = path.join(rootDir, 'releases');
  fs.mkdirSync(releasesDir, { recursive: true });

  const alignedTmp = path.join(releasesDir, `.aligned-v${version}.tmp.apk`);
  const outApk = path.join(releasesDir, `小岸-v${version}.apk`);

  try {
    runTool(tools.zipalign, ['-f', '-p', '4', unsignedApk, alignedTmp], 'zipalign');
    runTool(
      tools.apksigner,
      [
        'sign',
        '--ks',
        keystore,
        '--ks-pass',
        process.env.XIAOAN_KEYSTORE_PASS || 'pass:android',
        '--ks-key-alias',
        process.env.XIAOAN_KEY_ALIAS || 'androiddebugkey',
        '--key-pass',
        process.env.XIAOAN_KEY_PASS || 'pass:android',
        '--v1-signing-enabled',
        'true',
        '--v2-signing-enabled',
        'true',
        '--v3-signing-enabled',
        'true',
        '--out',
        outApk,
        alignedTmp,
      ],
      'apksigner sign'
    );

    const verifyOut = runTool(tools.apksigner, ['verify', '--verbose', '--print-certs', outApk], 'apksigner verify');
    if (!verifyOut.toLowerCase().includes(EXPECTED_SIGNER_SHA256)) {
      fs.rmSync(outApk, { force: true });
      fail(`签名指纹不一致，期望包含 ${EXPECTED_SIGNER_SHA256}\n${verifyOut}`);
    }

    console.log(`[sign-release-apk] ✅ build-tools=${tools.version}`);
    console.log(`[sign-release-apk] ✅ keystore=${keystore}`);
    console.log(`[sign-release-apk] ✅ 已签名并验签通过：${path.relative(rootDir, outApk)}`);
    console.log(`[sign-release-apk] ✅ signer sha256=${EXPECTED_SIGNER_SHA256}`);
  } finally {
    fs.rmSync(alignedTmp, { force: true });
  }
}

main();
