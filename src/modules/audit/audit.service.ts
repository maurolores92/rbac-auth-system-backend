import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Op, type WhereOptions } from 'sequelize'
import { toPageOptions, type Page } from '../../common/pagination'
import { matchesText } from '../../common/search'
import type { AuthUser } from '../auth/auth-user'
import type { AuditAction } from './audit.actions'
import type { FindAuditDto } from './audit.dto'
import { AuditLog } from './audit-log.model'

type Actor = Pick<AuthUser, 'id' | 'name' | 'lastName' | 'tenantId' | 'ip'>
type Entry = { target?: string; details?: Record<string, unknown>; tenantId?: number }

@Injectable()
export class AuditService {
  constructor(@InjectModel(AuditLog) private readonly logs: typeof AuditLog) {}

  async record(actor: Actor, action: AuditAction, { target, details, tenantId = actor.tenantId }: Entry = {}) {
    await this.logs.create({
      tenantId,
      actorId: actor.id,
      actorName: `${actor.name} ${actor.lastName}`.trim(),
      action,
      target: target ?? null,
      details: details ?? null,
      ip: actor.ip
    })
  }

  async find({ search, action, ...page }: FindAuditDto, { tenantId }: AuthUser): Promise<Page<AuditLog>> {
    const where: WhereOptions[] = [{ tenantId }]
    if (action) where.push({ action })
    if (search) where.push(matchesText(search, ['actor_name'], ['target']))
    const { rows, count } = await this.logs.findAndCountAll({
      where: { [Op.and]: where },
      attributes: { exclude: ['tenantId'] },
      order: [['id', 'DESC']],
      ...toPageOptions(page)
    })

    return { items: rows, total: count }
  }
}
