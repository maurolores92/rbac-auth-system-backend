import { IsOptional } from 'class-validator'
import { PageDto } from '../../common/pagination'
import { Text } from '../../common/validation'

export class FindTeamsDto extends PageDto {
  /** Busca en el nombre y el email de quien administra. */
  @IsOptional()
  @Text('Búsqueda', 100)
  search?: string
}
