import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Session } from '../src/modules/auth/session.model'
import { createApp, createClient, createOwner, getActions, login, PASSWORD, type TestSession } from './helpers'

let app: NestExpressApplication
let owner: TestSession
beforeAll(async () => {
  app = await createApp()
  owner = await createOwner(app)
})
afterAll(() => app.close())

const getCookie = (response: request.Response) =>
  (response.headers['set-cookie'] as unknown as string[] | undefined)?.[0]
const toValue = (cookie = '') => cookie.split(';')[0]

const enter = async (extra = {}) => {
  const response = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email: owner.email, password: PASSWORD, ...extra })

  return { cookie: getCookie(response)!, token: (response.body as { accessToken: string }).accessToken }
}
const refresh = (cookie: string, origin = 'http://localhost:3000') =>
  request(app.getHttpServer()).post('/api/auth/refresh').set('Cookie', toValue(cookie)).set('Origin', origin)

/** Simula que pasó el margen en el que dos pestañas pueden renovar a la vez. */
const leaveMargin = () => Session.update({ rotatedAt: new Date(Date.now() - 60_000) }, { where: { userId: owner.id } })

describe('renovación', () => {
  it('guarda el token en una cookie que JavaScript no puede leer', async () => {
    const { cookie } = await enter()

    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).toContain('Path=/api/auth')
    expect(cookie).not.toContain('Expires')
    expect((await enter({ remember: true })).cookie).toContain('Expires')
  })

  it('entrega un token de acceso nuevo y cambia la cookie', async () => {
    const { cookie } = await enter()
    const response = await refresh(cookie).expect(200)

    await createClient(app, (response.body as { accessToken: string }).accessToken).get('/auth/me')
    expect(toValue(getCookie(response))).not.toBe(toValue(cookie))
  })

  it('tolera que dos pestañas renueven a la vez', async () => {
    const { cookie } = await enter()
    const responses = await Promise.all([1, 2, 3, 4].map(() => refresh(cookie)))

    expect(responses.map(({ status }) => status)).toEqual([200, 200, 200, 200])
    // Solo una cambia la cookie: si no, se pisarían entre ellas.
    expect(responses.filter(response => getCookie(response))).toHaveLength(1)
  })

  it('cierra la sesión si se reutiliza un token ya cambiado', async () => {
    const { cookie, token } = await enter()
    const next = getCookie(await refresh(cookie).expect(200))!
    await leaveMargin()
    await refresh(cookie).expect(401)

    await refresh(next).expect(401)
    await createClient(app, token).get('/auth/me', 401)
    expect(await getActions(owner)).toContain('session.token-reused')
  })

  it('no acepta tokens inventados ni pedidos de otros sitios', async () => {
    const { cookie } = await enter()

    await request(app.getHttpServer()).post('/api/auth/refresh').expect(401)
    await refresh('refresh_token=cualquiera.cosa').expect(401)
    await refresh(`refresh_token=${toValue(cookie).split('=')[1].split('.')[0]}.inventado`).expect(401)
    await refresh(cookie, 'https://otro-sitio.com').expect(403)
    await refresh(cookie).expect(200)
  })

  it('no guarda los tokens en la base, solo su hash', async () => {
    const { cookie } = await enter()
    const [id, secret] = toValue(cookie).split('=')[1].split('.')
    const session = await Session.findByPk(id, { rejectOnEmpty: true })

    expect(JSON.stringify(session)).not.toContain(secret)
  })

  it('rechaza las sesiones vencidas', async () => {
    const { cookie, token } = await enter()
    const id = toValue(cookie).split('=')[1].split('.')[0]
    await Session.update({ expiresAt: new Date(Date.now() - 1000) }, { where: { id } })

    await refresh(cookie).expect(401)
    await createClient(app, token).get('/auth/me', 401)
  })
})

describe('dispositivos', () => {
  it('cerrar sesión invalida también el token de acceso', async () => {
    const { cookie, token } = await enter()
    const response = await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Cookie', toValue(cookie))
      .expect(204)

    expect(toValue(getCookie(response))).toBe('refresh_token=')
    await createClient(app, token).get('/auth/me', 401)
  })

  it('lista las sesiones y permite cerrar una o todas las demás', async () => {
    const person = await createOwner(app)
    const phone = await login(app, person.email)
    const tablet = await login(app, person.email)
    const sessions = (await tablet.get('/auth/sessions')) as unknown as { id: string; isCurrent: boolean }[]
    expect(sessions).toHaveLength(3)
    expect(sessions.filter(({ isCurrent }) => isCurrent)).toHaveLength(1)
    expect(JSON.stringify(sessions)).not.toMatch(/hash/i)

    const [mine] = (await phone.get('/auth/sessions')) as unknown as { id: string; isCurrent: boolean }[]
    await owner.remove(`/auth/sessions/${mine.id}`, 404)

    const phoneSession = ((await phone.get('/auth/sessions')) as unknown as typeof sessions).find(s => s.isCurrent)!
    await tablet.remove(`/auth/sessions/${phoneSession.id}`)
    await phone.get('/auth/me', 401)

    await tablet.remove('/auth/sessions')
    await person.get('/auth/me', 401)
    expect(await tablet.get('/auth/sessions')).toHaveLength(1)
  })
})
