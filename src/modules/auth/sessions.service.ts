import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { createHash, randomBytes } from 'node:crypto'
import { literal, Op } from 'sequelize'
import { isUUID } from 'class-validator'
import { AuditService } from '../audit/audit.service'
import { Users } from '../users/user.model'
import { canEnter } from './access-token.service'
import type { AuthUser } from './auth-user'
import type { Client } from './auth.decorators'
import { Session } from './session.model'

const HOUR = 3_600_000
const DURATION = 12 * HOUR
const REMEMBER_DURATION = 30 * 24 * HOUR
/** Dos pestañas pueden renovar a la vez: durante este margen, el token anterior todavía sirve. */
const REUSE_MARGIN = 20_000

const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const createSecret = () => randomBytes(32).toString('base64url')

/** `refreshToken` es `null` si otra pestaña acaba de renovarlo: el navegador ya tiene el nuevo. */
export type StartedSession = { session: Session; refreshToken: string | null }

/** Sesiones de larga duración, que se renuevan con un token de un solo uso. */
@Injectable()
export class SessionsService {
  constructor(
    @InjectModel(Session) private readonly sessions: typeof Session,
    private readonly audit: AuditService
  ) {}

  async start(userId: number, remember: boolean, client: Client): Promise<StartedSession> {
    await this.sessions.destroy({ where: { userId, expiresAt: { [Op.lt]: new Date() } } })
    const secret = createSecret()
    const session = await this.sessions.create({
      userId,
      remember,
      ...client,
      tokenHash: hash(secret),
      rotatedAt: new Date(),
      expiresAt: new Date(Date.now() + (remember ? REMEMBER_DURATION : DURATION))
    })

    return { session, refreshToken: `${session.id}.${secret}` }
  }

  /** Cambia el token por uno nuevo. Presentar uno ya cambiado cierra la sesión: puede ser robado. */
  async refresh(refreshToken: string | undefined, client: Client): Promise<StartedSession> {
    const [id, secret] = refreshToken?.split('.') ?? []
    if (!secret || !isUUID(id)) throw new UnauthorizedException('Tenés que iniciar sesión')

    const next = createSecret()
    const tokenHash = hash(secret)
    // La condición viaja en el UPDATE: de dos pedidos simultáneos, solo uno puede cambiar el token.
    const [rotated] = await this.sessions.update(
      { tokenHash: hash(next), previousTokenHash: literal('token_hash'), rotatedAt: new Date(), ...client },
      { where: { id, tokenHash, expiresAt: { [Op.gt]: new Date() } } }
    )
    const session = await this.sessions.findByPk(id, {
      include: [{ model: Users, include: [{ model: Users, as: 'owner', attributes: ['id', 'isActive'] }] }]
    })
    if (!session?.user || !canEnter(session.user)) throw new UnauthorizedException('Tenés que iniciar sesión')
    if (rotated) return { session, refreshToken: `${id}.${next}` }

    if (session.previousTokenHash === tokenHash) {
      if (Date.now() - session.rotatedAt.getTime() < REUSE_MARGIN) return { session, refreshToken: null }
      await this.revokeReused(session, session.user, client)
    }
    throw new UnauthorizedException('Tenés que iniciar sesión')
  }

  async find({ id: userId, sessionId }: AuthUser) {
    const sessions = await this.sessions.findAll({
      where: { userId, expiresAt: { [Op.gt]: new Date() } },
      order: [['rotatedAt', 'DESC']]
    })

    return sessions.map(({ id, ip, userAgent, createdAt, rotatedAt }) => ({
      id,
      ip,
      userAgent,
      createdAt: createdAt as Date,
      lastUsedAt: rotatedAt,
      isCurrent: id === sessionId
    }))
  }

  async revoke(id: string, user: AuthUser) {
    const removed = isUUID(id) ? await this.sessions.destroy({ where: { id, userId: user.id } }) : 0
    if (!removed) throw new NotFoundException('Sesión no encontrada')
    if (id !== user.sessionId) await this.audit.record(user, 'session.revoked')
  }

  /** Cierra las sesiones de la persona, salvo la indicada. */
  async revokeAll(userId: number, exceptId?: string) {
    return this.sessions.destroy({ where: { userId, ...(exceptId ? { id: { [Op.ne]: exceptId } } : {}) } })
  }

  /** Cierra la sesión del token, si es válido. */
  async end(refreshToken: string | undefined) {
    const [id, secret] = refreshToken?.split('.') ?? []
    if (secret && isUUID(id)) await this.sessions.destroy({ where: { id, tokenHash: hash(secret) } })
  }

  private async revokeReused(session: Session, user: Users, { ip }: Client) {
    await session.destroy()
    const tenantId = (!user.isAdmin && user.createdByAdminId) || user.id
    await this.audit.record(
      { id: user.id, name: user.name, lastName: user.lastName, tenantId, ip },
      'session.token-reused'
    )
  }
}
