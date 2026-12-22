import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator'
import { Email, NewPassword, Text } from '../../common/validation'

const CurrentPassword = () => (target: object, key: string) => {
  IsString({ message: 'La contraseña no es válida' })(target, key)
  MaxLength(72, { message: 'La contraseña no es válida' })(target, key)
}

export class LoginDto {
  @Email()
  email: string

  @CurrentPassword()
  password: string

  /** Mantiene la sesión 30 días en lugar de 12 horas. */
  @IsOptional()
  @IsBoolean()
  remember: boolean = false
}

export class RegisterDto {
  @Text('Nombre', 100)
  name: string

  @Text('Apellido', 100)
  lastName: string

  @Email()
  email: string

  @IsOptional()
  @Text('Teléfono', 40)
  phone?: string

  @NewPassword()
  password: string
}

export class ChangePasswordDto {
  @CurrentPassword()
  currentPassword: string

  @NewPassword()
  newPassword: string
}
