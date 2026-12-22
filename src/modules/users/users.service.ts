import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Op, type WhereOptions } from 'sequelize'
import { toPageOptions, type Page } from '../../common/pagination'
import { matchesText } from '../../common/search'
import { assertCovers } from '../access/privileges'
import { AuditService } from '../audit/audit.service'
import type { AuthUser } from '../auth/auth-user'
import { hashPassword } from '../auth/password'
import { SessionsService } from '../auth/sessions.service'
import { Role } from '../roles/role.model'
import { RolesService } from '../roles/roles.service'
import { inTeam } from './team-scope'
import { Users } from './user.model'
import type { CreateUserDto, FindUsersDto, ResetPasswordDto, SetActiveDto, UpdateUserDto } from './users.dto'

const WITH_ROLE = { model: Role, attributes: ['id', 'name', 'slug', 'color'] }

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(Users) private readonly users: typeof Users,
    private readonly roles: RolesService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService
  ) {}

  async find({ search, roleId, isActive, ...page }: FindUsersDto, { tenantId }: AuthUser): Promise<Page<Users>> {
    const filters: WhereOptions[] = [inTeam(tenantId)]
    if (roleId !== undefined) filters.push({ roleId })
    if (isActive !== undefined) filters.push({ isActive })
    if (search) filters.push(matchesText(search, ['Users.name', 'Users.last_name'], ['Users.email']))
    const { rows, count } = await this.users.findAndCountAll({
      where: { [Op.and]: filters },
      include: [WITH_ROLE],
      order: [
        ['isAdmin', 'DESC'],
        ['name', 'ASC'],
        ['id', 'ASC']
      ],
      ...toPageOptions(page)
    })

    return { items: rows, total: count }
  }

  async create({ password, ...input }: CreateUserDto, user: AuthUser) {
    await this.assertEmailIsFree(input.email)
    const role = input.roleId ? await this.roles.findAssignable(input.roleId, user) : null

    const created = await this.users.create({
      ...input,
      password: await hashPassword(password),
      createdByAdminId: user.tenantId
    })
    await this.audit.record(user, 'user.created', { target: created.fullName, details: { role: role?.name ?? null } })

    return this.findOne(created.id, user)
  }

  async update(id: number, input: UpdateUserDto, user: AuthUser) {
    const target = await this.findManageable(id, user, { allowSelf: true })
    if (input.email && input.email !== target.email) await this.assertEmailIsFree(input.email)
    if (input.roleId !== undefined && input.roleId !== target.roleId) {
      if (target.isAdmin) throw new BadRequestException('No se puede cambiar el rol de quien administra el equipo')
      if (target.id === user.id) throw new BadRequestException('No podés cambiar tu propio rol')
      if (input.roleId) await this.roles.findAssignable(input.roleId, user)
    }

    const previousRole = target.role?.name ?? null
    target.set(input)
    const fields = (target.changed() || []).filter(field => field !== 'updatedAt')
    if (!fields.length) return target
    await target.save()

    const updated = await this.findOne(id, user)
    const details = fields.includes('roleId')
      ? { fields, from: previousRole, to: updated.role?.name ?? null }
      : { fields }
    await this.audit.record(user, 'user.updated', { target: updated.fullName, details })

    return updated
  }

  /** Desactivar cierra las sesiones abiertas de la persona. */
  async setActive(id: number, { isActive }: SetActiveDto, user: AuthUser) {
    const target = await this.findManageable(id, user)
    if (target.isActive === isActive) return target

    await target.update({ isActive })
    if (!isActive) await this.sessions.revokeAll(id)
    await this.audit.record(user, isActive ? 'user.enabled' : 'user.disabled', { target: target.fullName })

    return target
  }

  async resetPassword(id: number, { password }: ResetPasswordDto, user: AuthUser) {
    const target = await this.findManageable(id, user)
    await target.update({ password: await hashPassword(password) })
    await this.sessions.revokeAll(id)
    await this.audit.record(user, 'user.password-reset', { target: target.fullName })
  }

  async remove(id: number, user: AuthUser) {
    const target = await this.findManageable(id, user)
    await target.destroy()
    await this.audit.record(user, 'user.deleted', { target: target.fullName, details: { email: target.email } })
  }

  /** Persona sobre la que se puede actuar: no es quien administra ni tiene más permisos que quien lo pide. */
  private async findManageable(id: number, user: AuthUser, { allowSelf = false } = {}) {
    const target = await this.findOne(id, user)
    if (target.id === user.id) {
      if (allowSelf) return target
      throw new BadRequestException('No podés hacer esto sobre tu propia cuenta')
    }
    if (target.isAdmin) throw new BadRequestException('Solo quien administra el equipo puede modificar su cuenta')
    const role = target.roleId ? await Role.findByPk(target.roleId) : null
    assertCovers(user, role?.permissions ?? [], 'Esta persona tiene permisos que vos no tenés')

    return target
  }

  private async findOne(id: number, { tenantId }: AuthUser) {
    const user = await this.users.findOne({ where: { [Op.and]: [{ id }, inTeam(tenantId)] }, include: [WITH_ROLE] })
    if (!user) throw new NotFoundException('Usuario no encontrado')

    return user
  }

  private async assertEmailIsFree(email: string) {
    if (await this.users.count({ where: { email } })) throw new ConflictException('Ya existe una cuenta con ese email')
  }
}
