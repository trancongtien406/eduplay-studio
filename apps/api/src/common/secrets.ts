import { readFileSync } from 'node:fs';

export type SecretsProviderName = 'env' | 'file' | 'vault';

/**
 * Fill empty process.env keys from the configured provider.
 * `env` (default) leaves the process environment as it is.
 * `file` reads a JSON object at SECRETS_FILE.
 * `vault` reads a Vault KV v2 secret: GET $VAULT_ADDR/v1/$VAULT_KV_MOUNT/data/$VAULT_SECRET_PATH
 * with header X-Vault-Token: $VAULT_TOKEN. This is the HTTP API, not a bundled Vault server.
 */
export async function loadSecrets(): Promise<{ provider: SecretsProviderName; keys: string[] }> {
  const provider = (process.env.SECRETS_PROVIDER || 'env') as SecretsProviderName;
  if (provider === 'env') return { provider, keys: [] };
  const values =
    provider === 'file'
      ? readFileProvider()
      : provider === 'vault'
        ? await readVaultProvider()
        : null;
  if (!values) throw new Error(`SECRETS_PROVIDER không hỗ trợ: ${provider}`);
  const keys: string[] = [];
  for (const [key, value] of Object.entries(values)) {
    if (typeof value !== 'string' || !value) continue;
    if (!process.env[key]) {
      process.env[key] = value;
      keys.push(key);
    }
  }
  return { provider, keys };
}

function readFileProvider(): Record<string, string> {
  const path = process.env.SECRETS_FILE;
  if (!path) throw new Error('SECRETS_FILE chưa được đặt');
  const parsed = JSON.parse(readFileSync(path, 'utf8')) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    throw new Error('Tệp bí mật phải là một object JSON');
  return parsed as Record<string, string>;
}

async function readVaultProvider(): Promise<Record<string, string>> {
  const addr = (process.env.VAULT_ADDR || '').replace(/\/$/, '');
  const token = process.env.VAULT_TOKEN || '';
  const mount = process.env.VAULT_KV_MOUNT || 'secret';
  const secretPath = process.env.VAULT_SECRET_PATH || 'eduplay';
  if (!addr || !token)
    throw new Error('VAULT_ADDR và VAULT_TOKEN là bắt buộc khi SECRETS_PROVIDER=vault');
  const response = await fetch(`${addr}/v1/${mount}/data/${secretPath}`, {
    headers: { 'X-Vault-Token': token },
  });
  if (!response.ok) throw new Error(`Vault trả ${response.status}`);
  const body = (await response.json()) as { data?: { data?: Record<string, string> } };
  const data = body.data?.data;
  if (!data || typeof data !== 'object') throw new Error('Vault KV v2 không có data.data');
  return data;
}
