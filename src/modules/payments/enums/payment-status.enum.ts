export enum PaymentStatus {
  CREATED = 'CREATED',
  PENDING = 'PENDING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  EXPIRED = 'EXPIRED',
  REVERSED = 'REVERSED',
  UNKNOWN = 'UNKNOWN',
}

export const TERMINAL_STATES = new Set<PaymentStatus>([
  PaymentStatus.SUCCESS,
  PaymentStatus.FAILED,
  PaymentStatus.REVERSED,
  PaymentStatus.EXPIRED,
]);

// Allowed state transitions
export const ALLOWED_TRANSITIONS: Record<PaymentStatus, Set<PaymentStatus>> = {
  [PaymentStatus.CREATED]: new Set([
    PaymentStatus.PENDING,
    PaymentStatus.SUCCESS,
    PaymentStatus.FAILED,
    PaymentStatus.EXPIRED,
    PaymentStatus.UNKNOWN,
  ]),
  [PaymentStatus.PENDING]: new Set([
    PaymentStatus.SUCCESS,
    PaymentStatus.FAILED,
    PaymentStatus.EXPIRED,
    PaymentStatus.UNKNOWN,
  ]),
  [PaymentStatus.UNKNOWN]: new Set([
    PaymentStatus.SUCCESS,
    PaymentStatus.FAILED,
    PaymentStatus.PENDING,
    PaymentStatus.EXPIRED,
  ]),
  [PaymentStatus.SUCCESS]: new Set([PaymentStatus.REVERSED]),
  [PaymentStatus.FAILED]: new Set([]),
  [PaymentStatus.EXPIRED]: new Set([]),
  [PaymentStatus.REVERSED]: new Set([]),
};
