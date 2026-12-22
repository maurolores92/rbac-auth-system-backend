import { Column, DataType, Model, Table } from 'sequelize-typescript'

@Table({ updatedAt: false })
export class AuditLog extends Model {
  declare id: string

  @Column(DataType.INTEGER)
  declare tenantId: number

  @Column(DataType.INTEGER)
  declare actorId: number | null

  @Column(DataType.TEXT)
  declare actorName: string

  @Column(DataType.TEXT)
  declare action: string

  /** Nombre de la persona, el rol o el equipo afectado. */
  @Column(DataType.TEXT)
  declare target: string | null

  @Column(DataType.JSONB)
  declare details: Record<string, unknown> | null

  @Column(DataType.TEXT)
  declare ip: string | null
}
