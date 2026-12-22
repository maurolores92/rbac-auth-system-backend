import { Body, Controller, Delete, Get, HttpCode, Post, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { IdParam } from '../../common/id-param'
import type { AuthUser } from '../auth/auth-user'
import { CurrentUser, Requires } from '../auth/auth.decorators'
import { CreateRoleDto, UpdateRoleDto } from './roles.dto'
import { RolesService } from './roles.service'

@ApiTags('Roles y permisos')
@ApiBearerAuth()
@Controller()
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  /** Catálogo de permisos, con los que la persona puede otorgar. */
  @Requires('view-roles')
  @Get('permissions')
  findPermissions(@CurrentUser() user: AuthUser) {
    return this.roles.findPermissions(user)
  }

  /** Roles globales y personalizados del equipo. */
  @Requires('view-roles', 'view-users')
  @Get('roles')
  findAll(@CurrentUser() user: AuthUser) {
    return this.roles.findAll(user)
  }

  @Requires('create-roles')
  @Post('roles')
  create(@Body() input: CreateRoleDto, @CurrentUser() user: AuthUser) {
    return this.roles.create(input, user)
  }

  @Requires('edit-roles')
  @Put('roles/:id')
  update(@IdParam() id: number, @Body() input: UpdateRoleDto, @CurrentUser() user: AuthUser) {
    return this.roles.update(id, input, user)
  }

  /** Falla si alguien todavía tiene el rol. */
  @Requires('delete-roles')
  @HttpCode(204)
  @Delete('roles/:id')
  remove(@IdParam() id: number, @CurrentUser() user: AuthUser) {
    return this.roles.remove(id, user)
  }
}
