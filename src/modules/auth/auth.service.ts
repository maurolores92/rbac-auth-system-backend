import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { OWNER_ROLE } from '../access/access.catalog'
import { AuditService } from '../audit/audit.service'
import { Role } from '../roles/role.model'
import { Users } from '../users/user.model'
import { AccessTokenService, canEnter } from './access-token.service'
import type { AuthUser } from './auth-user'
import type { Client } from './auth.decorators'
import type { ChangePasswordDto, LoginDto, RegisterDto } from './auth.dto'
import { hashPassword, verifyPassword } from './password'
import { SessionsService, type StartedSession } from './sessions.service'

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(Users) private readonly users: typeof Users,
    @InjectModel(Role) private readonly roles: typeof Role,
    private readonly sessions: SessionsService,
    private readonly tokens: AccessTokenService,
    private readonly audit: AuditService
  ) {}

  async login({ email, password, remember }: LoginDto, client: Client) {
    const user = await this.users.scope('withPassword').findOne({
      where: { email },
      include: [{ model: Users.unscoped(), as: 'owner', attributes: ['id', 'isActive'] }]
    })
    const isValid = await verifyPassword(password, user?.password)
    if (!user) throw this.invalidCredentials()

    const actor = {
      id: user.id,
      name: user.name,
      lastName: user.lastName,
      tenantId: (!user.isAdmin && user.createdByAdminId) || user.id,
      ip: client.ip
    }
    if (!isValid) {
      await this.audit.record(actor, 'auth.login-failed')
      throw this.invalidCredentials()
    }
    // Recién acá: quien no conoce la contraseña no se entera de que la cuenta existe.
    if (!canEnter(user)) throw new UnauthorizedException('Tu cuenta está desactivada. Hablá con quien la administra.')

    await user.update({ lastLoginAt: new Date() })
    await this.audit.record(actor, 'auth.login')

    return this.sessions.start(user.id, remember, client)
  }

  /** Quien se registra pasa a ser dueño de un equipo nuevo. */
  async register({ password, ...input }: RegisterDto, client: Client) {
    if (await this.users.count({ where: { email: input.email } })) {
      throw new ConflictException('Ya existe una cuenta con ese email')
    }
    const role = await this.roles.findOne({ where: { slug: OWNER_ROLE, userId: null }, rejectOnEmpty: true })
    const user = await this.users.create({
      ...input,
      password: await hashPassword(password),
      roleId: role.id,
      isAdmin: true,
      lastLoginAt: new Date()
    })
    await this.audit.record(
      { id: user.id, name: user.name, lastName: user.lastName, tenantId: user.id, ip: client.ip },
      'auth.registered'
    )

    return this.sessions.start(user.id, false, client)
  }

  /** Cierra las demás sesiones: si alguien más conocía la contraseña, queda afuera. */
  async changePassword({ currentPassword, newPassword }: ChangePasswordDto, user: AuthUser) {
    const account = await this.users.scope('withPassword').findByPk(user.id, { rejectOnEmpty: true })
    if (!(await verifyPassword(currentPassword, account.password))) {
      throw new BadRequestException('La contraseña actual no es correcta')
    }
    await account.update({ password: await hashPassword(newPassword) })
    await this.sessions.revokeAll(user.id, user.sessionId)
    await this.audit.record(user, 'auth.password-changed')
  }

  /** Lo que recibe el navegador al entrar o renovar. El token de renovación va aparte, en una cookie. */
  async toResponse({ session }: StartedSession) {
    const accessToken = await this.tokens.create(session)

    return { accessToken, user: toProfile(await this.tokens.authenticate(accessToken, null)) }
  }

  private invalidCredentials() {
    return new UnauthorizedException('El email o la contraseña no son correctos')
  }
}

/** Datos de la persona que se muestran en su propio navegador. */
export const toProfile = ({ sessionId: _sessionId, ip: _ip, ...profile }: AuthUser) => profile
