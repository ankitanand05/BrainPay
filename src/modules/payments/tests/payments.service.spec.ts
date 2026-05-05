import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { PaymentsService } from '../payments.service';
import { PaymentStateMachine } from '../state-machine/payment.state-machine';
import { PaymentEntity } from '../../../database/entities/payment.entity';
import { OutboxEventEntity } from '../../../database/entities/outbox-event.entity';
import { PaymentAttemptEntity } from '../../../database/entities/payment-attempt.entity';
import { AuditLogEntity } from '../../../database/entities/audit-log.entity';
import { IdempotencyService } from '../../idempotency/idempotency.service';
import { AuditService } from '../../audit/audit.service';
import { GatewayFactory } from '../../gateway/gateway.factory';
import { ConfigService } from '../../../config/config.service';
import { PaymentStatus } from '../enums/payment-status.enum';
import { CreatePaymentDto } from '../dto/create-payment.dto';

const mockPaymentRepository = () => ({
  findOne: jest.fn(),
  save: jest.fn(),
  create: jest.fn(),
});

const mockOutboxRepository = () => ({
  save: jest.fn(),
  create: jest.fn(),
});

const mockAttemptsRepository = () => ({
  save: jest.fn(),
  create: jest.fn(),
  find: jest.fn().mockResolvedValue([]),
});

const mockAuditLogRepository = () => ({
  find: jest.fn().mockResolvedValue([]),
});

const mockDataSource = {
  transaction: jest.fn().mockImplementation(async (cb) => {
    const manager = {
      findOne: jest.fn(),
      save: jest.fn().mockImplementation(async (_, entity) => entity),
      create: jest.fn().mockImplementation((_, data) => ({ id: 'mock-id', ...data })),
      getRepository: jest.fn(),
    };
    return cb(manager);
  }),
};

const mockIdempotencyService = {
  findCached: jest.fn().mockResolvedValue(null),
  lock: jest.fn().mockResolvedValue(undefined),
  storeResponse: jest.fn().mockResolvedValue(undefined),
};

const mockAuditService = {
  log: jest.fn().mockResolvedValue(undefined),
};

const mockGatewayAdapter = {
  createPaymentLink: jest.fn().mockResolvedValue({
    paymentUrl: 'https://portal.example.com/pay/12345',
    gatewayTransactionId: '{TXN-ID-001}',
    gatewayRequestId: '{REQ-ID-001}',
    rawResponse: {},
  }),
  parseWebhookPayload: jest.fn(),
  verifyWebhookSignature: jest.fn().mockReturnValue(true),
  queryTransaction: jest.fn(),
};

const mockGatewayFactory = {
  getGateway: jest.fn().mockReturnValue(mockGatewayAdapter),
};

const mockConfigService = {
  get: jest.fn().mockImplementation((key: string) => {
    const config = { PAYMENT_EXPIRY_HOURS: 24 };
    return config[key];
  }),
};

describe('PaymentsService', () => {
  let service: PaymentsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        PaymentStateMachine,
        { provide: getRepositoryToken(PaymentEntity), useFactory: mockPaymentRepository },
        { provide: getRepositoryToken(OutboxEventEntity), useFactory: mockOutboxRepository },
        { provide: getRepositoryToken(PaymentAttemptEntity), useFactory: mockAttemptsRepository },
        { provide: getRepositoryToken(AuditLogEntity),       useFactory: mockAuditLogRepository },
        { provide: DataSource, useValue: mockDataSource },
        { provide: IdempotencyService, useValue: mockIdempotencyService },
        { provide: AuditService, useValue: mockAuditService },
        { provide: GatewayFactory, useValue: mockGatewayFactory },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('createPayment', () => {
    const dto: CreatePaymentDto = {
      app_id: 'amai',
      merchant_id: 'merchant_001',
      reference_id: 'ORDER-001',
      amount: 5000,
      currency: 'ZAR',
      idempotency_key: 'idem_001',
      cardholder_name: 'John Doe',
      cardholder_email: 'john@example.com',
    };

    it('should create a new payment and return response with payment URL', async () => {
      const result = await service.createPayment(dto, 'corr-123');

      expect(mockIdempotencyService.findCached).toHaveBeenCalledWith('idem_001', 'amai');
      expect(mockIdempotencyService.lock).toHaveBeenCalledWith('idem_001');
      expect(mockGatewayFactory.getGateway).toHaveBeenCalledWith('iveri');
      expect(mockGatewayAdapter.createPaymentLink).toHaveBeenCalled();
      expect(result.status).toBe(PaymentStatus.CREATED);
      expect(result.payment_url).toBe('https://portal.example.com/pay/12345');
    });

    it('should return cached response for duplicate idempotency key', async () => {
      const cached = { id: 'cached-payment-id', status: PaymentStatus.CREATED };
      mockIdempotencyService.findCached.mockResolvedValueOnce(cached);

      const result = await service.createPayment(dto);

      expect(result).toBe(cached);
      expect(mockIdempotencyService.lock).not.toHaveBeenCalled();
      expect(mockGatewayAdapter.createPaymentLink).not.toHaveBeenCalled();
    });

    it('should throw if gateway rejects the request', async () => {
      mockGatewayAdapter.createPaymentLink.mockRejectedValueOnce(new Error('Gateway error'));

      await expect(service.createPayment(dto)).rejects.toThrow('Gateway error');
    });
  });
});
