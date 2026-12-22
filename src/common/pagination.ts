import { Type } from 'class-transformer'
import { IsInt, IsOptional, Max, Min } from 'class-validator'

export class PageDto {
  /** Número de página, desde 0. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000)
  page: number = 0

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = 10
}

export type Page<T> = { items: T[]; total: number }

export const toPageOptions = ({ page, pageSize }: PageDto) => ({ limit: pageSize, offset: page * pageSize })
