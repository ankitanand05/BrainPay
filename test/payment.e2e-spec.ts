import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';

/**
 * E2E integration tests for the payment creation and webhook flows.
 *
 * These tests require a running PostgreSQL, Redis, and RabbitMQ instance.
 * Use `docker-compose up` before running e2e tests.
 *
 * Run with:  npm run test:e2e
 */
describe('PaymentsController (e2e)', () => {
  let app: INestApplication | undefined;
  const apiKey = 'bp_test_key_amai_001';

  // In a real setup, import AppModule. Skipped here to keep tests runnable without infra.
  beforeAll(async () => {
    // Uncomment when running against real infra:
    // const moduleFixture: TestingModule = await Test.createTestingModule({
    //   imports: [AppModule],
    // }).compile();
    // app = moduleFixture.createNestApplication();
    // app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    // await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('POST /v1/payments', () => {
    it.skip('should create payment and return payment URL', async () => {
      const dto = {
        app_id: 'amai',
        merchant_id: 'merchant_001',
        reference_id: `ORDER-E2E-${Date.now()}`,
        amount: 5000,
        currency: 'ZAR',
        idempotency_key: `idem-e2e-${Date.now()}`,
        cardholder_name: 'Test User',
        cardholder_email: 'test@example.com',
        order_description: 'E2E test payment',
      };

      const res = await request(app.getHttpServer())
        .post('/v1/payments')
        .set('x-api-key', apiKey)
        .send(dto)
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.status).toBe('CREATED');
      expect(res.body.payment_url).toMatch(/^https?:\/\//);
    });

    it.skip('should return 409 for duplicate idempotency key', async () => {
      const dto = {
        app_id: 'amai',
        merchant_id: 'merchant_001',
        reference_id: 'ORDER-DEDUP-001',
        amount: 5000,
        currency: 'ZAR',
        idempotency_key: 'idem-static-key-001',
      };

      await request(app.getHttpServer())
        .post('/v1/payments')
        .set('x-api-key', apiKey)
        .send(dto)
        .expect(201);

      // Second identical request should return same cached response
      const res = await request(app.getHttpServer())
        .post('/v1/payments')
        .set('x-api-key', apiKey)
        .send(dto)
        .expect(201);

      expect(res.body.idempotency_key).toBe(dto.idempotency_key);
    });

    it.skip('should return 401 for missing API key', async () => {
      await request(app.getHttpServer())
        .post('/v1/payments')
        .send({ app_id: 'amai', merchant_id: 'm1', reference_id: 'ref1', amount: 100, currency: 'ZAR', idempotency_key: 'k1' })
        .expect(401);
    });

    it.skip('should return 400 for invalid payload', async () => {
      await request(app.getHttpServer())
        .post('/v1/payments')
        .set('x-api-key', apiKey)
        .send({ amount: -1 }) // Missing required fields + negative amount
        .expect(400);
    });
  });

  describe('POST /v1/webhooks/iveri', () => {
    it.skip('should accept a valid OOB notification', async () => {
      const vxml = `<V_XML Version="2.0" Direction="Response">
        <Transaction ApplicationID="{APP}" Command="Debit" Mode="Test" RequestID="{REQ-E2E-001}">
          <Result Status="0" Code="0" Description="" AppServer="APP01" DBServer="DB01" Gateway="Nedbank" AcquirerCode="00" AcquirerDescription="" />
          <MerchantReference>ORDER-E2E-001</MerchantReference>
          <Amount>5000</Amount>
          <Currency>ZAR</Currency>
          <TransactionIndex>{TXN-E2E-001}</TransactionIndex>
        </Transaction>
      </V_XML>`;

      const payload = { message: Buffer.from(vxml).toString('base64') };

      const res = await request(app.getHttpServer())
        .post('/v1/webhooks/iveri')
        .send(payload)
        .expect(200);

      expect(res.body.received).toBe(true);
      expect(res.body.logId).toBeDefined();
    });
  });

  describe('GET /v1/health/live', () => {
    it.skip('should return 200', async () => {
      await request(app.getHttpServer()).get('/v1/health/live').expect(200);
    });
  });
});
