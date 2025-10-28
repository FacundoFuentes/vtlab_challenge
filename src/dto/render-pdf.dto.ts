import { IsString, IsOptional, IsEnum, IsIn, MaxLength } from 'class-validator';

export class RenderPdfDto {
  @IsString()
  @MaxLength(1024 * 1024, { message: 'HTML size exceeds 1024 KB limit' })
  html: string;

  @IsOptional()
  @IsString()
  pageSize?: string = 'A4';

  @IsOptional()
  @IsEnum(['portrait', 'landscape'])
  orientation?: 'portrait' | 'landscape' = 'portrait';

  @IsOptional()
  @IsIn([0, 90, 180, 270])
  rotation?: number = 0;

  @IsString()
  @IsEnum(['1.4', '1.5', '1.6', '1.7'])
  pdfVersion: '1.4' | '1.5' | '1.6' | '1.7';
}

