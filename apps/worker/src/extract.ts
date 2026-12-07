import { type DraftItem, textFromOfficeXml, textToDrafts } from '@eduplay/contracts';
import JSZip from 'jszip';
import mammoth from 'mammoth';

export async function proposalsFromFile(bytes: Buffer, filename: string): Promise<DraftItem[]> {
  const text = await extractDocument(bytes, filename);
  const drafts = textToDrafts(text);
  if (drafts.length === 0)
    throw new Error('Không rút được đoạn nào đủ dài. Hãy thử tài liệu có đoạn văn, hoặc nhập CSV.');
  return drafts;
}

async function extractDocument(bytes: Buffer, filename: string): Promise<string> {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.docx')) {
    const result = await mammoth.extractRawText({ buffer: bytes });
    return result.value;
  }
  if (lower.endsWith('.pptx')) return extractPptx(bytes);
  if (lower.endsWith('.pdf')) return extractPdf(bytes);
  throw new Error('Chỉ nhận PDF, DOCX hoặc PPTX');
}

async function extractPptx(bytes: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(bytes);
  const names = Object.keys(zip.files)
    .filter((name) => /ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const slides: string[] = [];
  for (const name of names) {
    const file = zip.file(name);
    if (!file) continue;
    slides.push(textFromOfficeXml(await file.async('string')));
  }
  return slides.filter(Boolean).join('\n\n');
}

async function extractPdf(bytes: Buffer): Promise<string> {
  const { extractText, getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const extracted = await extractText(pdf, { mergePages: true });
  const text = extracted.text;
  return Array.isArray(text) ? text.join('\n\n') : String(text ?? '');
}
