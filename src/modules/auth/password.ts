import { compare, hash } from 'bcrypt'

const ROUNDS = 10
/** Hash de una contraseña inexistente, para que un email desconocido tarde lo mismo que uno registrado. */
const UNKNOWN_USER_HASH = hash('usuario-inexistente', ROUNDS)

export const hashPassword = (password: string) => hash(password, ROUNDS)

export const verifyPassword = async (password: string, passwordHash?: string) => {
  const matches = await compare(password, passwordHash ?? (await UNKNOWN_USER_HASH))

  return matches && passwordHash !== undefined
}
