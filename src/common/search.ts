import { cast, col, fn, Op, where, type WhereOptions } from 'sequelize'

/** Patrón de búsqueda literal: `%` y `_` dejan de ser comodines. */
const toLikePattern = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`

/**
 * Busca un texto sin distinguir mayúsculas ni acentos: "jose" encuentra a "José".
 * Cada campo puede unir varias columnas, para buscar por nombre y apellido.
 */
export const matchesText = (text: string, ...fields: string[][]): WhereOptions => ({
  [Op.or]: fields.map(columns =>
    where(fn('search_text', fn('concat_ws', ' ', ...columns.map(col))), {
      [Op.like]: fn('search_text', cast(toLikePattern(text), 'text'))
    })
  )
})
