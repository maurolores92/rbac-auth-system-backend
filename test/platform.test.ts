import type { NestExpressApplication } from '@nestjs/platform-express'
import { Sequelize } from 'sequelize-typescript'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { parseEnv } from '../src/config/env'
import { migrate } from '../src/database/migrator'
import { createApp } from './helpers'

let app: NestExpressApplication
beforeAll(async () => void (app = await createApp()))
afterAll(() => app.close())

describe('configuración', () => {
  const base = { DATABASE_PASSWORD: 'x', JWT_SECRET_KEY: 'x'.repeat(32) }

  it('no arranca con una clave corta ni sin orígenes en producción', () => {
    expect(() => parseEnv({ ...base, JWT_SECRET_KEY: 'corta' })).toThrow('JWT_SECRET_KEY')
    expect(() => parseEnv({ ...base, NODE_ENV: 'production' })).toThrow('CORS_ORIGINS')
  })

  it('separa los orígenes permitidos', () => {
    expect(parseEnv({ ...base, CORS_ORIGINS: 'https://a.com/, https://b.com' }).CORS_ORIGINS).toEqual([
      'https://a.com',
      'https://b.com'
    ])
  })

  it('responde CORS solo a los orígenes de la lista', async () => {
    const getOrigin = async (origin: string) => {
      const response = await request(app.getHttpServer()).get('/api/health').set('Origin', origin)

      return response.headers['access-control-allow-origin'] as string | undefined
    }

    expect(await getOrigin('http://localhost:3000')).toBe('http://localhost:3000')
    expect(await getOrigin('https://otro-sitio.com')).toBeUndefined()
  })
})

describe('migraciones', () => {
  it('se pueden volver a ejecutar sin cambiar nada', async () => {
    expect(await migrate(app.get(Sequelize))).toEqual([])
  })
})

describe('límite de pedidos', () => {
  it('frena los intentos de inicio de sesión repetidos', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const limited = await createApp()
    vi.unstubAllEnvs()
    const attempt = async () =>
      (
        await request(limited.getHttpServer())
          .post('/api/auth/login')
          .send({ email: 'nadie@prueba.test', password: 'incorrecta' })
      ).status

    const statuses: number[] = []
    for (let index = 0; index < 11; index++) statuses.push(await attempt())
    await limited.close()

    expect(statuses).toEqual([...Array<number>(10).fill(401), 429])
  })
})
