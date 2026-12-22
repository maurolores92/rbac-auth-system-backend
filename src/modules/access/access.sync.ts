import { QueryTypes, type Transaction } from 'sequelize'
import type { Sequelize } from 'sequelize-typescript'
import { GLOBAL_ROLES } from './access.catalog'

/** Lleva los roles globales del catálogo a la base. Se puede ejecutar las veces que haga falta. */
export const syncAccess = async (sequelize: Sequelize, transaction: Transaction) => {
  for (const role of GLOBAL_ROLES) {
    await sequelize.query(
      `INSERT INTO roles (slug, name, color, permissions, created_at, updated_at)
       VALUES (:slug, :name, :color, ARRAY[:permissions], now(), now())
       ON CONFLICT (coalesce(user_id, 0), slug) DO UPDATE
       SET name = excluded.name, color = excluded.color, permissions = excluded.permissions`,
      { replacements: role, type: QueryTypes.INSERT, transaction }
    )
  }
}
