import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const binDir = join(root, 'node_modules', '.bin');
const candidates = process.platform === 'win32' ? ['tsc.cmd', 'tsc'] : ['tsc'];

if (candidates.some((name) => existsSync(join(binDir, name)))) {
  process.exit(0);
}

console.log(
  '[ensure-tsc] 检测到 node_modules/.bin/tsc 缺失（常见于 NAS 同步丢文件），正在执行 npm rebuild typescript…',
);
execSync(process.platform === 'win32' ? 'npm.cmd rebuild typescript' : 'npm rebuild typescript', {
  cwd: root,
  stdio: 'inherit',
});
