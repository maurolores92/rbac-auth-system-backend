import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { QueryTypes } from 'sequelize'
import type { Sequelize } from 'sequelize-typescript'
import { syncAccess } from '../modules/access/access.sync'

const MIGRATIONS_DIR = join(__dirname, 'migrations')
/** Identificador arbitrario: evita que dos instancias migren a la vez. */
const LOCK_ID = 727_001

/** Aplica las migraciones pendientes y actualiza el catálogo de permisos, todo en una transacción. */
export const migrate = (sequelize: Sequelize): Promise<string[]> =>
  sequelize.transaction(async transaction => {
    await sequelize.query('SELECT pg_advisory_xact_lock(:id)', { replacements: { id: LOCK_ID }, transaction })
    await sequelize.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())',
      { transaction }
    )

    const rows = await sequelize.query<{ name: string }>('SELECT name FROM schema_migrations', {
      type: QueryTypes.SELECT,
      transaction
    })
    const applied = new Set(rows.map(({ name }) => name))
    const files = (await readdir(MIGRATIONS_DIR)).filter(file => file.endsWith('.sql')).sort()
    const pending = files.filter(file => !applied.has(file))

    for (const name of pending) {
      await sequelize.query(await readFile(join(MIGRATIONS_DIR, name), 'utf8'), { transaction })
      await sequelize.query('INSERT INTO schema_migrations (name) VALUES (:name)', {
        replacements: { name },
        transaction
      })
    }

    await syncAccess(sequelize, transaction)

    return pending
  })
