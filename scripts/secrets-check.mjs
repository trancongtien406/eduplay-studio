import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const mod = await import(pathToFileURL(path.resolve('apps/api/src/common/secrets.ts')).href);
const { loadSecrets } = mod;

const saved = {
  SECRETS_PROVIDER: process.env.SECRETS_PROVIDER,
  SECRETS_FILE: process.env.SECRETS_FILE,
  VAULT_ADDR: process.env.VAULT_ADDR,
  VAULT_TOKEN: process.env.VAULT_TOKEN,
  VAULT_KV_MOUNT: process.env.VAULT_KV_MOUNT,
  VAULT_SECRET_PATH: process.env.VAULT_SECRET_PATH,
  JWT_SECRET: process.env.JWT_SECRET,
  JOIN_CODE_SECRET: process.env.JOIN_CODE_SECRET,
};

try {
  const dir = mkdtempSync(path.join(tmpdir(), 'eduplay-secrets-'));
  const file = path.join(dir, 'secrets.json');
  writeFileSync(file, JSON.stringify({ JWT_SECRET: 'file-secret-value-32-characters!!' }));
  delete process.env.JWT_SECRET;
  process.env.SECRETS_PROVIDER = 'file';
  process.env.SECRETS_FILE = file;
  const fileResult = await loadSecrets();
  if (
    process.env.JWT_SECRET !== 'file-secret-value-32-characters!!' ||
    !fileResult.keys.includes('JWT_SECRET')
  ) {
    throw new Error(`file provider failed: ${process.env.JWT_SECRET}`);
  }
  const again = await loadSecrets();
  if (again.keys.includes('JWT_SECRET'))
    throw new Error('file provider overwrote an existing secret');

  delete process.env.JOIN_CODE_SECRET;
  const server = createServer((req, res) => {
    if (req.headers['x-vault-token'] !== 'test-token' || req.url !== '/v1/secret/data/eduplay') {
      res.writeHead(403);
      res.end('no');
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(
      JSON.stringify({ data: { data: { JOIN_CODE_SECRET: 'vault-join-secret-value-32chars' } } }),
    );
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  process.env.SECRETS_PROVIDER = 'vault';
  process.env.VAULT_ADDR = `http://127.0.0.1:${address.port}`;
  process.env.VAULT_TOKEN = 'test-token';
  process.env.VAULT_KV_MOUNT = 'secret';
  process.env.VAULT_SECRET_PATH = 'eduplay';
  const vaultResult = await loadSecrets();
  server.close();
  if (
    process.env.JOIN_CODE_SECRET !== 'vault-join-secret-value-32chars' ||
    !vaultResult.keys.includes('JOIN_CODE_SECRET')
  ) {
    throw new Error('vault provider failed');
  }
  console.log('secrets check ok: file and vault KV v2');
} finally {
  for (const [key, value] of Object.entries(saved)) {
    if (value == null) delete process.env[key];
    else process.env[key] = value;
  }
}
