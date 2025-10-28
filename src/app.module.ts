import { Module } from '@nestjs/common';
import { RenderModule } from './render/render.module';

@Module({
  imports: [RenderModule],
})
export class AppModule {}
