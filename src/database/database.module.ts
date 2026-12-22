import { Global, Module } from '@nestjs/common'
import { SequelizeModule } from '@nestjs/sequelize'
import type { SequelizeOptions } from 'sequelize-typescript'
import { ENV, type Env } from '../config/env'
import { MODELS } from './models'

/** El esquema solo cambia con migraciones: acá no se usa `sync`. */
export const getDatabaseOptions = (env: Env): SequelizeOptions => ({
  dialect: 'postgres',
  host: env.DATABASE_HOST,
  port: env.DATABASE_PORT,
  username: env.DATABASE_USER,
  password: env.DATABASE_PASSWORD,
  database: env.DATABASE_NAME,
  define: { underscored: true, timestamps: true },
  models: MODELS,
  pool: { max: 10 },
  logging: false
})

const forFeature = SequelizeModule.forFeature(MODELS)

@Global()
@Module({
  imports: [SequelizeModule.forRootAsync({ inject: [ENV], useFactory: getDatabaseOptions }), forFeature],
  exports: [forFeature]
})
export class DatabaseModule {}
