import { randomBytes } from 'node:crypto'
import { hashPassword } from '../modules/auth/password'
import { Session } from '../modules/auth/session.model'
import { Users } from '../modules/users/user.model'
import { withDatabase } from './with-database'

/** Cambia la contraseña de una cuenta por una al azar y cierra sus sesiones. */
void withDatabase(async () => {
  const email = process.argv[2]?.trim().toLowerCase()
  if (!email) throw new Error('Uso: npm run user:password -- persona@ejemplo.com')
  const user = await Users.findOne({ where: { email } })
  if (!user) throw new Error(`No hay ninguna cuenta con el email ${email}`)

  const password = randomBytes(15).toString('base64url')
  await user.update({ password: await hashPassword(password) })
  await Session.destroy({ where: { userId: user.id } })
  console.log(`Contraseña nueva de ${email}: ${password}`)
})
