import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { fn, col, Op } from 'sequelize'
import {
  GLOBAL_ROLES,
  isTeamPermission,
  MEMBER_ROLE,
  OWNER_ROLE,
  PERMISSION_SLUGS,
  PERMISSIONS,
  SUPERADMIN_ROLE
} from '../access/access.catalog'
import { assertCovers, hasPermission, toKnownPermissions } from '../access/privileges'
import { AuditService } from '../audit/audit.service'
import type { AuthUser } from '../auth/auth-user'
import { Users } from '../users/user.model'
import { inTeam } from '../users/team-scope'
import { Role } from './role.model'
import type { CreateRoleDto, UpdateRoleDto } from './roles.dto'
import { toSlug } from './slug'

const RESERVED_SLUGS = GLOBAL_ROLES.map(({ slug }) => slug)

@Injectable()
export class RolesService {
  constructor(
    @InjectModel(Role) private readonly roles: typeof Role,
    @InjectModel(Users) private readonly users: typeof Users,
    private readonly audit: AuditService
  ) {}

  /** Catálogo de permisos. `grantable` indica si la persona lo tiene y, por eso, puede otorgarlo. */
  findPermissions(user: AuthUser) {
    return PERMISSION_SLUGS.filter(slug => isTeamPermission(slug) || hasPermission(user, slug)).map(slug => ({
      slug,
      ...PERMISSIONS[slug],
      grantable: hasPermission(user, slug)
    }))
  }

  /** Roles globales y del equipo, con la cantidad de personas que tiene cada uno. */
  async findAll(user: AuthUser) {
    const roles = await this.roles.findAll({
      where: { [Op.or]: [{ userId: null, slug: this.visibleGlobalSlugs(user) }, { userId: user.tenantId }] },
      order: [['id', 'ASC']]
    })
    const counts = (await this.users.findAll({
      attributes: ['roleId', [fn('count', col('id')), 'total']],
      where: inTeam(user.tenantId),
      group: ['roleId'],
      raw: true
    })) as unknown as { roleId: number | null; total: string }[]
    const totals = new Map(counts.map(({ roleId, total }) => [roleId, Number(total)]))

    return roles.map(role => this.toResponse(role, totals.get(role.id) ?? 0))
  }

  async create(input: CreateRoleDto, user: AuthUser) {
    assertCovers(user, input.permissions, 'No podés otorgar permisos que no tenés')
    const slug = await this.getFreeSlug(input.name, user)
    const role = await this.roles.create({ ...input, slug, userId: user.tenantId })
    await this.audit.record(user, 'role.created', { target: role.name, details: { permissions: input.permissions } })

    return this.toResponse(role, 0)
  }

  async update(id: number, input: UpdateRoleDto, user: AuthUser) {
    const role = await this.findOwn(id, user)
    this.assertNotOwnRole(role, user)
    const before = toKnownPermissions(role.permissions)
    assertCovers(user, [...before, ...(input.permissions ?? [])], 'No podés modificar un rol con permisos que no tenés')

    const slug = input.name && input.name !== role.name ? await this.getFreeSlug(input.name, user, id) : role.slug
    await role.update({ ...input, slug })

    const after = toKnownPermissions(role.permissions)
    await this.audit.record(user, 'role.updated', {
      target: role.name,
      details: {
        added: after.filter(permission => !before.includes(permission)),
        removed: before.filter(permission => !after.includes(permission))
      }
    })

    return this.toResponse(role, await this.users.count({ where: { roleId: id } }))
  }

  async remove(id: number, user: AuthUser) {
    const role = await this.findOwn(id, user)
    assertCovers(user, role.permissions, 'No podés eliminar un rol con permisos que no tenés')
    const members = await this.users.count({ where: { roleId: id } })
    if (members) {
      throw new ConflictException(
        `${members === 1 ? 'Hay 1 persona' : `Hay ${members} personas`} con este rol. Asignales otro antes de eliminarlo.`
      )
    }
    await role.destroy()
    await this.audit.record(user, 'role.deleted', { target: role.name })
  }

  /** Rol que se le puede dar a un miembro: el global de usuario o uno propio del equipo. */
  async findAssignable(id: number, user: AuthUser) {
    const role = await this.roles.findOne({
      where: { id, [Op.or]: [{ userId: null, slug: MEMBER_ROLE }, { userId: user.tenantId }] }
    })
    if (!role) throw new NotFoundException('Rol no encontrado')
    assertCovers(user, role.permissions, 'No podés asignar un rol con permisos que no tenés')

    return role
  }

  private visibleGlobalSlugs({ role }: AuthUser) {
    return role?.slug === SUPERADMIN_ROLE ? RESERVED_SLUGS : [OWNER_ROLE, MEMBER_ROLE]
  }

  private toResponse({ id, name, color, userId, slug, permissions }: Role, members: number) {
    return {
      id,
      name,
      slug,
      color,
      isGlobal: userId === null,
      permissions: toKnownPermissions(permissions),
      members
    }
  }

  private async findOwn(id: number, { tenantId }: AuthUser) {
    const role = await this.roles.findOne({ where: { id, userId: tenantId } })
    if (!role) throw new NotFoundException('Rol no encontrado')

    return role
  }

  private assertNotOwnRole(role: Role, user: AuthUser) {
    if (role.id === user.role?.id) throw new BadRequestException('No podés modificar tu propio rol')
  }

  private async getFreeSlug(name: string, { tenantId }: AuthUser, exceptId = 0) {
    const slug = toSlug(name)
    if (!slug) throw new BadRequestException('El nombre tiene que incluir letras o números')
    const taken = await this.roles.count({ where: { slug, userId: tenantId, id: { [Op.ne]: exceptId } } })
    if (taken || RESERVED_SLUGS.includes(slug)) throw new ConflictException('Ya existe un rol con ese nombre')

    return slug
  }
}
