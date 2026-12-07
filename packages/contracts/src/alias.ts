const BANNED = ['fuck', 'shit', 'bitch', 'địt', 'đụ', 'lồn', 'cặc', 'buồi', 'đcm'];

/** Room nickname: short, no account data, classroom-safe. */
export function cleanAlias(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const alias = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (alias.length < 2 || alias.length > 20) return null;
  if (!/^[\p{L}\p{N} ._-]+$/u.test(alias)) return null;
  const folded = alias.toLowerCase();
  if (BANNED.some((word) => folded.includes(word))) return null;
  return alias;
}
