export type StaffRole = 'TEACHER' | 'COAUTHOR' | 'ADMIN' | 'PLATFORM';

export interface ContentGrantFlags {
  canEdit: boolean;
  canPublish: boolean;
  canHost: boolean;
}

export interface ContentRights {
  read: boolean;
  edit: boolean;
  publish: boolean;
  host: boolean;
}

export function contentRights(input: {
  staffRole: StaffRole;
  isOwner: boolean;
  grant: ContentGrantFlags | null;
}): ContentRights {
  if (input.staffRole === 'ADMIN' || input.isOwner) {
    return { read: true, edit: true, publish: true, host: true };
  }
  const grant = input.grant;
  if (!grant) return { read: false, edit: false, publish: false, host: false };
  const edit = grant.canEdit;
  const publish = grant.canPublish;
  const host = grant.canHost;
  return { read: edit || publish || host, edit, publish, host };
}

export function canManageSchool(staffRole: StaffRole): boolean {
  return staffRole === 'ADMIN';
}

export function canManagePlatform(staffRole: StaffRole): boolean {
  return staffRole === 'PLATFORM';
}

export interface RefreshRow {
  hash: string;
  familyId: string;
  expiresAt: number;
  revoked: boolean;
}

export function rotateRefresh(
  rows: RefreshRow[],
  presentedHash: string,
  now: number,
  nextHash: string,
): { ok: true; rows: RefreshRow[] } | { ok: false; reason: 'missing' | 'expired' | 'reused'; rows: RefreshRow[] } {
  const current = rows.find((row) => row.hash === presentedHash);
  if (!current) return { ok: false, reason: 'missing', rows };
  if (current.revoked) {
    return {
      ok: false,
      reason: 'reused',
      rows: rows.map((row) => (row.familyId === current.familyId ? { ...row, revoked: true } : row)),
    };
  }
  if (current.expiresAt <= now) return { ok: false, reason: 'expired', rows };
  return {
    ok: true,
    rows: [
      ...rows.map((row) => (row.hash === presentedHash ? { ...row, revoked: true } : row)),
      { hash: nextHash, familyId: current.familyId, expiresAt: current.expiresAt, revoked: false },
    ],
  };
}

export function sniffOfficeUpload(bytes: Uint8Array, filename: string): { ok: true } | { ok: false; reason: string } {
  const ext = filename.toLowerCase().split('.').pop() ?? '';
  if (ext === 'pdf') {
    const head = ascii(bytes.subarray(0, 5));
    if (head !== '%PDF-') return { ok: false, reason: 'Tệp không phải PDF' };
    return { ok: true };
  }
  if (ext === 'docx' || ext === 'pptx') {
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) return { ok: false, reason: 'Tệp văn phòng không đúng định dạng nén' };
    const text = ascii(bytes);
    if (text.includes('vbaProject.bin')) return { ok: false, reason: 'Tệp chứa macro, không được nhận' };
    return { ok: true };
  }
  return { ok: false, reason: 'Chỉ nhận PDF, DOCX hoặc PPTX' };
}

function ascii(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) out += String.fromCharCode(byte);
  return out;
}
