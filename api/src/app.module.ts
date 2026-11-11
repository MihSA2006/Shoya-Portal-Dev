import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.service';
import { AuthGuard } from './common/auth';
import { PermissionGuard } from './permissions/permission.guard';
import { PermissionsModule } from './permissions/permissions.module';
import { ActionsModule } from './actions/actions.module';
import { RolesModule } from './roles/roles.module';
import { ActivityModule } from './activity/activity';
import { SettingsModule } from './settings/settings';
import { AuthModule } from './auth/auth';
import { UsersModule } from './users/users';
import { ProjectsModule } from './projects/projects';
import { EndpointsModule } from './endpoints/endpoints';
import { DocsModule } from './docs/docs';
import { TasksModule } from './tasks/tasks';
import { IntegrationsModule } from './integrations/integrations';
import { AbsencesModule } from './absences/absences';
import { DashboardModule } from './dashboard/dashboard';
import { MailModule } from './mail/mail';
import { HealthController } from './health';

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw new Error('JWT_SECRET doit faire au moins 32 caractères (voir .env.example)');

@Module({
  imports: [
    JwtModule.register({ global: true, secret, signOptions: { expiresIn: (process.env.JWT_EXPIRES_IN ?? '12h') as any } }),
    ScheduleModule.forRoot(),
    PrismaModule,
    PermissionsModule,
    ActionsModule,
    RolesModule,
    ActivityModule,
    SettingsModule,
    AuthModule,
    UsersModule,
    ProjectsModule,
    EndpointsModule,
    DocsModule,
    TasksModule,
    IntegrationsModule,
    AbsencesModule,
    DashboardModule,
    MailModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
  ],
})
export class AppModule {}
