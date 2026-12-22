import { BelongsTo, Column, DataType, DefaultScope, ForeignKey, Model, Scopes, Table } from 'sequelize-typescript'
import type { Relation } from '../../database/relation'
import { Role } from '../roles/role.model'

@DefaultScope(() => ({ attributes: { exclude: ['password'] } }))
@Scopes(() => ({ withPassword: {} }))
@Table
export class Users extends Model {
  declare id: number

  @Column(DataType.STRING)
  declare name: string

  @Column(DataType.STRING)
  declare lastName: string

  @Column(DataType.STRING)
  declare email: string

  @Column(DataType.STRING)
  declare phone: string | null

  /** Hash de bcrypt. Solo se lee con el scope `withPassword`. */
  @Column(DataType.STRING)
  declare password: string

  /** Dueño de un equipo. El resto de las personas son miembros. */
  @Column({ type: DataType.BOOLEAN, defaultValue: false })
  declare isAdmin: boolean

  /** Una cuenta inactiva no puede entrar. Si es la de quien administra, tampoco entra su equipo. */
  @Column({ type: DataType.BOOLEAN, defaultValue: true })
  declare isActive: boolean

  @ForeignKey(() => Role)
  @Column(DataType.INTEGER)
  declare roleId: number | null

  @BelongsTo(() => Role, 'roleId')
  declare role?: Relation<Role> | null

  /** Equipo al que pertenece un miembro. */
  @Column(DataType.INTEGER)
  declare createdByAdminId: number | null

  @BelongsTo(() => Users, { foreignKey: 'createdByAdminId', constraints: false })
  declare owner?: Relation<Users> | null

  @Column(DataType.DATE)
  declare lastLoginAt: Date | null

  get fullName() {
    return `${this.name} ${this.lastName}`.trim()
  }
}
