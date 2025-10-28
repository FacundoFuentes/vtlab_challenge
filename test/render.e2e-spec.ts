import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('RenderController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    // Give Puppeteer time to close browser connections
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  describe('POST /render', () => {
    it('should generate PDF with correct version header (1.7)', async () => {
      const testHtml = '<html><head><title>Test</title></head><body><h1>Hello World</h1></body></html>';
      
      const response = await request(app.getHttpServer())
        .post('/render')
        .send({
          html: testHtml,
          pdfVersion: '1.7',
        })
        .expect(200)
        .expect('Content-Type', /application\/pdf/);

      const pdfBuffer = response.body;
      
      // Check that the PDF starts with the correct version
      const pdfString = pdfBuffer.toString('binary');
      expect(pdfString).toMatch(/^%PDF-1\.7/);
    });

    it('should generate PDF with version 1.4', async () => {
      const testHtml = '<html><body><p>Version 1.4</p></body></html>';
      
      const response = await request(app.getHttpServer())
        .post('/render')
        .send({
          html: testHtml,
          pdfVersion: '1.4',
        })
        .expect(200);

      const pdfBuffer = response.body;
      const pdfString = pdfBuffer.toString('binary');
      expect(pdfString).toMatch(/^%PDF-1\.4/);
    });

    it('should accept all parameters', async () => {
      const testHtml = '<html><body><p>Full params test</p></body></html>';
      
      const response = await request(app.getHttpServer())
        .post('/render')
        .send({
          html: testHtml,
          pageSize: 'A4',
          orientation: 'landscape',
          rotation: 90,
          pdfVersion: '1.5',
        })
        .expect(200);

      expect(response.body).toBeInstanceOf(Buffer);
    });

    it('should reject invalid PDF version', async () => {
      const testHtml = '<html><body>Test</body></html>';
      
      return request(app.getHttpServer())
        .post('/render')
        .send({
          html: testHtml,
          pdfVersion: '1.3',
        })
        .expect(400);
    });

    it('should reject missing html', async () => {
      return request(app.getHttpServer())
        .post('/render')
        .send({
          pdfVersion: '1.7',
        })
        .expect(400);
    });

    it('should reject invalid rotation value', async () => {
      const testHtml = '<html><body>Test</body></html>';
      
      return request(app.getHttpServer())
        .post('/render')
        .send({
          html: testHtml,
          pdfVersion: '1.7',
          rotation: 45,
        })
        .expect(400);
    });
  });
});

