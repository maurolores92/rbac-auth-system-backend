import { Op, type WhereOptions } from 'sequelize'

/** Quien administra el equipo y sus miembros. Un miembro con cuenta propia de administrador es otro equipo. */
export const inTeam = (tenantId: number): WhereOptions => ({
  [Op.or]: [{ id: tenantId }, { createdByAdminId: tenantId, isAdmin: false }]
})
