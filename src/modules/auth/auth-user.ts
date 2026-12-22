import type { PermissionSlug } from '../access/access.catalog'

/** Persona autenticada, tal como queda disponible en cada pedido. */
export type AuthUser = {
  id: number
  name: string
  lastName: string
  email: string
  phone: string | null
  role: { id: number; name: string; slug: string; color: string | null } | null
  isAdmin: boolean
  /** Equipo cuyos datos puede ver. Coincide con el id de quien lo administra. */
  tenantId: number
  permissions: PermissionSlug[]
  sessionId: string
  ip: string | null
}
