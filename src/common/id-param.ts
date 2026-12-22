import { BadRequestException, Param, type PipeTransform } from '@nestjs/common'

const MAX_ID = 2 ** 31 - 1

class ParseIdPipe implements PipeTransform<string, number> {
  transform(value: string) {
    const id = Number(value)
    if (!/^\d+$/.test(value) || id < 1 || id > MAX_ID) throw new BadRequestException('El identificador no es válido')

    return id
  }
}

/** Identificador numérico de la ruta, ya validado. */
export const IdParam = (name = 'id') => Param(name, ParseIdPipe)
