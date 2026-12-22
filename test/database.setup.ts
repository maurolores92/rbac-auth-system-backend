import { mkdtemp, rm } from 'node:fs/promises'
import { createServer, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import 'reflect-metadata'
import { Sequelize } from 'sequelize-typescript'
import { startPostgres } from '../scripts/local-postgres.mjs'
import { parseEnv } from '../src/config/env'
import { getDatabaseOptions } from '../src/database/database.module'
import { migrate } from '../src/database/migrator'

const getFreePort = () =>
  new Promise<number>(resolve => {
    const server = createServer().listen(0, () => {
      const { port } = server.address() as AddressInfo
      server.close(() => resolve(port))
    })
  })

/** Levanta un PostgreSQL real y descartable: las pruebas no dependen de nada instalado. */
export default async () => {
  const directory = await mkdtemp(join(tmpdir(), 'rbac-test-'))
  const port = await getFreePort()
  const stop = await startPostgres({
    directory: join(directory, 'data'),
    port,
    user: 'postgres',
    password: 'postgres',
    database: 'rbac_test'
  })

  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_HOST: 'localhost',
    DATABASE_PORT: String(port),
    DATABASE_USER: 'postgres',
    DATABASE_PASSWORD: 'postgres',
    DATABASE_NAME: 'rbac_test',
    JWT_SECRET_KEY: 'clave-solo-para-pruebas-0123456789abcdef',
    CORS_ORIGINS: 'http://localhost:3000'
  })

  const sequelize = new Sequelize(getDatabaseOptions(parseEnv(process.env)))
  await migrate(sequelize)
  await sequelize.close()

  return async () => {
    await stop()
    await rm(directory, { recursive: true, force: true })
  }
}
