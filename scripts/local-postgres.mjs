import EmbeddedPostgres from 'embedded-postgres'
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)

/** En Windows la librería mata el proceso y deja hijos huérfanos: ahí se usa el apagado ordenado de pg_ctl. */
const stopOnWindows = async directory => {
  const { pg_ctl: pgCtl } = await import('@embedded-postgres/windows-x64')
  await run(pgCtl, ['stop', '-D', directory, '-m', 'fast', '-w'])
}

/**
 * Levanta un PostgreSQL propio, sin Docker ni instalación previa, y crea la base la primera vez.
 * @param {{ directory: string, port: number, user: string, password: string, database: string }} options
 * @returns {Promise<() => Promise<void>>} función para detenerlo
 */
export const startPostgres = async ({ directory, database, ...options }) => {
  const postgres = new EmbeddedPostgres({
    ...options,
    databaseDir: directory,
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: () => {},
    onError: message => message && console.error(String(message))
  })
  const isNew = !existsSync(join(directory, 'PG_VERSION'))
  if (isNew) await postgres.initialise()
  await postgres.start()
  if (isNew) await postgres.createDatabase(database)

  return () => (process.platform === 'win32' ? stopOnWindows(directory) : postgres.stop())
}
