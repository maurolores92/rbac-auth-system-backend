import { existsSync } from 'node:fs'
import { z } from 'zod'

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(5002),
    DATABASE_HOST: z.string().default('localhost'),
    DATABASE_PORT: z.coerce.number().int().default(5432),
    DATABASE_USER: z.string().default('postgres'),
    DATABASE_PASSWORD: z.string(),
    DATABASE_NAME: z.string().default('rbac'),
    JWT_SECRET_KEY: z.string().min(32, 'tiene que tener al menos 32 caracteres'),
    CORS_ORIGINS: z
      .string()
      .default('')
      .transform(value =>
        value
          .split(',')
          .map(origin => origin.trim().replace(/\/$/, ''))
          .filter(Boolean)
      ),
    COOKIE_SAME_SITE: z.enum(['lax', 'none']).default('lax'),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0)
  })
  .refine(env => env.NODE_ENV !== 'production' || env.CORS_ORIGINS.length > 0, {
    path: ['CORS_ORIGINS'],
    message: 'es obligatoria en producción'
  })

export type Env = z.output<typeof schema>

/** Token para inyectar la configuración ya validada: `@Inject(ENV) env: Env`. */
export const ENV = Symbol('ENV')

/** Valida las variables al arrancar: es mejor no levantar que fallar en el primer pedido. */
export const parseEnv = (source: Record<string, unknown>): Env => {
  const result = schema.safeParse(source)
  if (result.success) return result.data

  const problems = result.error.issues.map(({ path, message }) => `  - ${path.join('.')}: ${message}`)
  throw new Error(`Configuración inválida:\n${problems.join('\n')}`)
}

/** Las variables ya definidas en el sistema tienen prioridad sobre el archivo .env. */
export const loadEnv = (): Env => {
  if (existsSync('.env')) process.loadEnvFile()

  return parseEnv(process.env)
}
