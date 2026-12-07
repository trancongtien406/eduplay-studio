import { learningItemSchema } from '@eduplay/contracts';
import { gradeItem } from '@eduplay/game-core';
import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { teacherFromRequest } from '../../common/http.js';
import { PrismaService } from '../../common/prisma.service.js';
import { RedisService } from '../../common/redis.service.js';

@Controller()
export class AssessmentController {
  @Post('assessment/preview')
  preview(@Req() req: Request, @Body() body: { item?: unknown; answer?: unknown }) {
    teacherFromRequest(req);
    const item = learningItemSchema.parse(body.item);
    return gradeItem(item, body.answer);
  }
}

@Controller()
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get('health')
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    const pong = await this.redis.client.ping();
    return { ok: pong === 'PONG', service: 'eduplay-api' };
  }
}
