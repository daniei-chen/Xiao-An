#!/usr/bin/env node
/**
 * 统一发版检查与自动化助手
 * 用法：
 *   node scripts/release-xiaoan.mjs --check-only
 *   node scripts/release-xiaoan.mjs --verify-apk <path/to/app.apk> [--expected-signer <sha256>]
 *   node scripts/release-xiaoan.mjs --print-deploy
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function fail(msg) {
  console.error(`[release-xiaoan] ❌ ${msg}`);
  process.exit(1);
}

function info(msg) {
  console.log(`[release-xiaoan] ${msg}`);
}

function readAuthority() {
  const versionPath = path.join(rootDir, 'version.json');
  if (!fs.existsSync(versionPath)) fail('找不到根目录 version.json');
  const data = JSON.parse(fs.readFileSync(versionPath, 'utf8'));
  const version = String(data.version || '').trim();
  const versionCode = Number(data.versionCode);
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/.test(version) || !Number.isInteger(versionCode) || versionCode <= 0) {
    fail(`version.json 非法：${JSON.stringify(data)}`);
  }
  return { version, versionCode };
}

function runCmd(label, cmd, args) {
  info(`运行：${label} (${cmd} ${args.join(' ')})`);
  const res = spawnSync(cmd, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: process.platform === 'win32' && cmd.endsWith('.cmd'),
  });
  if (res.status !== 0) {
    fail(`${label} 失败（退出码 ${res.status ?? 'null'}）`);
  }
}

function verifyManifestConsistency(auth) {
  const relPath = path.join(rootDir, 'server', 'releases.json');
  if (!fs.existsSync(relPath)) fail('找不到 server/releases.json');
  const rel = JSON.parse(fs.readFileSync(relPath, 'utf8'));
  const latestVer = String(rel?.latest?.version || '').replace(/^v/i, '');
  const latestCode = Number(rel?.latest?.versionCode);
  if (latestVer !== auth.version || latestCode !== auth.versionCode) {
    fail(
      `server/releases.json (${latestVer} / ${latestCode}) 与 version.json (${auth.version} / ${auth.versionCode}) 不一致`
    );
  }
  info(`✅ version.json 与 server/releases.json 版本一致：v${auth.version} (code ${auth.versionCode})`);
}

function verifyApk(apkPath, expectedSigner, auth) {
  const absApk = path.resolve(rootDir, apkPath);
  if (!fs.existsSync(absApk)) fail(`找不到 APK：${absApk}`);
  const manifestOut = path.join(path.dirname(absApk), `xiaoan-v${auth.version}.apk.release-manifest.json`);
  runCmd('生成并解析 APK release-manifest', process.execPath, [
    'scripts/make-release-manifest.mjs',
    absApk,
    '--out',
    manifestOut,
    '--download-name',
    `xiaoan-v${auth.version}.apk`,
  ]);
  const sidecar = JSON.parse(fs.readFileSync(manifestOut, 'utf8'));
  if (String(sidecar.version) !== auth.version || Number(sidecar.versionCode) !== auth.versionCode) {
    fail(
      `APK 内真实版本 (${sidecar.version} / ${sidecar.versionCode}) 与 version.json (${auth.version} / ${auth.versionCode}) 不符`
    );
  }
  if (expectedSigner && sidecar.signerSha256 && sidecar.signerSha256.toLowerCase() !== expectedSigner.toLowerCase()) {
    fail(`APK 签名指纹校验失败：实际 ${sidecar.signerSha256} !== 期望 ${expectedSigner}`);
  }
  info(`✅ APK 验证通过：v${sidecar.version} (code ${sidecar.versionCode}), sha256=${sidecar.sha256}`);
}

function printDeployGuide(auth) {
  const v = auth.version;
  console.log('\n=== 小岸一键发布参考清单（v' + v + ' / versionCode ' + auth.versionCode + '） ===');
  console.log(`1. 构建前端与 APK: npm run build:web && cd apps/web/android && .\\gradlew.bat assembleDebug`);
  console.log(`2. 校验 APK 签名与生成 sidecar: node scripts/release-xiaoan.mjs --verify-apk releases/小岸-v${v}.apk`);
  console.log(`3. GitHub Release: gh release create v${v} releases/小岸-v${v}.apk --title "小岸 v${v}" --notes-file ...`);
  console.log(`4. 原子推包至 xiaochen: 先上传 .tmp 再 mv 替换 server/releases/xiaoan-v${v}.apk 与 sidecar，上传 dist/web-staging 并重命名 dist 后重启 xiaoan-sync`);
}

function main() {
  const argv = process.argv.slice(2);
  const checkOnly = argv.includes('--check-only') || argv.length === 0;
  const printDeploy = argv.includes('--print-deploy');
  const verifyIdx = argv.indexOf('--verify-apk');
  const apkArg = verifyIdx >= 0 ? argv[verifyIdx + 1] : '';
  const signerIdx = argv.indexOf('--expected-signer');
  const expectedSigner = signerIdx >= 0 ? argv[signerIdx + 1] : '';

  const auth = readAuthority();
  info(`当前权威版本：v${auth.version} (versionCode ${auth.versionCode})`);

  if (checkOnly) {
    const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    runCmd('校验 version.generated.ts', process.execPath, ['scripts/gen-version.mjs', '--check']);
    verifyManifestConsistency(auth);
    runCmd('全量单元测试', npmBin, ['test']);
    runCmd('Web 构建与包体积守卫', npmBin, ['run', 'build:web']);
    info('✅ --check-only 全流程通过');
  }

  if (apkArg) {
    verifyApk(apkArg, expectedSigner, auth);
  }

  if (printDeploy) {
    printDeployGuide(auth);
  }
}

main();
