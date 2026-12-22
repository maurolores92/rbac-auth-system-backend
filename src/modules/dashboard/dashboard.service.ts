import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Op } from 'sequelize'
import { AuditLog } from '../audit/audit-log.model'
import type { AuthUser } from '../auth/auth-user'
import { Session } from '../auth/session.model'
import { Role } from '../roles/role.model'
import { inTeam } from '../users/team-scope'
import { Users } from '../users/user.model'

const WEEK = 7 * 24 * 3_600_000

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Users) private readonly users: typeof Users,
    @InjectModel(Role) private readonly roles: typeof Role,
    @InjectModel(Session) private readonly sessions: typeof Session,
    @InjectModel(AuditLog) private readonly logs: typeof AuditLog
  ) {}

  async getSummary({ tenantId }: AuthUser) {
    const now = new Date()
    const team = inTeam(tenantId)
    const [users, activeUsers, customRoles, sessions, failedLogins] = await Promise.all([
      this.users.count({ where: team }),
      this.users.count({ where: { [Op.and]: [team, { isActive: true }] } }),
      this.roles.count({ where: { userId: tenantId } }),
      this.sessions.count({
        where: { expiresAt: { [Op.gt]: now } },
        include: [{ model: Users, where: team, required: true }]
      }),
      this.logs.count({
        where: { tenantId, action: 'auth.login-failed', createdAt: { [Op.gt]: new Date(now.getTime() - WEEK) } }
      })
    ])

    return { users, activeUsers, customRoles, sessions, failedLogins }
  }
}
