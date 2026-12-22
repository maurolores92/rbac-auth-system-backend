import { Body, Controller, Get, HttpCode, Put, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { IdParam } from '../../common/id-param'
import type { AuthUser } from '../auth/auth-user'
import { CurrentUser, Requires } from '../auth/auth.decorators'
import { SetActiveDto } from '../users/users.dto'
import { FindTeamsDto } from './teams.dto'
import { TeamsService } from './teams.service'

@ApiTags('Equipos (superadmin)')
@ApiBearerAuth()
@Controller('teams')
export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  @Requires('view-teams')
  @Get()
  find(@Query() query: FindTeamsDto) {
    return this.teams.find(query)
  }

  /** Suspende o reactiva a un equipo completo. */
  @Requires('manage-teams')
  @HttpCode(204)
  @Put(':id/active')
  setActive(@IdParam() id: number, @Body() { isActive }: SetActiveDto, @CurrentUser() user: AuthUser) {
    return this.teams.setActive(id, isActive, user)
  }
}
