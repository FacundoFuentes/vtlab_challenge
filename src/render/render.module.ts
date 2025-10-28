import { Module } from '@nestjs/common';
import { RenderController } from './render.controller';
import { PdfModule } from '../pdf/pdf.module';

@Module({
  imports: [PdfModule],
  controllers: [RenderController],
})
export class RenderModule {}

