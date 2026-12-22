import { OmitType, PartialType } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { IsBoolean, IsOptional } from 'class-validator'
import { PageDto } from '../../common/pagination'
import { Email, Id, NewPassword, Text } from '../../common/validation'

export class CreateUserDto {
  @Text('Nombre', 100)
  name: string

  @Text('Apellido', 100)
  lastName: string

  @Email()
  email: string

  @IsOptional()
  @Text('Teléfono', 40)
  phone?: string | null

  @NewPassword()
  password: string

  /** Sin rol, la persona puede entrar pero no tiene ningún permiso. */
  @IsOptional()
  @Id()
  roleId?: number | null
}

export class UpdateUserDto extends PartialType(OmitType(CreateUserDto, ['password']), { skipNullProperties: false }) {}

export class SetActiveDto {
  @IsBoolean()
  isActive: boolean
}

export class ResetPasswordDto {
  @NewPassword()
  password: string
}

export class FindUsersDto extends PageDto {
  /** Busca en el nombre, el apellido y el email. */
  @IsOptional()
  @Text('Búsqueda', 100)
  search?: string

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => Number(value))
  @Id()
  roleId?: number

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  isActive?: boolean
}
