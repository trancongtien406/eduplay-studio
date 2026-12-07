import { Module } from '@nestjs/common';
import { PrismaService } from './common/prisma.service';
import { RedisService } from './common/redis.service';
import { AssessmentController, HealthController } from './modules/assessment/assessment.controller';
import { AuditService } from './modules/audit/audit.service';
import { AuthController } from './modules/auth/auth.controller';
import { ClassroomController } from './modules/classroom/classroom.controller';
import { ContentController } from './modules/content/content.controller';
import { AiController, DraftsController } from './modules/content/drafts.controller';
import { AiModule, AssetsModule, ClassesModule, SharingModule } from './modules/deferred.module';
import { DocsController } from './modules/docs/docs.controller';
import { CatalogController, GamesController } from './modules/games/games.controller';
import { PlatformController } from './modules/platform/platform.controller';
import { SchoolController } from './modules/school/school.controller';
import { SessionGateway } from './modules/sessions/session.gateway';
import { ReportsController, SessionsController } from './modules/sessions/sessions.controller';
import { SessionsService } from './modules/sessions/sessions.service';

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
