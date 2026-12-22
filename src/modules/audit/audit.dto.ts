import { IsIn, IsOptional } from 'class-validator'
import { Text } from '../../common/validation'
import { PageDto } from '../../common/pagination'
import { AUDIT_ACTIONS, type AuditAction } from './audit.actions'

export class FindAuditDto extends PageDto {
  /** Busca en la persona que hizo la acción y en lo afectado. */
  @IsOptional()
  @Text('Búsqueda', 100)
  search?: string

  @IsOptional()
  @IsIn(AUDIT_ACTIONS)
  action?: AuditAction
}
