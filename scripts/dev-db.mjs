/** Base de datos de desarrollo. Los datos quedan en `.data/` y se conservan. Se detiene con Ctrl+C. */
import { existsSync } from 'node:fs'
import { startPostgres } from './local-postgres.mjs'

if (existsSync('.env')) process.loadEnvFile()
const {
  DATABASE_PORT = '5432',
  DATABASE_USER = 'postgres',
  DATABASE_PASSWORD = 'postgres',
  DATABASE_NAME = 'rbac'
} = process.env

const stop = await startPostgres({
  directory: '.data/postgres',
  port: Number(DATABASE_PORT),
  user: DATABASE_USER,
  password: DATABASE_PASSWORD,
  database: DATABASE_NAME
})
console.log(`PostgreSQL listo en localhost:${DATABASE_PORT}, base "${DATABASE_NAME}". Ctrl+C para detenerlo.`)

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => void stop().finally(() => process.exit()))
