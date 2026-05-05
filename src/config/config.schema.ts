import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().default(3000),
  LOG_LEVEL: Joi.string().valid('trace', 'debug', 'info', 'warn', 'error', 'fatal').default('info'),

  API_KEY_HEADER: Joi.string().default('x-api-key'),
  VALID_API_KEYS: Joi.string().required(),

  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().default(5432),
  DB_USERNAME: Joi.string().required(),
  DB_PASSWORD: Joi.string().required(),
  DB_DATABASE: Joi.string().required(),
  DB_SSL: Joi.boolean().default(false),
  DB_SYNCHRONIZE: Joi.boolean().default(false),
  DB_LOGGING: Joi.boolean().default(false),

  REDIS_HOST: Joi.string().required(),
  REDIS_PORT: Joi.number().default(6379),
  REDIS_PASSWORD: Joi.string().allow('').default(''),
  REDIS_DB: Joi.number().default(0),
  REDIS_KEY_PREFIX: Joi.string().default('brainpay:'),
  REDIS_IDEMPOTENCY_TTL: Joi.number().default(86400),
  REDIS_LOCK_TTL: Joi.number().default(30000),

  RABBITMQ_URL: Joi.string().required(),
  RABBITMQ_WEBHOOK_QUEUE: Joi.string().default('brainpay.webhooks'),
  RABBITMQ_WEBHOOK_DLQ: Joi.string().default('brainpay.webhooks.dlq'),
  RABBITMQ_EVENTS_EXCHANGE: Joi.string().default('brainpay.events'),
  RABBITMQ_RECHECK_QUEUE: Joi.string().default('brainpay.recheck'),
  RABBITMQ_MAX_RETRIES: Joi.number().default(3),
  RABBITMQ_RETRY_DELAYS: Joi.string().default('5000,15000,60000'),

  IVERI_GATEWAY_URL: Joi.string().required(),
  IVERI_APPLICATION_ID: Joi.string().required(),
  IVERI_CERTIFICATE_ID: Joi.string().required(),
  IVERI_MODE: Joi.string().valid('Test', 'Live').default('Test'),
  IVERI_AUTH_SECRET: Joi.string().allow('').default(''),
  IVERI_WEBHOOK_CALLBACK_URL: Joi.string().required(),
  IVERI_PAYMENT_LINK_EXPIRY_MINUTES: Joi.number().default(30),

  OUTBOX_POLL_INTERVAL_MS: Joi.number().default(5000),
  OUTBOX_BATCH_SIZE: Joi.number().default(50),
  OUTBOX_MAX_RETRIES: Joi.number().default(5),

  PAYMENT_RECHECK_DELAY_MINUTES: Joi.number().default(10),
  PAYMENT_EXPIRY_HOURS: Joi.number().default(24),
});
