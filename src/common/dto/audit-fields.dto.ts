import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class AuditCreateFieldsDto {
  @ApiPropertyOptional({ default: 1, minimum: 0, maximum: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1)
  isActive?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  createdBy?: number;
}

export class AuditUpdateFieldsDto {
  @ApiPropertyOptional({ minimum: 0, maximum: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1)
  isActive?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  modifiedBy?: number;
}
