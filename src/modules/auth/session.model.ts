import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript'
import type { Relation } from '../../database/relation'
import { Users } from '../users/user.model'

/** Un dispositivo con la sesión iniciada. */
@Table
export class Session extends Model {
  @Column({ type: DataType.UUID, primaryKey: true, defaultValue: DataType.UUIDV4 })
  declare id: string

  @ForeignKey(() => Users)
  @Column(DataType.INTEGER)
  declare userId: number

  @BelongsTo(() => Users)
  declare user?: Relation<Users>

  @Column(DataType.TEXT)
  declare tokenHash: string

  /** Token anterior al último cambio. Si alguien lo presenta, hay una copia dando vueltas. */
  @Column(DataType.TEXT)
  declare previousTokenHash: string | null

  @Column(DataType.DATE)
  declare rotatedAt: Date

  @Column(DataType.BOOLEAN)
  declare remember: boolean

  @Column(DataType.TEXT)
  declare ip: string | null

  @Column(DataType.TEXT)
  declare userAgent: string | null

  @Column(DataType.DATE)
  declare expiresAt: Date
}
