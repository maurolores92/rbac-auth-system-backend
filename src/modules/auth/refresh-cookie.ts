import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import type { CookieOptions, Request, Response } from 'express'
import { ENV, type Env } from '../../config/env'
import type { StartedSession } from './sessions.service'

export const REFRESH_COOKIE = 'refresh_token'

/** Cookie que JavaScript no puede leer: un script malicioso en la página no puede robar la sesión. */
@Injectable()
export class RefreshCookie {
  private readonly options: CookieOptions

  constructor(@Inject(ENV) private readonly env: Env) {
    this.options = {
      httpOnly: true,
      sameSite: env.COOKIE_SAME_SITE,
      secure: env.NODE_ENV === 'production' || env.COOKIE_SAME_SITE === 'none',
      path: '/api/auth'
    }
  }

  /** El navegador envía la cookie solo: se controla que el pedido salga de un sitio permitido. */
  read(request: Request) {
    const { origin } = request.headers
    if (origin && !this.env.CORS_ORIGINS.includes(origin)) throw new ForbiddenException('Origen no permitido')

    return (request.cookies as Record<string, string | undefined>)[REFRESH_COOKIE]
  }

  write(response: Response, { session, refreshToken }: StartedSession) {
    if (!refreshToken) return
    // Sin `expires`, el navegador la borra al cerrarse.
    response.cookie(REFRESH_COOKIE, refreshToken, {
      ...this.options,
      ...(session.remember ? { expires: session.expiresAt } : {})
    })
  }

  clear(response: Response) {
    response.clearCookie(REFRESH_COOKIE, this.options)
  }
}
