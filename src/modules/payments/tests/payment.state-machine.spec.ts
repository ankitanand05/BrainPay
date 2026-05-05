import { PaymentStateMachine } from '../state-machine/payment.state-machine';
import { PaymentStatus } from '../enums/payment-status.enum';
import { InvalidStateTransitionException } from '../../../common/exceptions/payment.exception';

describe('PaymentStateMachine', () => {
  let sm: PaymentStateMachine;

  beforeEach(() => {
    sm = new PaymentStateMachine();
  });

  describe('isTerminal', () => {
    it('should return true for SUCCESS', () => {
      expect(sm.isTerminal(PaymentStatus.SUCCESS)).toBe(true);
    });
    it('should return true for FAILED', () => {
      expect(sm.isTerminal(PaymentStatus.FAILED)).toBe(true);
    });
    it('should return true for REVERSED', () => {
      expect(sm.isTerminal(PaymentStatus.REVERSED)).toBe(true);
    });
    it('should return true for EXPIRED', () => {
      expect(sm.isTerminal(PaymentStatus.EXPIRED)).toBe(true);
    });
    it('should return false for CREATED', () => {
      expect(sm.isTerminal(PaymentStatus.CREATED)).toBe(false);
    });
    it('should return false for PENDING', () => {
      expect(sm.isTerminal(PaymentStatus.PENDING)).toBe(false);
    });
  });

  describe('canTransition', () => {
    it('should allow CREATED → SUCCESS', () => {
      expect(sm.canTransition(PaymentStatus.CREATED, PaymentStatus.SUCCESS)).toBe(true);
    });
    it('should allow CREATED → PENDING', () => {
      expect(sm.canTransition(PaymentStatus.CREATED, PaymentStatus.PENDING)).toBe(true);
    });
    it('should allow PENDING → SUCCESS', () => {
      expect(sm.canTransition(PaymentStatus.PENDING, PaymentStatus.SUCCESS)).toBe(true);
    });
    it('should allow SUCCESS → REVERSED', () => {
      expect(sm.canTransition(PaymentStatus.SUCCESS, PaymentStatus.REVERSED)).toBe(true);
    });
    it('should NOT allow SUCCESS → FAILED', () => {
      expect(sm.canTransition(PaymentStatus.SUCCESS, PaymentStatus.FAILED)).toBe(false);
    });
    it('should NOT allow FAILED → SUCCESS', () => {
      expect(sm.canTransition(PaymentStatus.FAILED, PaymentStatus.SUCCESS)).toBe(false);
    });
  });

  describe('assertTransition', () => {
    it('should not throw for valid transition', () => {
      expect(() => sm.assertTransition(PaymentStatus.CREATED, PaymentStatus.SUCCESS)).not.toThrow();
    });

    it('should throw InvalidStateTransitionException for invalid transition', () => {
      expect(() => sm.assertTransition(PaymentStatus.FAILED, PaymentStatus.SUCCESS)).toThrow(
        InvalidStateTransitionException,
      );
    });
  });

  describe('resolveFromGatewayStatus', () => {
    it('should map "0" to SUCCESS', () => {
      expect(sm.resolveFromGatewayStatus('0')).toBe(PaymentStatus.SUCCESS);
    });
    it('should map "-1" to FAILED', () => {
      expect(sm.resolveFromGatewayStatus('-1')).toBe(PaymentStatus.FAILED);
    });
    it('should map "success" to SUCCESS', () => {
      expect(sm.resolveFromGatewayStatus('success')).toBe(PaymentStatus.SUCCESS);
    });
    it('should map "failed" to FAILED', () => {
      expect(sm.resolveFromGatewayStatus('failed')).toBe(PaymentStatus.FAILED);
    });
    it('should map unknown string to UNKNOWN', () => {
      expect(sm.resolveFromGatewayStatus('xyz')).toBe(PaymentStatus.UNKNOWN);
    });
  });
});
