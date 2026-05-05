import { PaymentStatus } from '../enums/payment-status.enum';
export declare class PaymentStateMachine {
    isTerminal(status: PaymentStatus): boolean;
    canTransition(from: PaymentStatus, to: PaymentStatus): boolean;
    assertTransition(from: PaymentStatus, to: PaymentStatus): void;
    resolveFromGatewayStatus(gatewayStatus: string): PaymentStatus;
}
