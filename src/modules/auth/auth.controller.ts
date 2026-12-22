import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Req, Res } from '@nestjs/common'
import { ApiBearerAuth, ApiCookieAuth, ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import type { Request, Response } from 'express'
import type { AuthUser } from './auth-user'
import { CurrentClient, CurrentUser, Public, type Client } from './auth.decorators'
import { ChangePasswordDto, LoginDto, RegisterDto } from './auth.dto'
import { AuthService, toProfile } from './auth.service'
import { RefreshCookie } from './refresh-cookie'
import { SessionsService, type StartedSession } from './sessions.service'

const TEN_PER_MINUTE = { default: { limit: 10, ttl: 60_000 } }

@ApiTags('Sesión')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly cookie: RefreshCookie
  ) {}

  @Public()
  @Throttle(TEN_PER_MINUTE)
  @HttpCode(200)
  @Post('login')
  async login(
    @Body() input: LoginDto,
    @CurrentClient() client: Client,
    @Res({ passthrough: true }) response: Response
  ) {
    return this.respond(await this.auth.login(input, client), response)
  }

  @Public()
  @Throttle(TEN_PER_MINUTE)
  @Post('register')
  async register(
    @Body() input: RegisterDto,
    @CurrentClient() client: Client,
    @Res({ passthrough: true }) response: Response
  ) {
    return this.respond(await this.auth.register(input, client), response)
  }

  /** Entrega un token de acceso nuevo a partir de la cookie de sesión. */
  @Public()
  @ApiCookieAuth()
  @HttpCode(200)
  @Post('refresh')
  async refresh(
    @Req() request: Request,
    @CurrentClient() client: Client,
    @Res({ passthrough: true }) response: Response
  ) {
    return this.respond(await this.sessions.refresh(this.cookie.read(request), client), response)
  }

  @Public()
  @ApiCookieAuth()
  @HttpCode(204)
  @Post('logout')
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.sessions.end(this.cookie.read(request))
    this.cookie.clear(response)
  }

  /** Persona autenticada, con sus permisos vigentes. */
  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return toProfile(user)
  }

  @ApiBearerAuth()
  @Throttle(TEN_PER_MINUTE)
  @HttpCode(204)
  @Put('password')
  changePassword(@Body() input: ChangePasswordDto, @CurrentUser() user: AuthUser) {
    return this.auth.changePassword(input, user)
  }

  /** Dispositivos con la sesión iniciada. */
  @ApiBearerAuth()
  @Get('sessions')
  findSessions(@CurrentUser() user: AuthUser) {
    return this.sessions.find(user)
  }

  /** Cierra todas las sesiones menos la que hace el pedido. */
  @ApiBearerAuth()
  @HttpCode(204)
  @Delete('sessions')
  async revokeOtherSessions(@CurrentUser() user: AuthUser) {
    await this.sessions.revokeAll(user.id, user.sessionId)
  }

  @ApiBearerAuth()
  @HttpCode(204)
  @Delete('sessions/:id')
  revokeSession(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.sessions.revoke(id, user)
  }

  private respond(started: StartedSession, response: Response) {
    this.cookie.write(response, started)

    return this.auth.toResponse(started)
  }
}
