import type { NestExpressApplication } from '@nestjs/platform-express'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/configure-app'
import type { PermissionSlug } from '../src/modules/access/access.catalog'

export type Body = Record<string, any>
type Method = 'get' | 'post' | 'put' | 'delete'

export const PASSWORD = 'clave-segura'

let sequence = 0
export const uniqueEmail = () => `persona-${process.pid}-${Date.now()}-${++sequence}@prueba.test`

export const createApp = async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile()
  const app = module.createNestApplication<NestExpressApplication>({ logger: ['fatal'] })
  configureApp(app)
  await app.listen(0)

  return app
}

/** Cliente de la API. Falla si la respuesta no tiene el estado esperado. */
export const createClient = (app: NestExpressApplication, token?: string) => {
  const send = async (method: Method, path: string, body: Body | undefined, status: number) => {
    const call = request(app.getHttpServer())[method](`/api${path}`)
    if (token) void call.set('Authorization', `Bearer ${token}`)
    const response = await call.send(body)
    if (response.status !== status) {
      throw new Error(`${method} ${path}: ${response.status} en lugar de ${status} — ${response.text}`)
    }

    return response.body as Body
  }

  return {
    get: (path: string, status = 200) => send('get', path, undefined, status),
    post: (path: string, body: Body, status = 201) => send('post', path, body, status),
    put: (path: string, body: Body = {}, status = 200) => send('put', path, body, status),
    remove: (path: string, status = 204) => send('delete', path, undefined, status)
  }
}

export type TestSession = ReturnType<typeof createClient> & { id: number; user: Body; email: string }

const startSession = async (app: NestExpressApplication, path: string, body: Body, status: number) => {
  const { accessToken, user } = await createClient(app).post(path, body, status)

  return { ...createClient(app, accessToken as string), id: user.id as number, user, email: body.email as string }
}

export const login = (app: NestExpressApplication, email: string, password = PASSWORD): Promise<TestSession> =>
  startSession(app, '/auth/login', { email, password }, 200)

export const newUser = (extra: Body = {}) => ({
  name: 'Ana',
  lastName: 'Paz',
  email: uniqueEmail(),
  password: PASSWORD,
  ...extra
})

/** Registra a alguien, que queda como dueño de un equipo nuevo. */
export const createOwner = (app: NestExpressApplication): Promise<TestSession> =>
  startSession(app, '/auth/register', newUser({ name: 'Dueña' }), 201)

export const createRole = async (owner: TestSession, permissions: PermissionSlug[]) =>
  (await owner.post('/roles', { name: `Rol ${++sequence}`, color: '#7367F0', permissions })).id as number

/** Suma a alguien al equipo con un rol nuevo que tiene esos permisos, e inicia su sesión. */
export const createMember = async (app: NestExpressApplication, owner: TestSession, permissions: PermissionSlug[]) => {
  const input = newUser({ name: 'Miembro', roleId: await createRole(owner, permissions) })
  await owner.post('/users', input)

  return login(app, input.email)
}

/** Acciones registradas en la auditoría del equipo, de la más nueva a la más vieja. */
export const getActions = async (owner: TestSession) =>
  ((await owner.get('/audit?pageSize=100')).items as { action: string }[]).map(({ action }) => action)
