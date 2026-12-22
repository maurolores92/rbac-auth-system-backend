import { AuditLog } from '../modules/audit/audit-log.model'
import { Session } from '../modules/auth/session.model'
import { Role } from '../modules/roles/role.model'
import { Users } from '../modules/users/user.model'

export const MODELS = [Users, Role, Session, AuditLog]
