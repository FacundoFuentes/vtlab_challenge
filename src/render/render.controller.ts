import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  BadRequestException,
  ServiceUnavailableException,
  HttpException,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { RenderPdfDto } from '../dto/render-pdf.dto';
import { PdfService } from '../pdf/pdf.service';

@Controller('render')
export class RenderController {
  private readonly MAX_RENDER_TIME = 10000; // 10 seconds

  constructor(private readonly pdfService: PdfService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async render(@Body() dto: RenderPdfDto, @Res() res: Response) {
    const startTime = Date.now();

    try {
      // Check if service is too busy
      const queueSize = this.pdfService.getQueueSize();
      const running = this.pdfService.getRunning();
      
      if (queueSize > 50) { // Conservative threshold
        throw new HttpException(
          'Service temporarily unavailable - too many requests',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      // Render PDF with timeout
      const pdfBuffer = await Promise.race([
        this.pdfService.renderPdf(dto),
        this.createTimeoutPromise(),
      ]);

      // Set PDF content type
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Length': pdfBuffer.length,
      });

      // Send PDF
      res.send(pdfBuffer);

      const duration = Date.now() - startTime;
      console.log(`Request completed in ${duration}ms`);
    } catch (error) {
      const duration = Date.now() - startTime;
      
      if (error.status === 429) {
        throw error;
      }
      
      if (duration > this.MAX_RENDER_TIME) {
        throw new HttpException(
          'Render timeout exceeded',
          HttpStatus.REQUEST_TIMEOUT,
        );
      }
      
      throw new HttpException(
        'Internal server error during PDF rendering',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  private createTimeoutPromise(): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error('Rendering timeout'));
      }, this.MAX_RENDER_TIME);
    });
  }
}

