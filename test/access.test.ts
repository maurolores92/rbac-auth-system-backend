import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PERMISSION_SLUGS } from '../src/modules/access/access.catalog'
import { Role } from '../src/modules/roles/role.model'
import { Users } from '../src/modules/users/user.model'
import {
  createApp,
  createMember,
  createOwner,
  createRole,
  getActions,
  login,
  newUser,
  type Body,
  type TestSession
} from './helpers'

let app: NestExpressApplication
let owner: TestSession
beforeAll(async () => void (app = await createApp()))
afterAll(() => app.close())
beforeEach(async () => void (owner = await createOwner(app)))

const getGlobalRole = (slug: string) => Role.findOne({ where: { slug, userId: null }, rejectOnEmpty: true })
const list = async (session: TestSession, path: string) => (await session.get(path)) as unknown as Body[]

describe('aislamiento entre equipos', () => {
  it('no deja ver ni tocar nada de otro equipo', async () => {
    const member = await createMember(app, owner, ['view-users'])
    const roleId = await createRole(owner, [])
    const stranger = await createOwner(app)

    await stranger.put(`/users/${member.id}`, { name: 'X' }, 404)
    await stranger.put(`/users/${member.id}/active`, { isActive: false }, 404)
    await stranger.put(`/users/${member.id}/password`, { password: 'clave-ajena' }, 404)
    await stranger.remove(`/users/${member.id}`, 404)
    await stranger.put(`/roles/${roleId}`, { name: 'X' }, 404)
    await stranger.remove(`/roles/${roleId}`, 404)
    await stranger.post('/users', newUser({ roleId }), 404)

    expect(await stranger.get('/users')).toMatchObject({ total: 1 })
    expect((await list(stranger, '/roles')).every(({ isGlobal }) => isGlobal as boolean)).toBe(true)
    expect(await getActions(stranger)).toEqual(['auth.registered'])
  })
})

describe('permisos', () => {
  it('exige en la API el permiso de cada acción', async () => {
    const reader = await createMember(app, owner, ['view-users'])
    const other = (await owner.post('/users', newUser())).id as number
    const roleId = await createRole(owner, [])

    await reader.get('/users')
    await reader.get('/dashboard', 403)
    await reader.get('/audit', 403)
    await reader.get('/teams', 403)
    await reader.get('/permissions', 403)
    await reader.post('/users', newUser(), 403)
    await reader.put(`/users/${other}`, { name: 'X' }, 403)
    await reader.put(`/users/${other}/active`, { isActive: false }, 403)
    await reader.put(`/users/${other}/password`, { password: 'clave-nueva' }, 403)
    await reader.remove(`/users/${other}`, 403)
    await reader.post('/roles', { name: 'X', color: '#000000', permissions: [] }, 403)
    await reader.put(`/roles/${roleId}`, { name: 'X' }, 403)
    await reader.remove(`/roles/${roleId}`, 403)
  })

  it('aplica en el momento los cambios de un rol', async () => {
    const member = await createMember(app, owner, ['view-users'])
    const roleId = (member.user.role as { id: number }).id
    await owner.put(`/roles/${roleId}`, { permissions: ['view-roles'] })

    await member.get('/users', 403)
    await member.get('/roles')
  })

  it('quien no tiene rol puede entrar pero no tiene permisos', async () => {
    const input = newUser()
    await owner.post('/users', input)
    const member = await login(app, input.email)

    expect(member.user).toMatchObject({ role: null, permissions: [] })
    await member.get('/users', 403)
  })
})

describe('escalada de privilegios', () => {
  const MANAGER = [
    'view-users',
    'create-users',
    'edit-users',
    'disable-users',
    'reset-passwords',
    'delete-users',
    'view-roles',
    'create-roles',
    'edit-roles',
    'delete-roles'
  ] as const

  it('nadie otorga permisos que no tiene', async () => {
    const manager = await createMember(app, owner, [...MANAGER])
    const role = { name: 'Trampa', color: '#000000', permissions: ['view-audit'] }
    await manager.post('/roles', role, 403)
    const powerful = await createRole(owner, ['view-audit'])
    await manager.post('/users', newUser({ roleId: powerful }), 403)

    const own = await createRole(manager, ['view-users'])
    await manager.put(`/roles/${own}`, { permissions: ['view-users', 'view-audit'] }, 403)
    const catalog = await list(manager, '/permissions')
    const grantable = catalog.filter(permission => permission.grantable).map(({ slug }) => slug as string)
    expect(grantable.sort()).toEqual([...MANAGER].sort())
    // Los permisos de la plataforma ni siquiera se listan.
    expect(catalog.map(({ group }) => group as string)).not.toContain('Plataforma')
  })

  it('nadie modifica una cuenta ni un rol con más permisos que los suyos', async () => {
    const manager = await createMember(app, owner, [...MANAGER])
    const auditor = await createMember(app, owner, ['view-audit'])
    const roleId = (auditor.user.role as { id: number }).id

    // Cambiar el email o la contraseña alcanzaría para entrar con esa cuenta.
    await manager.put(`/users/${auditor.id}`, { email: 'x@prueba.test' }, 403)
    await manager.put(`/users/${auditor.id}/password`, { password: 'clave-nueva' }, 403)
    await manager.put(`/users/${auditor.id}/active`, { isActive: false }, 403)
    await manager.remove(`/users/${auditor.id}`, 403)
    await manager.put(`/roles/${roleId}`, { permissions: [] }, 403)
    await manager.remove(`/roles/${roleId}`, 403)
  })

  it('nadie cambia su propio rol', async () => {
    const manager = await createMember(app, owner, [...MANAGER])
    const roleId = await createRole(owner, ['view-users'])

    await manager.put(`/users/${manager.id}`, { roleId }, 400)
    await manager.put(`/roles/${(manager.user.role as { id: number }).id}`, { name: 'Otro' }, 400)
    await manager.put(`/users/${manager.id}`, { name: 'Mi nombre' })
  })

  it('nadie toca a quien administra el equipo', async () => {
    const manager = await createMember(app, owner, [...MANAGER])

    await manager.put(`/users/${owner.id}`, { email: 'x@prueba.test' }, 400)
    await manager.put(`/users/${owner.id}/password`, { password: 'clave-nueva' }, 400)
    await manager.remove(`/users/${owner.id}`, 400)
    await owner.remove(`/users/${owner.id}`, 400)
    await owner.put(`/users/${owner.id}/active`, { isActive: false }, 400)
  })

  it('los roles globales no se asignan ni se modifican', async () => {
    for (const slug of ['superadmin', 'admin']) {
      const role = await getGlobalRole(slug)
      await owner.post('/users', newUser({ roleId: role.id }), 404)
      await owner.put(`/roles/${role.id}`, { name: 'X' }, 404)
      await owner.post('/roles', { name: slug, color: '#000000', permissions: [] }, 409)
    }
    await owner.post('/roles', { name: 'Plataforma', color: '#000000', permissions: ['view-teams'] }, 403)
  })
})

describe('usuarios', () => {
  it('busca, filtra y pagina', async () => {
    const roleId = await createRole(owner, [])
    await owner.post('/users', newUser({ name: 'José', lastName: 'Núñez', roleId }))
    await owner.post('/users', newUser({ name: 'Cien%', lastName: 'Raro' }))
    const inactive = (await owner.post('/users', newUser({ name: 'Zoe' }))).id as number
    await owner.put(`/users/${inactive}/active`, { isActive: false })
    const names = async (query: string) =>
      ((await owner.get(`/users?${query}`)).items as { name: string }[]).map(({ name }) => name)

    expect(await names('')).toEqual(['Dueña', 'Cien%', 'José', 'Zoe'])
    for (const search of ['josé nú', 'JOSE NUNEZ', 'ñez']) {
      expect(await names(`search=${encodeURIComponent(search)}`)).toEqual(['José'])
    }
    expect(await names('search=%25')).toEqual(['Cien%'])
    expect(await names(`roleId=${roleId}`)).toEqual(['José'])
    expect(await names('isActive=false')).toEqual(['Zoe'])
    expect(await names('page=1&pageSize=3')).toEqual(['Zoe'])
    expect(await owner.get('/users?pageSize=1')).toMatchObject({ total: 4 })
    await owner.get('/users?pageSize=1000', 400)
    await owner.get('/users?isActive=quizas', 400)
  })

  it('nunca devuelve la contraseña', async () => {
    const created = await owner.post('/users', newUser())

    expect(JSON.stringify([created, await owner.get('/users')])).not.toContain('password')
  })

  it('restablecer la contraseña cierra las sesiones de la persona', async () => {
    const member = await createMember(app, owner, ['view-users'])
    await owner.put(`/users/${member.id}/password`, { password: 'clave-nueva' }, 204)

    await member.get('/users', 401)
    await login(app, member.email, 'clave-nueva')
  })

  it('no acepta un email repetido', async () => {
    const member = (await owner.post('/users', newUser())).id as number

    await owner.post('/users', newUser({ email: owner.email }), 409)
    await owner.put(`/users/${member}`, { email: owner.email }, 409)
  })
})

describe('roles', () => {
  it('cuenta a las personas y no se elimina mientras alguien lo tenga', async () => {
    const roleId = await createRole(owner, ['view-users'])
    const member = (await owner.post('/users', newUser({ roleId }))).id as number
    expect((await list(owner, '/roles')).find(({ id }) => id === roleId)).toMatchObject({ members: 1 })
    await owner.remove(`/roles/${roleId}`, 409)

    await owner.put(`/users/${member}`, { roleId: null })
    await owner.remove(`/roles/${roleId}`)
  })

  it('no permite nombres equivalentes ni permisos inventados', async () => {
    const role = { name: 'Atención', color: '#000000', permissions: [] }
    await owner.post('/roles', role)

    await owner.post('/roles', { ...role, name: 'ATENCION' }, 409)
    await owner.post('/roles', { ...role, name: '¡!' }, 400)
    await owner.post('/roles', { ...role, name: 'Otro', permissions: ['inventado'] }, 400)
  })
})

describe('auditoría', () => {
  it('registra quién hizo qué, con el detalle del cambio', async () => {
    const roleId = await createRole(owner, ['view-users'])
    await owner.put(`/roles/${roleId}`, { name: 'Lectura', permissions: ['view-roles'] })
    const member = (await owner.post('/users', newUser({ name: 'Eva', roleId }))).id as number
    await owner.put(`/users/${member}`, { name: 'Eva' })
    await owner.remove(`/users/${member}`)
    const { items } = await owner.get('/audit?pageSize=5')

    expect(items).toMatchObject([
      { action: 'user.deleted', actorName: 'Dueña Paz', target: 'Eva Paz' },
      { action: 'user.created', target: 'Eva Paz', details: { role: 'Lectura' } },
      { action: 'role.updated', details: { added: ['view-roles'], removed: ['view-users'] } },
      { action: 'role.created' },
      { action: 'auth.registered' }
    ])
    expect(await owner.get('/audit?action=user.deleted')).toMatchObject({ total: 1 })
    expect(await owner.get('/audit?search=eva')).toMatchObject({ total: 2 })
    await owner.get('/audit?action=inventada', 400)
  })

  it('conserva el registro de quien ya no está', async () => {
    const member = await createMember(app, owner, ['view-roles', 'create-roles'])
    await member.post('/roles', { name: 'Suyo', color: '#000000', permissions: [] })
    await owner.remove(`/users/${member.id}`)
    const { items } = await owner.get('/audit?search=miembro&action=role.created')

    expect(items).toMatchObject([{ actorId: null, actorName: 'Miembro Paz', target: 'Suyo' }])
  })

  it('resume los accesos en el panel', async () => {
    await createMember(app, owner, [])

    expect(await owner.get('/dashboard')).toEqual({
      users: 2,
      activeUsers: 2,
      customRoles: 1,
      sessions: 2,
      failedLogins: 0
    })
  })
})

describe('superadmin', () => {
  it('ve todos los equipos y puede suspender uno completo', async () => {
    const member = await createMember(app, owner, ['view-users'])
    const admin = await createOwner(app)
    await admin.get('/teams', 403)
    await Users.update({ roleId: (await getGlobalRole('superadmin')).id }, { where: { id: admin.id } })

    expect((await admin.get('/auth/me')).permissions).toEqual(PERMISSION_SLUGS)
    const { items } = await admin.get(`/teams?search=${encodeURIComponent(owner.email)}`)
    expect(items).toMatchObject([{ id: owner.id, email: owner.email, members: 2, isActive: true }])

    await admin.put(`/teams/${owner.id}/active`, { isActive: false }, 204)
    await owner.get('/users', 401)
    await member.get('/users', 401)
    await admin.put(`/teams/${owner.id}/active`, { isActive: true }, 204)
    await member.get('/users')

    await admin.put(`/teams/${admin.id}/active`, { isActive: false }, 400)
    await admin.put(`/teams/${member.id}/active`, { isActive: false }, 404)
  })
})
