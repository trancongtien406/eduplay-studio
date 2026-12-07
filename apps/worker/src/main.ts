import { parseAiItems } from '@eduplay/contracts';
import { type Prisma, createPrisma, saveSessionReport } from '@eduplay/db';
import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { generateQuestions } from './ai.js';
import { proposalsFromFile } from './extract.js';
import { loadSecrets } from './secrets.js';

async function main(): Promise<void> {
  await loadSecrets();
  const connection = new Redis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
    maxRetriesPerRequest: null,
  });
  const prisma = createPrisma();

  const reports = new Worker(
    'reports',
    async (job) => {
      if (job.name !== 'materialize') return;
      const sessionId = String(job.data.sessionId ?? '');
      if (!sessionId) return;
      await saveSessionReport(prisma, sessionId);
    },
    { connection },
  );

  const drafts = new Worker(
    'drafts',
    async (job) => {
      const draftId = String(job.data.draftId ?? '');
      if (!draftId) return;
      const draft = await prisma.draftBatch.findUnique({ where: { id: draftId } });
      if (!draft || draft.status === 'ACCEPTED' || draft.status === 'REVIEW') return;
      try {
        const proposals =
          job.name === 'generate'
            ? await generateDraft(draft.note)
            : await proposalsFromFile(Buffer.from(draft.fileBytes ?? []), draft.title);
        await prisma.draftBatch.update({
          where: { id: draftId },
          data: {
            status: 'REVIEW',
            proposals: proposals as unknown as Prisma.InputJsonValue,
            error: '',
          },
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Không xử lý được bản nháp';
        await prisma.draftBatch.update({
          where: { id: draftId },
          data: { status: 'FAILED', error: message },
        });
      }
    },
    { connection },
  );

  async function generateDraft(note: string) {
    const parsed = JSON.parse(note) as { topic?: string; count?: number };
    const topic = parsed.topic?.trim() || 'bài học';
    const count = Math.min(8, Math.max(1, Number(parsed.count ?? 4)));
    return parseAiItems(await generateQuestions(topic, count));
  }

  reports.on('failed', (job, error) => {
    console.error('report job failed', job?.id, error.message);
  });
  drafts.on('failed', (job, error) => {
    console.error('draft job failed', job?.id, error.message);
  });

  console.log('eduplay worker listening on reports and drafts');
}

void main();
