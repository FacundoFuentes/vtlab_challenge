import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as puppeteer from 'puppeteer';
import { RenderPdfDto } from '../dto/render-pdf.dto';

@Injectable()
export class PdfService implements OnModuleDestroy, OnModuleInit {
  private readonly logger = new Logger(PdfService.name);
  private browser: puppeteer.Browser | null = null;
  private readonly maxConcurrency: number;
  private readonly queue: Array<() => Promise<any>> = [];
  private running = 0;

  constructor() {
    this.maxConcurrency = parseInt(process.env.WORKERS || '10', 10);
    this.logger.log(`Initialized with maxConcurrency: ${this.maxConcurrency}`);
  }

  async onModuleInit(): Promise<void> {
    await this.initializeBrowser();
  }

  async onModuleDestroy(): Promise<void> {
    await this.closeBrowser();
  }

  private async initializeBrowser(): Promise<void> {
    try {
      this.browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--disable-extensions',
        ],
      });
      this.logger.log('Browser initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize browser', error);
      throw error;
    }
  }

  private async closeBrowser(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.logger.log('Browser closed');
    }
  }

  async renderPdf(dto: RenderPdfDto): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      const enqueue = () => {
        this.queue.push(async () => {
          try {
            const result = await this.executeRender(dto);
            resolve(result);
          } catch (error) {
            reject(error);
          } finally {
            this.running--;
            this.processQueue();
          }
        });
        this.processQueue();
      };

      // Check queue size limit
      const queueSize = parseInt(process.env.QUEUE_SIZE || '100', 10);
      if (this.queue.length >= queueSize) {
        this.logger.warn('Queue is full, rejecting request');
        reject(new Error('Queue full - too many requests'));
      } else {
        enqueue();
      }
    });
  }

  private processQueue(): void {
    while (this.running < this.maxConcurrency && this.queue.length > 0) {
      const task = this.queue.shift();
      if (task) {
        this.running++;
        task();
      }
    }
  }

  private async executeRender(dto: RenderPdfDto): Promise<Buffer> {
    const startTime = Date.now();
    const requestId = Math.random().toString(36).substring(7);
    
    this.logger.log(`[${requestId}] Starting PDF render (v${dto.pdfVersion})`);

    if (!this.browser) {
      throw new Error('Browser not initialized');
    }

    const page = await this.browser.newPage();

    try {
      // Set content with timeout
      await page.setContent(dto.html, {
        waitUntil: 'networkidle0',
        timeout: 10000,
      });

      // Generate PDF with correct version
      const pdfBuffer = await page.pdf({
        format: dto.pageSize as any,
        landscape: dto.orientation === 'landscape',
        printBackground: true,
        preferCSSPageSize: false,
        // Set PDF version
        tagged: false,
      });

      // Ensure we have a Buffer and patch PDF version header
      const buffer = pdfBuffer instanceof Buffer ? pdfBuffer : Buffer.from(pdfBuffer);
      const pdfWithVersion = this.setPdfVersion(buffer, dto.pdfVersion);

      const duration = Date.now() - startTime;
      this.logger.log(`[${requestId}] PDF rendered successfully in ${duration}ms`);

      return pdfWithVersion;
    } catch (error) {
      this.logger.error(`[${requestId}] Error rendering PDF: ${error.message}`);
      throw error;
    } finally {
      await page.close();
    }
  }

  private setPdfVersion(pdfBuffer: Buffer, version: string): Buffer {
    const pdfString = pdfBuffer.toString('binary');
    const header = `%PDF-${version}`;
    
    // Find the PDF version header and replace it if needed
    const headerRegex = /%PDF-[\d.]+/;
    let updatedPdf = pdfString.replace(headerRegex, header);
    
    // Convert back to buffer
    return Buffer.from(updatedPdf, 'binary');
  }

  getQueueSize(): number {
    return this.queue.length;
  }

  getRunning(): number {
    return this.running;
  }
}

