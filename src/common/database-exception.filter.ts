import { ConflictException, Catch, type ArgumentsHost } from '@nestjs/common'
import { BaseExceptionFilter } from '@nestjs/core'
import { UniqueConstraintError } from 'sequelize'

/** Dos pedidos simultáneos pueden pasar la validación previa; la base tiene la última palabra. */
@Catch(UniqueConstraintError)
export class DatabaseExceptionFilter extends BaseExceptionFilter {
  catch(_exception: UniqueConstraintError, host: ArgumentsHost) {
    super.catch(new ConflictException('Ya existe un registro con esos datos'), host)
  }
}
