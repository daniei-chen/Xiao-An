import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcCjs = path.join(rootDir, 'packages', 'core', 'dist', 'cjs');
const destMp = path.join(rootDir, 'apps', 'mp-weixin', 'core');

if (!fs.existsSync(srcCjs)) {
  console.error('CJS build output not found at:', srcCjs);
  process.exit(1);
}

fs.mkdirSync(destMp, { recursive: true });
for (const entry of fs.readdirSync(srcCjs)) {
  if (entry.endsWith('.js')) {
    fs.copyFileSync(path.join(srcCjs, entry), path.join(destMp, entry));
  }
}
console.log('Synced core CJS bundle to apps/mp-weixin/core/');
