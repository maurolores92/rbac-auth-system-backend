import { Module } from '@nestjs/common'
import { APP_FILTER, APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { DatabaseExceptionFilter } from './common/database-exception.filter'
import { ConfigModule } from './config/config.module'
import { ENV, type Env } from './config/env'
import { DatabaseModule } from './database/database.module'
import { AuditModule } from './modules/audit/audit.module'
import { AccessGuard } from './modules/auth/access.guard'
import { AuthModule } from './modules/auth/auth.module'
import { DashboardController } from './modules/dashboard/dashboard.controller'
import { DashboardService } from './modules/dashboard/dashboard.service'
import { HealthController } from './modules/health/health.controller'
import { RolesModule } from './modules/roles/roles.module'
import { TeamsModule } from './modules/teams/teams.module'
import { UsersModule } from './modules/users/users.module'

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        throttlers: [{ limit: 300, ttl: 60_000 }],
        errorMessage: 'Demasiados pedidos seguidos. Esperá un minuto y probá de nuevo.',
        skipIf: () => env.NODE_ENV === 'test'
      })
    }),
    AuditModule,
    AuthModule,
    UsersModule,
    RolesModule,
    TeamsModule
  ],
  controllers: [HealthController, DashboardController],
  providers: [
    DashboardService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
    { provide: APP_FILTER, useClass: DatabaseExceptionFilter }
  ]
})
export class AppModule {}
