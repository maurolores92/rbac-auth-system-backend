import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { ENV, type Env } from '../../config/env'
import { AccessTokenService } from './access-token.service'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { RefreshCookie } from './refresh-cookie'
import { SessionsService } from './sessions.service'

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        secret: env.JWT_SECRET_KEY,
        signOptions: { expiresIn: '15m', algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] }
      })
    })
  ],
  controllers: [AuthController],
  providers: [AuthService, SessionsService, AccessTokenService, RefreshCookie],
  exports: [SessionsService, AccessTokenService]
})
export class AuthModule {}
