/** iVeri REST API request/response shapes (V2.0 JSON format) */

export interface IveriBaseRequest {
  Version: string;
  CertificateID: string;
  ProductType: string;
  ProductVersion: string;
  Direction: 'Request';
}

export interface IveriTransactionRequest extends IveriBaseRequest {
  Transaction: {
    ApplicationID: string;
    Command: string;
    Mode: string;
    MerchantReference: string;
    MerchantTrace?: string;
    Amount: string;
    Currency: string;
    CardholderName?: string;
    CardholderEmail?: string;
    OrderDescription?: string;
    ExpiryDate?: string;
    PAN?: string;
    CardSecurityCode?: string;
    RequestExpiryDate?: string;
    CreateTransactionUrl?: string;
    AllowBudgetPeriod?: string;
  };
}

export interface IveriEnquiryRequest extends IveriBaseRequest {
  Enquiry: {
    ApplicationID: string;
    Command: string;
    Mode: string;
    MerchantReference?: string;
    MerchantTrace?: string;
    Amount?: string;
    Currency?: string;
    CardholderName?: string;
    CardholderEmail?: string;
    OrderDescription?: string;
    RequestExpiryDate?: string;
    CreateTransactionUrl?: string;
    AllowBudgetPeriod?: string;
    [key: string]: unknown;
  };
}

export interface IveriResult {
  Status: string;   // "0" = success, "-1" = failure, "1" = warning
  Code: string;
  Description: string;
  AppServer?: string;
  DBServer?: string;
  Gateway?: string;
  AcquirerCode?: string;
  AcquirerDescription?: string;
}

export interface IveriTransactionResponse {
  ApplicationID?: string;
  Command?: string;
  Mode?: string;
  RequestID?: string;
  Result: IveriResult;
  MerchantReference?: string;
  MerchantTrace?: string;
  Amount?: string;
  Currency?: string;
  TransactionIndex?: string;
  AuthorisationCode?: string;
  CCNumber?: string;
  Acquirer?: string;
  AcquirerReference?: string;
  AcquirerDate?: string;
  AcquirerTime?: string;
  DisplayAmount?: string;
  TransactionUrl?: string;
  [key: string]: unknown;
}

export interface IveriApiResponse {
  Version: string;
  Direction: 'Response';
  Transaction?: IveriTransactionResponse;
  Enquiry?: IveriTransactionResponse;
}

/** OOB (Out-of-Band) notification from iVeri — body: { message: "<base64-VXML>" } */
export interface IveriOobNotification {
  message: string;
}

/** Parsed VXML transaction data from OOB notification */
export interface IveriOobTransaction {
  ApplicationID: string;
  Command: string;
  Mode: string;
  RequestID: string;
  MerchantReference: string;
  MerchantTrace?: string;
  Amount: string;
  Currency: string;
  TransactionIndex: string;
  AuthorisationCode?: string;
  Result: IveriResult;
  [key: string]: unknown;
}

export const IVERI_SUCCESS_STATUS = '0';
export const IVERI_FAILED_STATUS = '-1';
export const IVERI_WARNING_STATUS = '1';
