import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  readonly client = new Redis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
    maxRetriesPerRequest: null,
  });
  readonly reports = new Queue('reports', { connection: this.client });
  readonly drafts = new Queue('drafts', { connection: this.client });

  async onModuleDestroy(): Promise<void> {
    await this.drafts.close();
    await this.reports.close();
    await this.client.quit();
  }

  duplicate(): Redis {
    return this.client.duplicate();
  }
}
