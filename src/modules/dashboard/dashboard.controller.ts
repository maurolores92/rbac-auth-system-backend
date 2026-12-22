import { Controller, Get } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '../auth/auth-user'
import { CurrentUser, Requires } from '../auth/auth.decorators'
import { DashboardService } from './dashboard.service'

@ApiTags('Panel')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  /** Resumen de accesos del equipo. */
  @Requires('view-dashboard')
  @Get()
  getSummary(@CurrentUser() user: AuthUser) {
    return this.dashboard.getSummary(user)
  }
}
