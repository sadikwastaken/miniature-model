import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'dist', 'index.html');
const dest = path.join(root, 'Bangladeshi-Village-Models-3D.html');

if (!fs.existsSync(src)) {
  console.error(`[sync-client-html] Missing build output: ${src}`);
  process.exit(1);
}

fs.copyFileSync(src, dest);
const kb = (fs.statSync(dest).size / 1024).toFixed(1);
console.log(`[sync-client-html] Synced Bangladeshi-Village-Models-3D.html (${kb} KB single-file bundle)`);
