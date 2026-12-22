import { Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { InjectModel } from '@nestjs/sequelize'
import { Op } from 'sequelize'
import { toKnownPermissions } from '../access/privileges'
import { Role } from '../roles/role.model'
import { Users } from '../users/user.model'
import type { AuthUser } from './auth-user'
import { Session } from './session.model'

type TokenPayload = { sub: number; sid: string }

/** Token corto que acompaña a cada pedido. */
@Injectable()
export class AccessTokenService {
  constructor(
    @InjectModel(Session) private readonly sessions: typeof Session,
    private readonly jwt: JwtService
  ) {}

  create({ id, userId }: Session) {
    return this.jwt.signAsync({ sub: userId, sid: id })
  }

  /**
   * Lee la sesión y a la persona de la base en cada pedido. Así, quitarle un permiso, desactivarla
   * o cerrarle la sesión tiene efecto en el momento y no cuando vence el token.
   */
  async authenticate(token: string | undefined, ip: string | null): Promise<AuthUser> {
    const { sid, sub } = await this.verify(token)
    const session = await this.sessions.findOne({
      where: { id: sid, userId: sub, expiresAt: { [Op.gt]: new Date() } },
      include: [{ model: Users, include: [Role, { model: Users, as: 'owner', attributes: ['id', 'isActive'] }] }]
    })
    const user = session?.user
    if (!user || !canEnter(user)) throw new UnauthorizedException('La sesión no es válida')

    const { role } = user

    return {
      id: user.id,
      name: user.name,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      role: role ? { id: role.id, name: role.name, slug: role.slug, color: role.color } : null,
      isAdmin: user.isAdmin,
      tenantId: (!user.isAdmin && user.createdByAdminId) || user.id,
      permissions: toKnownPermissions(role?.permissions ?? []),
      sessionId: sid,
      ip
    }
  }

  private async verify(token: string | undefined) {
    try {
      const payload = await this.jwt.verifyAsync<Partial<TokenPayload>>(token ?? '')
      if (typeof payload.sub === 'number' && typeof payload.sid === 'string') return payload as TokenPayload
    } catch {
      // Vencido, mal firmado o ausente: para quien llama es lo mismo.
    }
    throw new UnauthorizedException('Tenés que iniciar sesión')
  }
}

/** Suspender a quien administra suspende a todo su equipo. */
export const canEnter = ({ isActive, isAdmin, owner }: Users) => isActive && (isAdmin || owner?.isActive !== false)
