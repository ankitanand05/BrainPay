import { Injectable } from '@nestjs/common';
import {
  ALLOWED_TRANSITIONS,
  PaymentStatus,
  TERMINAL_STATES,
} from '../enums/payment-status.enum';
import { InvalidStateTransitionException } from '../../../common/exceptions/payment.exception';

@Injectable()
export class PaymentStateMachine {
  isTerminal(status: PaymentStatus): boolean {
    return TERMINAL_STATES.has(status);
  }

  canTransition(from: PaymentStatus, to: PaymentStatus): boolean {
    return ALLOWED_TRANSITIONS[from]?.has(to) ?? false;
  }

  assertTransition(from: PaymentStatus, to: PaymentStatus): void {
    if (!this.canTransition(from, to)) {
      throw new InvalidStateTransitionException(from, to);
    }
  }

  resolveFromGatewayStatus(gatewayStatus: string): PaymentStatus {
    const normalized = gatewayStatus?.toLowerCase()?.trim();

    if (['0', 'success', 'approved', 'successful'].includes(normalized)) {
      return PaymentStatus.SUCCESS;
    }

    if (['-1', 'failed', 'declined', 'error', 'unsuccessful'].includes(normalized)) {
      return PaymentStatus.FAILED;
    }

    if (['1', 'pending', 'processing', 'unknown'].includes(normalized)) {
      return PaymentStatus.PENDING;
    }

    return PaymentStatus.UNKNOWN;
  }
}
