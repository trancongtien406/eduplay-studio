import { Module } from '@nestjs/common';
import { PrismaService } from './common/prisma.service.js';
import { RedisService } from './common/redis.service.js';
import { AssessmentController, HealthController } from './modules/assessment/assessment.controller.js';
import { AuditService } from './modules/audit/audit.service.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { ClassroomController } from './modules/classroom/classroom.controller.js';
import { ContentController } from './modules/content/content.controller.js';
import { AiController, DraftsController } from './modules/content/drafts.controller.js';
import { AiModule, AssetsModule, ClassesModule, SharingModule } from './modules/deferred.module.js';
import { DocsController } from './modules/docs/docs.controller.js';
import { CatalogController, GamesController } from './modules/games/games.controller.js';
import { PlatformController } from './modules/platform/platform.controller.js';
import { SchoolController } from './modules/school/school.controller.js';
import { SessionGateway } from './modules/sessions/session.gateway.js';
import { ReportsController, SessionsController } from './modules/sessions/sessions.controller.js';
import { SessionsService } from './modules/sessions/sessions.service.js';

@Module({
  imports: [AiModule, ClassesModule, AssetsModule, SharingModule],
  controllers: [
    HealthController,
    DocsController,
    AuthController,
    ContentController,
    DraftsController,
    AiController,
    CatalogController,
    GamesController,
    SessionsController,
    ReportsController,
    SchoolController,
    ClassroomController,
    PlatformController,
    AssessmentController,
  ],
  providers: [PrismaService, RedisService, AuditService, SessionsService, SessionGateway],
})
export class AppModule {}
