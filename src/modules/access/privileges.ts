import { ForbiddenException } from '@nestjs/common'
import type { AuthUser } from '../auth/auth-user'
import { isPermission, type PermissionSlug } from './access.catalog'

/** Ignora permisos que ya no existen en el catálogo pero quedaron guardados en un rol. */
export const toKnownPermissions = (slugs: readonly string[]) => slugs.filter(isPermission)

export const hasPermission = (user: Pick<AuthUser, 'permissions'>, slug: PermissionSlug) =>
  user.permissions.includes(slug)

/**
 * Nadie puede dar, quitar ni administrar permisos que no tiene. Sin este control, alguien que
 * gestiona usuarios podría tomar la cuenta de una persona con más acceso y usarla como propia.
 */
export const assertCovers = (user: AuthUser, permissions: readonly string[], message: string) => {
  if (!toKnownPermissions(permissions).every(slug => hasPermission(user, slug))) throw new ForbiddenException(message)
}
