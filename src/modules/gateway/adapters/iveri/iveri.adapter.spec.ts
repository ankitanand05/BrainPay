// import { IveriAdapter } from './iveri.adapter';
// import { ConfigService } from '../../../../config/config.service';
// import { XMLBuilder } from 'fast-xml-parser';

// const mockConfig = {
//   getOrThrow: jest.fn().mockImplementation((key: string) => {
//     const map: Record<string, string> = {
//       IVERI_GATEWAY_URL: 'https://portal.host.iveri.com',
//       IVERI_APPLICATION_ID: '{app-id-guid}',
//       IVERI_CERTIFICATE_ID: '{cert-id-guid}',
//       IVERI_WEBHOOK_CALLBACK_URL: 'https://api.brainpay.com/webhooks/iveri',
//     };
//     return map[key] ?? '';
//   }),
//   get: jest.fn().mockImplementation((key: string) => {
//     const map: Record<string, unknown> = {
//       IVERI_MODE: 'Test',
//       IVERI_AUTH_SECRET: '',
//       IVERI_PAYMENT_LINK_EXPIRY_MINUTES: 30,
//     };
//     return map[key];
//   }),
// };

// describe('IveriAdapter', () => {
//   let adapter: IveriAdapter;

//   beforeEach(() => {
//     adapter = new IveriAdapter(mockConfig as unknown as ConfigService);
//   });

//   describe('parseWebhookPayload', () => {
//     it('should correctly parse a successful OOB notification', () => {
//       // Build a mock VXML response
//       const vxml = `<V_XML Version="2.0" Direction="Response">
//         <Transaction ApplicationID="{APP-ID}" Command="Debit" Mode="Test" RequestID="{REQ-001}">
//           <Result Status="0" Code="0" Description="" AppServer="APP01" DBServer="DB01" Gateway="Nedbank" AcquirerCode="00" AcquirerDescription="" />
//           <MerchantReference>ORDER-001</MerchantReference>
//           <MerchantTrace>trace001</MerchantTrace>
//           <Amount>5000</Amount>
//           <Currency>ZAR</Currency>
//           <TransactionIndex>{TXN-INDEX-001}</TransactionIndex>
//           <AuthorisationCode>123456</AuthorisationCode>
//         </Transaction>
//       </V_XML>`;

//       const encoded = Buffer.from(vxml).toString('base64');
//       const payload = { message: encoded };

//       const result = adapter.parseWebhookPayload(payload);

//       expect(result.gatewayEventId).toBe('{REQ-001}');
//       expect(result.gatewayStatus).toBe('0');
//       expect(result.merchantReference).toBe('ORDER-001');
//       expect(result.gatewayTransactionId).toBe('{TXN-INDEX-001}');
//       expect(result.amount).toBe(5000);
//       expect(result.currency).toBe('ZAR');
//     });

//     it('should correctly parse a failed OOB notification', () => {
//       const vxml = `<V_XML Version="2.0" Direction="Response">
//         <Transaction ApplicationID="{APP-ID}" Command="Debit" Mode="Test" RequestID="{REQ-002}">
//           <Result Status="-1" Code="05" Description="Declined" AppServer="APP01" DBServer="DB01" Gateway="Nedbank" AcquirerCode="05" AcquirerDescription="Do not honour" />
//           <MerchantReference>ORDER-002</MerchantReference>
//           <Amount>3000</Amount>
//           <Currency>ZAR</Currency>
//           <TransactionIndex></TransactionIndex>
//         </Transaction>
//       </V_XML>`;

//       const encoded = Buffer.from(vxml).toString('base64');
//       const result = adapter.parseWebhookPayload({ message: encoded });

//       expect(result.gatewayStatus).toBe('-1');
//       expect(result.merchantReference).toBe('ORDER-002');
//     });

//     it('should throw if message field is missing', () => {
//       expect(() => adapter.parseWebhookPayload({})).toThrow();
//     });
//   });

//   describe('verifyWebhookSignature', () => {
//     it('should return true when no auth secret is configured (legacy mode)', () => {
//       const result = adapter.verifyWebhookSignature({}, {});
//       expect(result).toBe(true);
//     });
//   });

//   describe('name', () => {
//     it('should have name "iveri"', () => {
//       expect(adapter.name).toBe('iveri');
//     });
//   });
// });
