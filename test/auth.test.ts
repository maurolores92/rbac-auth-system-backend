import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Users } from '../src/modules/users/user.model'
import {
  createApp,
  createClient,
  createMember,
  createOwner,
  getActions,
  login,
  newUser,
  PASSWORD,
  uniqueEmail
} from './helpers'

let app: NestExpressApplication
beforeAll(async () => void (app = await createApp()))
afterAll(() => app.close())

describe('ingreso', () => {
  it('registra, inicia sesión y devuelve los permisos sin exponer la contraseña', async () => {
    const owner = await createOwner(app)
    const { user } = await login(app, owner.email)

    expect(user).toEqual(await owner.get('/auth/me'))
    expect(user).toMatchObject({ role: { slug: 'admin' }, isAdmin: true, tenantId: owner.id })
    expect(user.permissions).toContain('edit-roles')
    expect(user.permissions).not.toContain('view-teams')
    expect(JSON.stringify(user)).not.toMatch(/"password"|sessionId/)
  })

  it('no distingue mayúsculas ni espacios en el email', async () => {
    const { email } = await createOwner(app)

    await login(app, ` ${email.toUpperCase()} `)
  })

  it('responde lo mismo si falla el email o la contraseña', async () => {
    const { email } = await createOwner(app)
    const anonymous = createClient(app)
    const wrongPassword = await anonymous.post('/auth/login', { email, password: 'otra-clave' }, 401)
    const unknownEmail = await anonymous.post('/auth/login', { email: uniqueEmail(), password: 'otra-clave' }, 401)

    expect(wrongPassword).toEqual(unknownEmail)
  })

  it('no permite dos cuentas con el mismo email, ni siquiera a la vez', async () => {
    const input = newUser()
    const results = await Promise.allSettled([1, 2, 3].map(() => createClient(app).post('/auth/register', input)))

    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1)
    for (const result of results) if (result.status === 'rejected') expect(String(result.reason)).toContain('409')
  })

  it('no acepta que alguien elija su rol al registrarse', async () => {
    await createClient(app).post('/auth/register', newUser({ roleId: 1 }), 400)
    await createClient(app).post('/auth/register', newUser({ isAdmin: true }), 400)
  })

  it('rechaza contraseñas cortas', async () => {
    await createClient(app).post('/auth/register', newUser({ password: 'corta' }), 400)
  })

  it('pide sesión en todos los endpoints salvo los públicos', async () => {
    const anonymous = createClient(app)
    const paths = ['/auth/me', '/auth/sessions', '/users', '/roles', '/permissions', '/audit', '/teams', '/dashboard']
    for (const path of paths) await anonymous.get(path, 401)
    await createClient(app, 'token.inventado.x').get('/users', 401)

    expect(await anonymous.get('/health')).toEqual({ status: 'ok' })
  })
})

describe('cuentas inactivas', () => {
  it('deja afuera en el momento a quien se desactiva', async () => {
    const owner = await createOwner(app)
    const member = await createMember(app, owner, ['view-users'])
    await owner.put(`/users/${member.id}/active`, { isActive: false })

    await member.get('/users', 401)
    const response = await createClient(app).post('/auth/login', { email: member.email, password: PASSWORD }, 401)
    expect(response.message).toContain('desactivada')
    // Con una contraseña incorrecta no se revela el estado de la cuenta.
    const wrong = await createClient(app).post('/auth/login', { email: member.email, password: 'otra-clave' }, 401)
    expect(wrong.message).not.toContain('desactivada')

    await owner.put(`/users/${member.id}/active`, { isActive: true })
    await login(app, member.email)
  })

  it('suspender a quien administra suspende a su equipo', async () => {
    const owner = await createOwner(app)
    const member = await createMember(app, owner, ['view-users'])
    await Users.update({ isActive: false }, { where: { id: owner.id } })

    await member.get('/users', 401)
    await createClient(app).post('/auth/login', { email: member.email, password: PASSWORD }, 401)
  })
})

describe('contraseña', () => {
  it('se cambia con la actual y cierra las demás sesiones', async () => {
    const current = await createOwner(app)
    const other = await login(app, current.email)
    const change = (currentPassword: string, status: number) =>
      current.put('/auth/password', { currentPassword, newPassword: 'clave-nueva' }, status)
    await change('incorrecta', 400)
    await change(PASSWORD, 204)

    await current.get('/auth/me')
    await other.get('/auth/me', 401)
    await login(app, current.email, 'clave-nueva')
    expect(await getActions(current)).toContain('auth.password-changed')
  })
})
