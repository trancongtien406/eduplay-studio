import { describe, expect, it } from 'vitest';
import { contentRights, rotateRefresh, sniffOfficeUpload } from '../src/access.js';

describe('school access', () => {
  it('lets an owner publish and keeps a co-author on edit-only until granted', () => {
    expect(contentRights({ staffRole: 'TEACHER', isOwner: true, grant: null }).publish).toBe(true);
    const coauthor = contentRights({
      staffRole: 'COAUTHOR',
      isOwner: false,
      grant: { canEdit: true, canPublish: false, canHost: false },
    });
    expect(coauthor).toEqual({ read: true, edit: true, publish: false, host: false });
    expect(contentRights({ staffRole: 'COAUTHOR', isOwner: false, grant: null }).read).toBe(false);
    expect(contentRights({ staffRole: 'ADMIN', isOwner: false, grant: null }).host).toBe(true);
  });
});

describe('refresh rotation', () => {
  it('replaces the presented token and revokes the family if that token is used again', () => {
    const first = rotateRefresh([{ hash: 'a', familyId: 'fam', expiresAt: 100, revoked: false }], 'a', 10, 'b');
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const reuse = rotateRefresh(first.rows, 'a', 20, 'c');
    expect(reuse.ok).toBe(false);
    if (reuse.ok) return;
    expect(reuse.reason).toBe('reused');
    expect(reuse.rows.every((row) => row.revoked)).toBe(true);
  });
});

describe('upload sniff', () => {
  it('accepts a pdf header and rejects a macro package', () => {
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
    expect(sniffOfficeUpload(pdf, 'bai.pdf').ok).toBe(true);
    const macro = new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode('word/vbaProject.bin')]);
    expect(sniffOfficeUpload(macro, 'bai.docx').ok).toBe(false);
    expect(sniffOfficeUpload(pdf, 'bai.docx').ok).toBe(false);
  });
});
