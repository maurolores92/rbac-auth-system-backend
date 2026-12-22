import { Column, DataType, HasMany, Model, Table } from 'sequelize-typescript'
import type { Relation } from '../../database/relation'
import { Users } from '../users/user.model'

@Table
export class Role extends Model {
  declare id: number

  @Column(DataType.STRING)
  declare name: string

  @Column(DataType.STRING)
  declare slug: string

  @Column(DataType.STRING)
  declare color: string | null

  /** `null` en los roles globales; en los personalizados, el equipo que lo creó. */
  @Column(DataType.INTEGER)
  declare userId: number | null

  @Column({ type: DataType.ARRAY(DataType.TEXT), defaultValue: [] })
  declare permissions: string[]

  @HasMany(() => Users, 'roleId')
  declare members?: Relation<Users[]>
}
