import { migrate } from '../database/migrator'
import { withDatabase } from './with-database'

void withDatabase(async sequelize => {
  const applied = await migrate(sequelize)
  console.log(applied.length ? `Migraciones aplicadas: ${applied.join(', ')}` : 'La base ya estaba al día.')
})
