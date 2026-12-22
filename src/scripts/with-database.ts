import 'reflect-metadata'
import { Sequelize } from 'sequelize-typescript'
import { loadEnv } from '../config/env'
import { getDatabaseOptions } from '../database/database.module'

/** Ejecuta una tarea de consola con conexión a la base y la cierra al terminar. */
export const withDatabase = async (task: (sequelize: Sequelize) => Promise<void>) => {
  try {
    const sequelize = new Sequelize(getDatabaseOptions(loadEnv()))
    await task(sequelize).finally(() => sequelize.close())
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
