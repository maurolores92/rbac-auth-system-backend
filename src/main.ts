import { ConsoleLogger, Logger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import { configureApp } from './configure-app'

const bootstrap = async () => {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: new ConsoleLogger({ json: process.env.NODE_ENV === 'production' })
  })
  const { PORT } = configureApp(app)
  await app.listen(PORT)
  new Logger('Bootstrap').log(`API en http://localhost:${PORT}/api — documentación en /api/docs`)
}

void bootstrap()
