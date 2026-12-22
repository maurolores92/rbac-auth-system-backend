import { SUPERADMIN_ROLE } from '../modules/access/access.catalog'
import { Role } from '../modules/roles/role.model'
import { Users } from '../modules/users/user.model'
import { withDatabase } from './with-database'

/** Da acceso a todos los equipos. Solo se puede hacer desde el servidor, nunca por la API. */
void withDatabase(async () => {
  const email = process.argv[2]?.trim().toLowerCase()
  if (!email) throw new Error('Uso: npm run user:superadmin -- persona@ejemplo.com')
  const user = await Users.findOne({ where: { email } })
  if (!user) throw new Error(`No hay ninguna cuenta con el email ${email}`)
  if (!user.isAdmin) throw new Error('Tiene que ser una cuenta registrada, no un miembro de otro equipo')

  const role = await Role.findOne({ where: { slug: SUPERADMIN_ROLE, userId: null }, rejectOnEmpty: true })
  await user.update({ roleId: role.id })
  console.log(`${email} ahora es superadmin.`)
})
