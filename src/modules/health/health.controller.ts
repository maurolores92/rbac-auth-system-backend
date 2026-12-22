import { Controller, Get, ServiceUnavailableException } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { SkipThrottle } from '@nestjs/throttler'
import { Sequelize } from 'sequelize-typescript'
import { Public } from '../auth/auth.decorators'

@ApiTags('Estado')
@Controller('health')
export class HealthController {
  constructor(private readonly sequelize: Sequelize) {}

  /** Confirma que la API responde y llega a la base de datos. */
  @Public()
  @SkipThrottle()
  @Get()
  async check() {
    await this.sequelize.authenticate().catch(() => {
      throw new ServiceUnavailableException('Sin conexión con la base de datos')
    })

    return { status: 'ok' }
  }
}
