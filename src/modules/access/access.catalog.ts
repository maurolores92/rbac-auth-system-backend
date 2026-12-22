/** Única fuente de los permisos: de acá salen los tipos, la pantalla de roles y lo que exige cada endpoint. */
export const PERMISSIONS = {
  'view-dashboard': { name: 'Ver panel', group: 'Panel' },

  'view-users': { name: 'Ver usuarios', group: 'Usuarios' },
  'create-users': { name: 'Crear usuarios', group: 'Usuarios' },
  'edit-users': { name: 'Editar usuarios', group: 'Usuarios' },
  'disable-users': { name: 'Activar y desactivar usuarios', group: 'Usuarios' },
  'reset-passwords': { name: 'Restablecer contraseñas', group: 'Usuarios' },
  'delete-users': { name: 'Eliminar usuarios', group: 'Usuarios' },

  'view-roles': { name: 'Ver roles', group: 'Roles' },
  'create-roles': { name: 'Crear roles', group: 'Roles' },
  'edit-roles': { name: 'Editar roles y sus permisos', group: 'Roles' },
  'delete-roles': { name: 'Eliminar roles', group: 'Roles' },

  'view-audit': { name: 'Ver auditoría', group: 'Seguridad' },

  'view-teams': { name: 'Ver todos los equipos', group: 'Plataforma' },
  'manage-teams': { name: 'Suspender equipos', group: 'Plataforma' }
} satisfies Record<string, { name: string; group: string }>

export type PermissionSlug = keyof typeof PERMISSIONS

export const PERMISSION_SLUGS = Object.keys(PERMISSIONS) as PermissionSlug[]

export const isPermission = (slug: string): slug is PermissionSlug => slug in PERMISSIONS

export const SUPERADMIN_ROLE = 'superadmin'
export const OWNER_ROLE = 'admin'
export const MEMBER_ROLE = 'usuario'

/** Los de plataforma son solo para superadmin. */
export const isTeamPermission = (slug: PermissionSlug) => PERMISSIONS[slug].group !== 'Plataforma'

type GlobalRole = { slug: string; name: string; color: string; permissions: PermissionSlug[] }

/** Roles compartidos por todos los equipos. Nadie los modifica desde la API. */
export const GLOBAL_ROLES: GlobalRole[] = [
  { slug: SUPERADMIN_ROLE, name: 'Superadmin', color: '#EA5455', permissions: PERMISSION_SLUGS },
  { slug: OWNER_ROLE, name: 'Admin', color: '#7367F0', permissions: PERMISSION_SLUGS.filter(isTeamPermission) },
  { slug: MEMBER_ROLE, name: 'Usuario', color: '#1E9E5A', permissions: ['view-dashboard', 'view-users', 'view-roles'] }
]
