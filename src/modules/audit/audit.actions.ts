export const AUDIT_ACTIONS = [
  'auth.registered',
  'auth.login',
  'auth.login-failed',
  'auth.password-changed',
  'session.revoked',
  'session.token-reused',
  'user.created',
  'user.updated',
  'user.enabled',
  'user.disabled',
  'user.password-reset',
  'user.deleted',
  'role.created',
  'role.updated',
  'role.deleted',
  'team.suspended',
  'team.restored'
] as const

export type AuditAction = (typeof AUDIT_ACTIONS)[number]
