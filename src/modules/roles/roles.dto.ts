import { PartialType } from '@nestjs/swagger'
import { ArrayUnique, IsArray, IsHexColor, IsIn } from 'class-validator'
import { Text } from '../../common/validation'
import { PERMISSION_SLUGS, type PermissionSlug } from '../access/access.catalog'

export class CreateRoleDto {
  @Text('Nombre', 60)
  name: string

  @IsHexColor({ message: 'El color no es válido' })
  color: string

  /** Lista completa: al editar, reemplaza a la anterior. */
  @IsArray()
  @ArrayUnique()
  @IsIn(PERMISSION_SLUGS, { each: true, message: 'La lista incluye permisos que no existen' })
  permissions: PermissionSlug[]
}

export class UpdateRoleDto extends PartialType(CreateRoleDto, { skipNullProperties: false }) {}
