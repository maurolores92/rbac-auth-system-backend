import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { literal, Op, type WhereOptions } from 'sequelize'
import { toPageOptions, type Page } from '../../common/pagination'
import { matchesText } from '../../common/search'
import { AuditService } from '../audit/audit.service'
import type { AuthUser } from '../auth/auth-user'
import { Users } from '../users/user.model'
import type { FindTeamsDto } from './teams.dto'

type Team = { id: number; owner: string; email: string; isActive: boolean; members: number; createdAt: Date }

const MEMBERS = literal(
  '(SELECT count(*)::int FROM users m WHERE m.created_by_admin_id = "Users".id AND NOT m.is_admin) + 1'
)

/** Equipos de toda la plataforma. Un equipo se identifica con la cuenta que lo administra. */
@Injectable()
export class TeamsService {
  constructor(
    @InjectModel(Users) private readonly users: typeof Users,
    private readonly audit: AuditService
  ) {}

  async find({ search, ...page }: FindTeamsDto): Promise<Page<Team>> {
    const filters: WhereOptions[] = [{ isAdmin: true }]
    if (search) filters.push(matchesText(search, ['name', 'last_name'], ['email']))
    const { rows, count } = await this.users.findAndCountAll({
      where: { [Op.and]: filters },
      attributes: ['id', 'name', 'lastName', 'email', 'isActive', 'createdAt', [MEMBERS, 'members']],
      order: [['id', 'DESC']],
      ...toPageOptions(page)
    })

    return {
      total: count,
      items: rows.map(owner => ({
        id: owner.id,
        owner: owner.fullName,
        email: owner.email,
        isActive: owner.isActive,
        members: owner.get('members') as number,
        createdAt: owner.createdAt as Date
      }))
    }
  }

  /** Suspender deja afuera a todo el equipo en el momento. Sus datos se conservan. */
  async setActive(id: number, isActive: boolean, user: AuthUser) {
    if (id === user.tenantId) throw new BadRequestException('No podés suspender tu propio equipo')
    const owner = await this.users.findOne({ where: { id, isAdmin: true } })
    if (!owner) throw new NotFoundException('Equipo no encontrado')
    if (owner.isActive === isActive) return

    await owner.update({ isActive })
    await this.audit.record(user, isActive ? 'team.restored' : 'team.suspended', { target: owner.fullName })
  }
}
