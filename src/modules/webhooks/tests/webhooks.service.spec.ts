import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { WebhooksService } from '../webhooks.service';
import { WebhookLogEntity } from '../../../database/entities/webhook-log.entity';
import { GatewayFactory } from '../../gateway/gateway.factory';
import { WebhookProducer } from '../../queue/producers/webhook.producer';

const mockWebhookLogRepo = {
  findOne: jest.fn().mockResolvedValue(null),
  create: jest.fn().mockImplementation((data) => ({ id: 'wh-log-001', ...data })),
  save: jest.fn().mockImplementation(async (entity) => entity),
};

const mockGatewayAdapter = {
  verifyWebhookSignature: jest.fn().mockReturnValue(true),
  parseWebhookPayload: jest.fn().mockReturnValue({
    gatewayEventId: 'evt-001',
    gatewayStatus: '0',
    merchantReference: 'ORDER-001',
    gatewayTransactionId: '{TXN-001}',
    rawResponse: {},
  }),
};

const mockGatewayFactory = {
  getGateway: jest.fn().mockReturnValue(mockGatewayAdapter),
};

const mockWebhookProducer = {
  enqueueWebhook: jest.fn().mockResolvedValue(undefined),
};

describe('WebhooksService', () => {
  let service: WebhooksService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhooksService,
        { provide: getRepositoryToken(WebhookLogEntity), useValue: mockWebhookLogRepo },
        { provide: GatewayFactory, useValue: mockGatewayFactory },
        { provide: WebhookProducer, useValue: mockWebhookProducer },
      ],
    }).compile();

    service = module.get<WebhooksService>(WebhooksService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('ingest', () => {
    const opts = {
      gatewayName: 'iveri',
      rawPayload: { message: Buffer.from('<V_XML/>').toString('base64') },
      rawHeaders: { 'content-type': 'application/json' },
      correlationId: 'corr-001',
    };

    it('should ingest a new webhook and enqueue it', async () => {
      const result = await service.ingest(opts);

      expect(result.received).toBe(true);
      expect(mockWebhookLogRepo.save).toHaveBeenCalled();
      expect(mockWebhookProducer.enqueueWebhook).toHaveBeenCalledWith(
        expect.objectContaining({ gatewayName: 'iveri', correlationId: 'corr-001' }),
      );
    });

    it('should skip duplicate webhooks with same gateway_event_id', async () => {
      const existing = { id: 'existing-log-001' };
      mockWebhookLogRepo.findOne.mockResolvedValueOnce(existing);

      const result = await service.ingest(opts);

      expect(result.received).toBe(true);
      expect(result.logId).toBe('existing-log-001');
      expect(mockWebhookProducer.enqueueWebhook).not.toHaveBeenCalled();
    });

    it('should still persist webhook if signature fails', async () => {
      mockGatewayAdapter.verifyWebhookSignature.mockReturnValueOnce(false);

      const result = await service.ingest(opts);

      expect(result.received).toBe(true);
      // Should still be saved and enqueued even with failed signature
      expect(mockWebhookLogRepo.save).toHaveBeenCalled();
    });
  });
});
