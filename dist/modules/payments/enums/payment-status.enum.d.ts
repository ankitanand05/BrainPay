export declare enum PaymentStatus {
    CREATED = "CREATED",
    PENDING = "PENDING",
    SUCCESS = "SUCCESS",
    FAILED = "FAILED",
    EXPIRED = "EXPIRED",
    REVERSED = "REVERSED",
    UNKNOWN = "UNKNOWN"
}
export declare const TERMINAL_STATES: Set<PaymentStatus>;
export declare const ALLOWED_TRANSITIONS: Record<PaymentStatus, Set<PaymentStatus>>;
