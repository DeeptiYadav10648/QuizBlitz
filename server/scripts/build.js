import { spawnSync } from 'node:child_process';
import { cp, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const source = new URL('../src/', import.meta.url);
const output = new URL('../dist/', import.meta.url);
for (const file of await readdir(source, { recursive: true })) {
  if (!file.endsWith('.js')) continue;
  const check = spawnSync(process.execPath, ['--check', fileURLToPath(new URL(file, source))], { stdio: 'inherit' });
  if (check.error) throw check.error;
  if (check.status !== 0) process.exit(check.status ?? 1);
}
await cp(source, output, { recursive: true });
console.log('Backend built to server/dist');
