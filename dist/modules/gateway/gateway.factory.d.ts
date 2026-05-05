import { IPaymentGateway } from './interfaces/payment-gateway.interface';
import { IveriAdapter } from './adapters/iveri/iveri.adapter';
export declare class GatewayFactory {
    private readonly iveriAdapter;
    private readonly gateways;
    constructor(iveriAdapter: IveriAdapter);
    getGateway(name: string): IPaymentGateway;
}
