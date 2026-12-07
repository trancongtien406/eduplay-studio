import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../apps/web/public/assets',
);
await mkdir(root, { recursive: true });
const index = {};

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (entry.name !== 'index.json') {
      const rel = path.relative(root, full).split(path.sep).join('/');
      const templateId = rel.split('/')[0];
      const file = rel.slice(templateId.length + 1).replace(/\.[a-z0-9]+$/i, '');
      index[`${templateId}/${file}`] = `/assets/${rel}`;
    }
  }
}

await walk(root);
await writeFile(path.join(root, 'index.json'), JSON.stringify(index, null, 2));
console.log(`asset index: ${Object.keys(index).length} file(s)`);
