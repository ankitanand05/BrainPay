import { Injectable } from '@nestjs/common';
import { IPaymentGateway } from './interfaces/payment-gateway.interface';
import { IveriAdapter } from './adapters/iveri/iveri.adapter';

@Injectable()
export class GatewayFactory {
  private readonly gateways: Map<string, IPaymentGateway>;

  constructor(private readonly iveriAdapter: IveriAdapter) {
    this.gateways = new Map([['iveri', iveriAdapter]]);
  }

  getGateway(name: string): IPaymentGateway {
    const gateway = this.gateways.get(name.toLowerCase());
    if (!gateway) {
      throw new Error(`Unsupported payment gateway: ${name}`);
    }
    return gateway;
  }
}
