import { Controller, Get, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '../auth/auth-user'
import { CurrentUser, Requires } from '../auth/auth.decorators'
import { FindAuditDto } from './audit.dto'
import { AuditService } from './audit.service'

@ApiTags('Auditoría')
@ApiBearerAuth()
@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  /** Qué hizo cada persona del equipo, de lo más nuevo a lo más viejo. */
  @Requires('view-audit')
  @Get()
  find(@Query() query: FindAuditDto, @CurrentUser() user: AuthUser) {
    return this.audit.find(query, user)
  }
}
