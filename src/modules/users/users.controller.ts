import { Body, Controller, Delete, Get, HttpCode, Post, Put, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { IdParam } from '../../common/id-param'
import type { AuthUser } from '../auth/auth-user'
import { CurrentUser, Requires } from '../auth/auth.decorators'
import { CreateUserDto, FindUsersDto, ResetPasswordDto, SetActiveDto, UpdateUserDto } from './users.dto'
import { UsersService } from './users.service'

@ApiTags('Usuarios')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /** Personas del equipo, incluida quien lo administra. */
  @Requires('view-users')
  @Get()
  find(@Query() query: FindUsersDto, @CurrentUser() user: AuthUser) {
    return this.users.find(query, user)
  }

  @Requires('create-users')
  @Post()
  create(@Body() input: CreateUserDto, @CurrentUser() user: AuthUser) {
    return this.users.create(input, user)
  }

  @Requires('edit-users')
  @Put(':id')
  update(@IdParam() id: number, @Body() input: UpdateUserDto, @CurrentUser() user: AuthUser) {
    return this.users.update(id, input, user)
  }

  @Requires('disable-users')
  @Put(':id/active')
  setActive(@IdParam() id: number, @Body() input: SetActiveDto, @CurrentUser() user: AuthUser) {
    return this.users.setActive(id, input, user)
  }

  /** Cambia la contraseña de otra persona y cierra sus sesiones. */
  @Requires('reset-passwords')
  @HttpCode(204)
  @Put(':id/password')
  resetPassword(@IdParam() id: number, @Body() input: ResetPasswordDto, @CurrentUser() user: AuthUser) {
    return this.users.resetPassword(id, input, user)
  }

  @Requires('delete-users')
  @HttpCode(204)
  @Delete(':id')
  remove(@IdParam() id: number, @CurrentUser() user: AuthUser) {
    return this.users.remove(id, user)
  }
}
