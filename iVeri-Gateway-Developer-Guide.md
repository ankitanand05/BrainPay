# iVeri Payment Gateway — Complete Developer Reference

> A complete, developer-friendly guide to integrating with the iVeri Enterprise Payment Gateway. Covers REST & SOAP APIs, all transaction types, authentication, webhooks, tokenization, 3D Secure, recurring payments, and advanced features.

---

## Table of Contents

1. [What is iVeri?](#1-what-is-iveri)
2. [Payment Options](#2-payment-options)
3. [How iVeri Works — Architecture Overview](#3-how-iveri-works--architecture-overview)
4. [Merchant Requirements & Setup](#4-merchant-requirements--setup)
5. [Authentication](#5-authentication)
   - [Legacy Authentication](#51-legacy-authentication)
   - [Digest Authentication (HMAC-SHA256)](#52-digest-authentication-hmac-sha256)
6. [API Formats — REST vs SOAP](#6-api-formats--rest-vs-soap)
   - [REST API](#61-rest-api)
   - [SOAP API](#62-soap-api)
7. [Gateway Endpoints by Bank](#7-gateway-endpoints-by-bank)
8. [Transaction Commands Reference](#8-transaction-commands-reference)
   - [Transaction Commands](#81-transaction-commands)
   - [Enquiry Commands](#82-enquiry-commands)
   - [System Commands](#83-system-commands)
9. [Transaction Flows](#9-transaction-flows)
   - [Debit / Sale Flow](#91-debit--sale-flow-direct-payment)
   - [Authorisation Flow](#92-authorisation-flow-pre-auth--capture)
   - [Refund / Credit Flow](#93-refund--credit-flow)
10. [Core Request Structure](#10-core-request-structure)
11. [Complete Parameter Reference](#11-complete-parameter-reference)
    - [Core Parameters](#111-core-parameters)
    - [Common Parameters](#112-common-parameters)
    - [Result Parameters](#113-result-parameters)
12. [Transaction Examples](#12-transaction-examples)
    - [Sale / Debit with PAN (Card Not Present)](#121-sale--debit-with-pan-card-not-present)
    - [Authorisation with PAN](#122-authorisation-with-pan)
    - [Credit / Refund](#123-credit--refund-with-transactionindex)
    - [Void](#124-void)
    - [Transaction Status Query](#125-transaction-status-query)
13. [Payment Links — RequestForDebit (DiVert)](#13-payment-links--requestfordebit-divert)
14. [Out-of-Band (OOB) Transaction Notifications (Webhooks)](#14-out-of-band-oob-transaction-notifications-webhooks)
15. [Tokenization](#15-tokenization)
    - [iVeri Tokens (TransactionIndex)](#151-iveri-tokens-transactionindex)
    - [Network Tokens (Visa / Mastercard)](#152-network-tokens-visa--mastercard)
    - [Card on File (COF)](#153-card-on-file-cof)
16. [CIT / MIT Indicators](#16-cit--mit-indicators)
17. [Recurring Payments](#17-recurring-payments)
18. [3D Secure 2 (3DS2)](#18-3d-secure-2-3ds2)
    - [Integration via iVeri Gateway](#181-integration-via-iveri-gateway)
    - [Integration via Your Own 3DS Vendor](#182-integration-via-your-own-3ds-vendor)
    - [3DS2 Form Post](#183-3ds2-form-post)
    - [3DS2 Pop-Up Method](#184-3ds2-pop-up-method)
    - [Debit/Auth with 3DS Data](#185-debitauth-with-3ds-data)
    - [3DS2 Test Cards](#186-3ds2-test-cards)
19. [Mobile Payment Methods](#19-mobile-payment-methods)
    - [EcoCash (Zimbabwe)](#191-ecocash-zimbabwe)
    - [MasterPass / QR Code](#192-masterpass--qr-code)
    - [Visa Checkout](#193-visa-checkout)
    - [Google Pay](#194-google-pay)
20. [Dynamic Currency Conversion (DCC)](#20-dynamic-currency-conversion-dcc)
21. [Multi-Currency Pricing (MCP)](#21-multi-currency-pricing-mcp)
22. [Marketplaces](#22-marketplaces)
23. [Payment Facilitator (PayFac)](#23-payment-facilitator-payfac)
24. [File Transfer Commands](#24-file-transfer-commands)
25. [Result Codes & Error Handling](#25-result-codes--error-handling)
26. [Test Cards](#26-test-cards)
27. [Data Types Reference](#27-data-types-reference)
28. [Supported Acquirers](#28-supported-acquirers)
29. [Quick Reference Cheat Sheet](#29-quick-reference-cheat-sheet)

---

## 1. What is iVeri?

**iVeri** is an enterprise-grade payment gateway that connects merchants to acquiring banks across Africa and beyond. It supports:

- Card-not-present (CNP) / ecommerce transactions
- Card-present (CP) / Point of Sale (POS) transactions
- Mobile money (EcoCash, mPesa, MauCAS, OneMoney)
- Payment links (hosted payment pages)
- Recurring / subscription billing
- Tokenised payments
- 3D Secure 2 authentication
- Marketplace and PayFac payment models

iVeri sits between your application and the acquiring bank. You send payment instructions to iVeri; iVeri routes them to the correct acquirer and returns results.

```
Your App → iVeri Gateway → Acquiring Bank → Card Network → Issuer Bank
```

---

## 2. Payment Options

| Payment Type | Description |
|---|---|
| **Online Payments** | Accept card payments on your website or mobile app using a customized hosted payment page |
| **Payment Links** | Generate secure payment links and share via WhatsApp, SMS, or email |
| **Recurring Payments** | Automate regular billing using batch or individual API transactions |
| **Transaction Reporting** | Retrieve detailed transaction reports via SOAP webservice |
| **EcoCash** | Mobile money payments in Zimbabwe (ZWG currency) |
| **MauCAS** | QR-code payments in Mauritius |
| **OneMoney** | Mobile wallet payments in Zimbabwe |
| **mPesa** | Mobile money in Kenya |
| **Tokenised Payments** | Use iVeri or network tokens for secure repeat payments |
| **Marketplaces** | Process payments on behalf of multiple retailers |
| **Payment Facilitator** | Act as an intermediary between sub-merchants and acquiring banks |
| **3D Secure** | Authenticated transactions with fraud protection and liability shift |
| **Google Pay** | Wallet-based payment acceptance |

---

## 3. How iVeri Works — Architecture Overview

```
┌──────────────────────────────────────────────────────────────┐
│                        YOUR APPLICATION                       │
│  (Merchant Website / Mobile App / Backend System)             │
└────────────────────────┬─────────────────────────────────────┘
                         │
                    REST / SOAP
                    API Call
                         │
                         ▼
┌──────────────────────────────────────────────────────────────┐
│                     iVeri GATEWAY                             │
│                                                              │
│  ┌─────────────┐   ┌──────────────┐   ┌──────────────────┐  │
│  │ Certificate │   │  Transaction │   │  3DS / Fraud     │  │
│  │   Auth      │   │  Routing     │   │  Processing      │  │
│  └─────────────┘   └──────────────┘   └──────────────────┘  │
│                                                              │
└────────────────────────┬─────────────────────────────────────┘
                         │
          Routes to correct Acquiring Bank
                         │
          ┌──────────────┼──────────────┐
          ▼              ▼              ▼
      Nedbank         CBZ Bank       FNB / etc.
       (ZA)          (Zimbabwe)       (ZA)
          │
          └──▶ Card Networks (Visa / Mastercard / Amex)
                    │
                    └──▶ Issuer Bank (Customer's Bank)
                              │
                         Approve / Decline
```

**Key identifiers you need:**

| Identifier | Description |
|---|---|
| `ApplicationID` | Identifies your merchant configuration in iVeri (different for Test vs Live) |
| `CertificateID` | Your server certificate — generated in the iVeri Backoffice portal |
| `Mode` | `Test` or `Live` |
| `MerchantReference` | Your own unique order ID for each transaction |

---

## 4. Merchant Requirements & Setup

### Before You Integrate

1. **Get a merchant agreement** with an acquiring bank that uses iVeri
2. **Log into the iVeri Backoffice portal** for your acquiring bank
3. **Generate a certificate** in Backoffice → copy the `CertificateID` (a GUID)
4. **Note your `ApplicationID`** — separate IDs for Test and Live
5. **Use Test Mode** during integration (`"Mode": "Test"` + Test ApplicationID + Test Cards)
6. **Switch to Live** when going to production (`"Mode": "Live"` + Live ApplicationID + real cards)

### Contact iVeri Support

- Email: `assist@iveri.co.za`
- For: Digest Auth setup, 3DS enablement, OOB notifications, PayFac configuration

---

## 5. Authentication

### 5.1 Legacy Authentication

The simplest method. No headers required — only include `CertificateID` in the request body.

```json
{
  "Version": "2.0",
  "CertificateID": "{your-certificate-id-guid}",
  "ProductType": "Enterprise",
  ...
}
```

This is the default. Most integrations start with this.

---

### 5.2 Digest Authentication (HMAC-SHA256)

A more secure option. Requires two extra HTTP headers on every request.

**Step 1 — Request it from iVeri**
Contact `assist@iveri.co.za` to enable Digest Authentication on your Application ID.

**Step 2 — Generate the headers**

You need:
- `AuthenticationKey` — base64 encoding of your `CertificateID`
- `AuthenticationToken` — HMAC-SHA256 signature

**Algorithm:**

```
token = HMAC-SHA256(
  key: sharedSecret,
  data: timestamp + resource + queryString + requestBody
)
```

**C# implementation from the docs:**

```csharp
private static Int32 UnixTimeStampUTC()
{
    DateTime zuluTime = DateTime.Now.ToUniversalTime();
    DateTime unixEpoch = new DateTime(1970, 1, 1);
    return (Int32)(zuluTime.Subtract(unixEpoch)).TotalSeconds;
}

public static string GenerateAuthenticationToken(
    string sharedSecret,
    string resource,
    string queryString,
    string data,
    string time)
{
    byte[] sourceBytes = Encoding.UTF8.GetBytes(time)
        .Concat(Encoding.UTF8.GetBytes(resource))
        .Concat(Encoding.UTF8.GetBytes(queryString))
        .Concat(Encoding.UTF8.GetBytes(data))
        .ToArray();

    return GetHmacSha256(Encoding.ASCII.GetBytes(sharedSecret), sourceBytes);
}

public static string GetHmacSha256(byte[] sharedSecret, byte[] source)
{
    HMACSHA256 hashString = new HMACSHA256(sharedSecret);
    var hashbytes = hashString.ComputeHash(source);
    StringBuilder sb = new StringBuilder();
    foreach (byte b in hashbytes)
        sb.Append(b.ToString("x2"));
    return sb.ToString();
}
```

**JavaScript equivalent:**

```javascript
const crypto = require('crypto');

function generateAuthToken(secret, resource, queryString, data, timestamp) {
  const message = `${timestamp}${resource}${queryString}${data}`;
  return crypto.createHmac('sha256', secret)
    .update(message, 'utf8')
    .digest('hex');
}

const timestamp = Math.floor(Date.now() / 1000).toString();
const token = generateAuthToken(secret, '/api/transactions', '', JSON.stringify(body), timestamp);
const keyBase64 = Buffer.from(certificateId).toString('base64');
```

**HTTP Headers to include:**

```
AuthenticationToken: <hex-hmac-sha256>
AuthenticationKey: <base64-certificateId>
AuthenticationKeyType: certificateid
AuthenticationKeyIdentifier: <your-certificate-id-guid>
```

---

## 6. API Formats — REST vs SOAP

iVeri supports two integration formats. **REST is recommended** for new integrations.

### 6.1 REST API

- **Method:** `POST`
- **Format:** `JSON`
- **Content-Type:** `application/json`
- **Endpoint:** `https://[gateway-url]/api/transactions`
- **Query transactions:** Same endpoint, POST with query parameters

**Base request envelope:**

```json
{
  "Version": "2.0",
  "CertificateID": "{your-certificate-id-guid}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Transaction": {
    ...transaction fields...
  }
}
```

For enquiry commands, use `"Enquiry"` instead of `"Transaction"`:

```json
{
  "Version": "2.0",
  "CertificateID": "{cert-id}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Enquiry": {
    ...enquiry fields...
  }
}
```

**Base response envelope:**

```json
{
  "Version": "2.0",
  "Direction": "Response",
  "Transaction": {
    "ApplicationID": "...",
    "Command": "Debit",
    "Mode": "Test",
    "RequestID": "{generated-guid}",
    "Result": {
      "Status": "0",
      "Code": "0",
      "Description": "",
      "Gateway": "Nedbank",
      "AcquirerCode": "00",
      "AcquirerDescription": ""
    },
    ...response fields...
  }
}
```

---

### 6.2 SOAP API

- **Method:** `POST`
- **Format:** `XML (V_XML 7.0)`
- **Content-Type:** `application/soap+xml; charset=utf-8`
- **Endpoint:** `https://[gateway-url]/iVeriWebservice/Service.asmx`

The SOAP API uses a `V_XML` formatted string inside the SOAP envelope. The V_XML must be **URL-encoded** in the request parameter.

**SOAP request structure:**

```xml
<soap:Envelope xmlns:xsi="..." xmlns:xsd="..." xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <Execute xmlns="http://iveri.com/">
      <validateRequest>false</validateRequest>
      <protocol>V_XML</protocol>
      <protocolVersion>7.0</protocolVersion>
      <request>
        &lt;V_XML Version="2.0" CertificateID="{cert-id}"
               ProductType="Enterprise" ProductVersion="iVeriWebService"
               Direction="Request"&gt;
          &lt;Transaction ApplicationID="{app-id}" Command="Debit" Mode="Test"&gt;
            &lt;Amount&gt;2000&lt;/Amount&gt;
            &lt;Currency&gt;ZAR&lt;/Currency&gt;
            &lt;MerchantReference&gt;20221108_001&lt;/MerchantReference&gt;
            &lt;ExpiryDate&gt;1025&lt;/ExpiryDate&gt;
            &lt;PAN&gt;4242424242424242&lt;/PAN&gt;
          &lt;/Transaction&gt;
        &lt;/V_XML&gt;
      </request>
    </Execute>
  </soap:Body>
</soap:Envelope>
```

> **Note:** Set `validateRequest` to `true` during testing to catch schema errors. Set to `false` in production for performance.

**SOAP Webservice methods:**

| Method | Purpose |
|--------|---------|
| `Execute` | Post and query transactions |
| `DownloadFile` | Download batch, recon, transaction history files |
| `UploadFile` | Upload batch files |
| `IsDataAvailable` | Check if a batch result file is ready |
| `GenerateCertificateID` | Create a new certificate ID |
| `GetCertificate` | Download a P7B certificate |
| `RenewCertificateID` | Renew an existing certificate |

---

## 7. Gateway Endpoints by Bank

Submit transactions to the endpoint matching your merchant's acquiring bank:

| Acquiring Bank | REST / SOAP Base URL |
|---|---|
| **Nedbank** (South Africa) | `https://portal.nedsecure.co.za` |
| **CBZ Bank** (Zimbabwe) / **I&M Bank** (Kenya) | `https://portal.host.iveri.com` |
| **FNB** (South Africa) | `https://portal.fnb.iveri.com` |
| **CIM** (Mauritius) | `https://portal.merchant.cim.mu` |
| **CSC Acquiring** | `https://portal.cscacquiring.com` |

**Endpoint paths:**

| API | Path |
|-----|------|
| REST Transactions | `/api/transactions` |
| REST BIN List | `/api/merchant/bins` |
| SOAP Transactions | `/iVeriWebservice/Service.asmx` |
| 3DS2 Enrollment | `/threedsecure/EnrollmentInitial` |

> **Test vs Live:** The gateway URLs are the **same** for Test and Live. The `Mode` parameter and `ApplicationID` control which environment is used.

---

## 8. Transaction Commands Reference

### 8.1 Transaction Commands

These commands move money. Use `"Category": "Transaction"`.

| Command | Description | Flow |
|---------|-------------|------|
| `Debit` | Direct sale — money immediately transferred from customer to merchant | Customer → Merchant |
| `Authorisation` | Pre-authorisation — reserves funds without capturing | Hold funds |
| `AuthorisationReversal` | Release previously reserved funds | Release hold |
| `Credit` | Refund — transfer money from merchant to customer | Merchant → Customer |
| `Void` | Cancel a transaction within a short time after creation | Cancel |

### 8.2 Enquiry Commands

These commands do **not** move money. Use `"Category": "Enquiry"`.

| Command | Description |
|---------|-------------|
| `TransactionStatus` | Check status using MerchantReference / TransactionIndex / RequestID |
| `RequestForDebit` | Generate a payment link (DiVert hosted page) |
| `RequestForAuthorisation` | Generate an authorisation link (DiVert) |
| `PANToken` | Convert a card number into a reusable token (TransactionIndex) |
| `AccountValidation` | Validate a cardholder's account |
| `Balance` | Get account balance (PIN-based) |
| `PAN` | Get card information without making a transaction |
| `AuthenticatedCollection` | Authenticate before recurring collection |
| `DynamicCurrencyConversion` | Get exchange rate for currency conversion |
| `MultiCurrencyPricing` | Handle multi-currency pricing |
| `MasterPassQuickResponseCode` | Generate / manage MasterPass QR codes |
| `MasterPassPaymentNotification` | Check if a MasterPass payment notification was received |

### 8.3 System Commands

| Command | Category | Description |
|---------|----------|-------------|
| `Ping` | `System` | Check gateway connectivity |
| `GetDevicePINKey` | `Security` | Get Triple DES session key for a POS device |

---

## 9. Transaction Flows

### 9.1 Debit / Sale Flow (Direct Payment)

The most common flow for ecommerce. Money is immediately deducted.

```
Start
  │
  ▼
Debit (Sale) ────────────────────────────────────────────┐
  │  Money immediately transferred                        │
  │                                                       │
  ├──▶ Void (cancel within short time after debit)        │
  │                                                       │
  └──▶ Credit (Refund) ──▶ Optional Void ──▶ End          │
                                                          │
End ◄──────────────────────────────────────────────────────┘
```

**When to use:** Online payments, standard ecommerce, one-time payments.

---

### 9.2 Authorisation Flow (Pre-Auth → Capture)

Reserve funds first, capture later. Useful when the final amount may change (e.g., hotels, car rentals).

```
Start
  │
  ▼
New MerchantReference
  │
  ▼
Authorisation (Pre-Auth) ──▶ Money is BLOCKED (not deducted)
  │
  ├──▶ Void ──▶ Release blocked money ──▶ End
  │
  ├──▶ Authorisation Reversal ──▶ Release reserved funds ──▶ End
  │
  └──▶ Debit (Capture / Completion)
          │  Actually deduct money
          │
          ├──▶ Void (cancel if early)
          │
          └──▶ Credit (Refund) ──▶ End
```

**When to use:** Hotel bookings, car rentals, situations where the final amount is uncertain.

---

### 9.3 Refund / Credit Flow

Return money to the customer. Can be:
- **Linked refund:** Tied to an original transaction via `TransactionIndex`
- **Standalone refund:** Not linked to any original transaction (Credit with PAN)

```
Start
  │
  ▼
Credit (Refund)
  │  Money returned to customer
  │
  ├──▶ Optional Void
  │
  └──▶ End
```

---

## 10. Core Request Structure

Every API call follows this structure. Fields marked **M** are mandatory.

### REST Request Envelope

```json
{
  "Version": "2.0",                     // M — Always "2.0"
  "CertificateID": "{guid}",            // M — Your certificate GUID
  "ProductType": "Enterprise",          // M — Always "Enterprise"
  "ProductVersion": "WebAPI",           // M — "WebAPI" for REST
  "Direction": "Request",               // M — Always "Request"
  "Transaction": {                      // M — or "Enquiry" for enquiry commands
    "ApplicationID": "{guid}",          // M — Your application ID
    "Command": "Debit",                 // M — See commands table
    "Mode": "Test",                     // M — "Test" or "Live"
    "MerchantReference": "ORDER-001",   // M — Your unique order reference
    "Amount": "5000",                   // M — In smallest currency unit (cents)
    "Currency": "ZAR",                  // M — ISO 4217 code
    "PAN": "4242424242424242",          // M (for card payments)
    "ExpiryDate": "1025",               // M — MMYY or MMYYYY
    "CardSecurityCode": "123"           // O — CVV/CVC
  }
}
```

### REST Response Envelope

```json
{
  "Version": "2.0",
  "Direction": "Response",
  "Transaction": {
    "ApplicationID": "{guid}",
    "Command": "Debit",
    "Mode": "Test",
    "RequestID": "{generated-guid}",    // iVeri's unique request ID
    "MerchantReference": "ORDER-001",
    "Amount": "5000",
    "Currency": "ZAR",
    "AuthorisationCode": "543305",      // Bank approval code
    "TransactionIndex": "{guid}",       // iVeri token for future reference
    "CCNumber": "4242........4242",     // Masked card number
    "Result": {
      "Status": "0",                   // 0=success, -1=failed, 1=warning
      "Code": "0",
      "Description": "",
      "Gateway": "Nedbank",
      "AcquirerCode": "00",
      "AcquirerDescription": ""
    },
    "Acquirer": "NBPostilionNBSouthAfrica",
    "AcquirerReference": "95702:04641684",
    "AcquirerDate": "20221229",
    "AcquirerTime": "102825",
    "DisplayAmount": "R 50.00"
  }
}
```

---

## 11. Complete Parameter Reference

### 11.1 Core Parameters

| Parameter | Description | Node Type | Data Type | Length |
|-----------|-------------|-----------|-----------|--------|
| `ApplicationID` | Merchant configuration identifier in iVeri | attribute | GUID | — |
| `CertificateID` | Server certificate installed on communicating server | attribute | GUID | — |
| `CertificatePath` | Path to directory containing the certificate file | attribute | String | — |
| `CertificateFile` | Name of the certificate file | attribute | String | — |
| `CertificatePassword` | Password for the certificate | attribute | String | — |
| `Gateway` | Specific gateway to connect to (optional — uses default if omitted) | attribute | String | — |
| `RequestID` | Unique identifier generated by iVeri for this request | attribute | GUID | — |
| `Mode` | `Test` or `Live` | attribute | A | — |
| `Command` | The operation to perform (Debit, Credit, etc.) | attribute | String | — |
| `Category` | Transaction / System / Enquiry / Security | attribute | A | — |

**Category values by Command:**

| Category | Commands |
|----------|----------|
| `Transaction` | Debit, Credit, Authorisation, AuthorisationReversal, Void |
| `System` | Ping |
| `Enquiry` | Balance, PAN, PANToken, AuthenticatedCollection, RequestForDebit, AccountValidation, MasterPassQuickResponseCode, DynamicCurrencyConversion |
| `Security` | GetDevicePINKey |

---

### 11.2 Common Parameters

| Parameter | Description | Node Type | Data Type | Length |
|-----------|-------------|-----------|-----------|--------|
| `Amount` | Transaction value in smallest currency unit (e.g., cents) | tag | N | 0–12 |
| `Currency` | ISO 4217 currency code (e.g., `ZAR`, `USD`, `ZWG`) | tag | AN | 3 |
| `PAN` | Primary Account Number (card number). Output is masked: `4242........4242` | tag | N. | — |
| `ExpiryDate` | Card expiry. Format: `MMYY` or `MMYYYY` | tag | N | 4–6 |
| `CardSecurityCode` | CVV2 / CVC2 / CVV (3-4 digits on back of card) | tag | N | 3–4 |
| `MerchantReference` | Your unique order/reference ID | tag | String | 0–64 |
| `MerchantTrace` | Your unique request trace ID | tag | AN | — |
| `AuthorisationCode` | Bank-issued authorisation code | tag | AN | 0–6 |
| `TransactionIndex` | iVeri-allocated token linking related transactions | tag | GUID | — |
| `PANFormat` | How the PAN is provided: `PAN`, `TransactionIndex`, `Track2`, `MSISDN` | tag | String | — |
| `CardholderName` | Name as embossed on the card | tag | String | 50 |
| `CardholderEmail` | Cardholder email address | tag | String | 125 |
| `BudgetPeriod` | Months to pay off: 0, 3, 6, 9, 12, 18, 24, 36 | tag | N | 0–2 |
| `DisplayAmount` | Human-readable amount (e.g., `R 50.00`) | tag | String | 30 |
| `Terminal` | Merchant terminal identifier for reporting | tag | String | — |
| `ReconReference` | Reconciliation reference returned with transaction | tag | String | — |
| `Track2` | Card track 2 data from magnetic stripe (card present) | tag | String | — |
| `MSISDN` | Mobile number for mobile money transactions | tag | String | — |
| `VisaCheckoutCallID` | Visa Checkout transaction ID | tag | String | — |
| `ForeignAmount` | Amount in foreign currency (DCC transactions) | tag | N | — |
| `ForeignCurrency` | ISO 4217 code for foreign currency | tag | AN | 3 |
| `ForeignExchangeID` | DCC rate quote identifier | tag | GUID | — |
| `CardHolderPresence` | Comma-separated values: `CardNotPresent`, `CIT`, `MIT`, `COF`, `Recurring`, `MOTO`, `SecureChannel`, `ThreeDSecure`, `ThreeDSecureAttempted`, `eCommerce` | tag | String | — |
| `OrderDescription` | Brief description of purchase | tag | String | 250 |
| `AllowBudgetPeriod` | `true` = show budget period on payment form | tag | Boolean | — |
| `RequestExpiryDate` | Expiry for RequestForDebit link (epoch timestamp) | tag | N | 8 |
| `CreateTransactionUrl` | `true` = return URL; `false` = send email | tag | Boolean | — |
| `TransactionUrl` | Returned hosted payment page URL | tag | String | 225 |

**Card Detail Parameters (response only):**

| Parameter | Description |
|-----------|-------------|
| `Association` | Card network: VISA, Mastercard, Amex |
| `Bin` | Bank Identification Number (first 2–8 digits) |
| `CardType` | Type: Credit, Debit, Maestro, Electron |
| `Issuer` | Issuing bank name |
| `Jurisdiction` | `International` or local country |

---

### 11.3 Result Parameters

Every response contains a `Result` object:

| Parameter | Description |
|-----------|-------------|
| `Status` | **`0`** = Successful · **`-1`** = Unsuccessful · **`1`** = Successful with warning |
| `Code` | Numeric result code (see [Result Codes](#25-result-codes--error-handling)) |
| `Description` | Human-readable description (populated on failure/warning) |
| `Source` | Which system generated the result |
| `AppServer` | iVeri application server that processed the request |
| `DBServer` | iVeri database server |
| `Gateway` | Gateway name |
| `AcquirerCode` | Acquirer-specific response code (`00` = approved) |
| `AcquirerDescription` | Acquirer-specific description |

---

## 12. Transaction Examples

### 12.1 Sale / Debit with PAN (Card Not Present)

A direct payment using full card details. The most common ecommerce transaction.

**REST Request:**
```json
{
  "Version": "2.0",
  "CertificateID": "{5c4b9c74-0063-4240-9cff-f730675c5bd0}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Transaction": {
    "ApplicationID": "{d8d5a94-8fa0-428d-a539-3a5baf166f7f}",
    "Command": "Debit",
    "Mode": "Test",
    "MerchantReference": "ORDER-20221108-001",
    "MerchantTrace": "TRACE-001",
    "Currency": "ZAR",
    "Amount": "5000",
    "ExpiryDate": "1025",
    "PAN": "4242424242424242",
    "CardSecurityCode": "183"
  }
}
```

**REST Response (success):**
```json
{
  "Version": "2.0",
  "Direction": "Response",
  "Transaction": {
    "MerchantReference": "ORDER-20221108-001",
    "Amount": "5000",
    "AuthorisationCode": "543305",
    "CCNumber": "4242........4242",
    "Currency": "ZAR",
    "ExpiryDate": "102025",
    "TransactionIndex": "{7C256903-9097-41AE-81B6-54681B33301F}",
    "MerchantName": "iVeri Payment Technology",
    "MerchantUSN": "7771777",
    "Acquirer": "NBPostilionNBSouthAfrica",
    "AcquirerReference": "95702:04641684",
    "AcquirerDate": "20221229",
    "AcquirerTime": "102825",
    "DisplayAmount": "R 50.00",
    "BIN": "4",
    "Association": "VISA",
    "PAN": "4242........4242",
    "PANMode": "Keyed",
    "ApplicationID": "{D8D5A94-8FA0-428D-A539-3A5BAF166F7F}",
    "Command": "Debit",
    "Mode": "Test",
    "RequestID": "{B6308E50-4337-4DFE-A0DC-A4B3C4732139}",
    "Result": {
      "Status": "0",
      "Code": "0",
      "Description": "",
      "Gateway": "Nedbank",
      "AcquirerCode": "00",
      "AcquirerDescription": ""
    }
  }
}
```

> **Important:** Save the `TransactionIndex` from the response. It is your iVeri token and is needed for refunds, voids, and recurring payments.

---

**SOAP Request:**
```xml
<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:xsd="http://www.w3.org/2001/XMLSchema"
  xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <Execute xmlns="http://iveri.com/">
      <validateRequest>false</validateRequest>
      <protocol>V_XML</protocol>
      <protocolVersion>7.0</protocolVersion>
      <request>
        &lt;V_XML Version="2.0" CertificateID="cf4b7e7a-4fec-43b4-a2cb-221263c0a34b"
          ProductType="Enterprise" ProductVersion="iVeriWebService" Direction="Request"&gt;
          &lt;Transaction ApplicationID="e7c523a4-7da7-4e59-b888-569fe65c535b"
            Command="Debit" Mode="Test"&gt;
            &lt;MerchantTrace&gt;240X5681EEE&lt;/MerchantTrace&gt;
            &lt;Amount&gt;5000&lt;/Amount&gt;
            &lt;Currency&gt;ZAR&lt;/Currency&gt;
            &lt;ExpiryDate&gt;042024&lt;/ExpiryDate&gt;
            &lt;MerchantReference&gt;ORDER-20221108-001&lt;/MerchantReference&gt;
            &lt;CardSecurityCode&gt;183&lt;/CardSecurityCode&gt;
            &lt;PAN&gt;4242424242424242&lt;/PAN&gt;
          &lt;/Transaction&gt;
        &lt;/V_XML&gt;
      </request>
    </Execute>
  </soap:Body>
</soap:Envelope>
```

---

### 12.2 Authorisation with PAN

Reserve funds without capturing. Used for pre-authorisations.

```json
{
  "Version": "2.0",
  "CertificateID": "{cert-id}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Transaction": {
    "ApplicationID": "{app-id}",
    "Command": "Authorisation",
    "Mode": "Test",
    "MerchantReference": "HOTEL-BOOKING-001",
    "Currency": "ZAR",
    "Amount": "50000",
    "ExpiryDate": "1025",
    "PAN": "4242424242424242",
    "CardSecurityCode": "123"
  }
}
```

Response returns a `TransactionIndex`. Use it later for:
- **Debit** (capture) — `Command: "Debit"`, `PANFormat: "TransactionIndex"`
- **AuthorisationReversal** — release the hold

---

### 12.3 Credit / Refund with TransactionIndex

Refund a previously completed transaction. The `TransactionIndex` from the original debit links the refund.

```json
{
  "Version": "2.0",
  "CertificateID": "{cert-id}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Transaction": {
    "ApplicationID": "{app-id}",
    "Command": "Credit",
    "Mode": "Test",
    "MerchantReference": "REFUND-ORDER-001",
    "Currency": "ZAR",
    "Amount": "5000",
    "ExpiryDate": "1025",
    "PANFormat": "TransactionIndex",
    "PAN": "4242........4242",
    "TransactionIndex": "{7C256903-9097-41AE-81B6-54681B33301F}"
  }
}
```

For a **standalone refund** (not linked to original), use `Credit with PAN` and provide full card details.

---

### 12.4 Void

Cancel a transaction shortly after it was created.

```json
{
  "Version": "2.0",
  "CertificateID": "{cert-id}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Transaction": {
    "ApplicationID": "{app-id}",
    "Command": "Void",
    "Mode": "Test",
    "OriginalRequestID": "{original-request-id}",
    "OriginalMerchantTrace": "original-trace-value",
    "MerchantReference": "VOID-ORDER-001"
  }
}
```

> **Note:** Void must be done quickly after the original transaction. Use Credit for refunds after settlement.

---

### 12.5 Transaction Status Query

Check the status of a transaction by MerchantReference or TransactionIndex.

```json
{
  "Version": "2.0",
  "CertificateID": "{cert-id}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Transaction": {
    "ApplicationID": "{app-id}",
    "Command": "TransactionStatus",
    "Mode": "Test",
    "MerchantReference": "ORDER-20221108-001"
  }
}
```

You can also query by `TransactionIndex` or `RequestID`.

---

## 13. Payment Links — RequestForDebit (DiVert)

Generate a hosted payment link that you share with the customer. The customer clicks the link, enters card details on iVeri's secure page, and iVeri handles the payment.

**Use case:** Payment via WhatsApp, SMS, email, QR code — no card data touches your server.

### Request

```json
{
  "Version": "2.0",
  "CertificateID": "{cert-id}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Enquiry": {
    "ApplicationID": "{app-id}",
    "Command": "RequestForDebit",
    "Mode": "Test",
    "MerchantReference": "ORDER-LINK-001",
    "MerchantTrace": "TRACE-LINK-001",
    "Amount": "50000",
    "Currency": "ZAR",
    "CardholderName": "John Doe",
    "CardholderEmail": "john@example.com",
    "OrderDescription": "School fees Q2 2024",
    "RequestExpiryDate": "1714392000",
    "CreateTransactionUrl": "true",
    "AllowBudgetPeriod": "false"
  }
}
```

**Key fields:**

| Field | Description |
|---|---|
| `RequestExpiryDate` | Unix epoch timestamp when the link expires. Set to `0` for never expires, or omit for 30-minute default. |
| `CreateTransactionUrl` | `"true"` = return a URL · `"false"` = send an email to `CardholderEmail` |
| `AllowBudgetPeriod` | `"true"` = show instalment options on the payment form |

### Response

```json
{
  "Version": "2.0",
  "Direction": "Response",
  "Enquiry": {
    "Command": "RequestForDebit",
    "Mode": "Test",
    "RequestID": "{E7AF107F-C9F6-4086-927D-935368B504EE}",
    "TransactionUrl": "https://portal.nedsecure.co.za/pay/abc123xyz",
    "TransactionIndex": "{TXN-GUID}",
    "Result": {
      "Status": "0",
      "Code": "0",
      "Description": ""
    }
  }
}
```

**`TransactionUrl`** is the payment link to share with the customer.

### Complete Flow

```
1. Your server calls RequestForDebit → receives TransactionUrl
2. You send TransactionUrl to customer (via WhatsApp / email / SMS)
3. Customer opens the link → enters card details on iVeri's hosted page
4. iVeri processes the payment
5. iVeri posts OOB notification to your registered webhook URL
6. You receive notification → update order status
```

---

## 14. Out-of-Band (OOB) Transaction Notifications (Webhooks)

iVeri pushes transaction results to your server when a payment completes (or fails). This is called an **Out-of-Band (OOB) notification**.

### Prerequisites

1. Implement a HTTPS endpoint that accepts POST requests
2. Your URL must support **TLS 1.2**
3. Contact iVeri support at `assist@iveri.co.za` to:
   - Enable OOB on your Application ID
   - Register your callback URL

### What iVeri Sends

iVeri POSTs to your URL with this body:

```json
{
  "message": "<base64-encoded VXML string>"
}
```

The `message` field contains a base64-encoded VXML response — the same format as a standard transaction response.

### Decoding the Notification

```javascript
// Node.js example
function decodeOobNotification(body) {
  const base64Vxml = body.message;
  const vxmlString = Buffer.from(base64Vxml, 'base64').toString('utf-8');
  // vxmlString is now the VXML response XML
  // Parse it to extract transaction result
  return parseVxml(vxmlString);
}
```

```csharp
// C# example
public string TransactionResponse(Response_message message)
{
    string response = message.message;
    dynamic dynJson = JsonConvert.DeserializeObject(response);
    string deserialized_response = dynJson.Response;
    byte[] response_data = Convert.FromBase64String(deserialized_response);
    string decoded_response = Encoding.ASCII.GetString(response_data);
    // decoded_response is now the VXML XML string
    return decoded_response;
}
```

### Decoded VXML — Successful Payment

```xml
<V_XML Version="2.0" Direction="Response">
  <Transaction
    ApplicationID="{APP-GUID}"
    Command="Debit"
    Mode="Test"
    RequestID="{REQ-GUID}">
    <Result Status="0" Code="0" Description=""
            AppServer="APP01" DBServer="DB01"
            Gateway="Nedbank" AcquirerCode="00" AcquirerDescription="" />
    <MerchantReference>ORDER-20221108-001</MerchantReference>
    <Amount>5000</Amount>
    <Currency>ZAR</Currency>
    <TransactionIndex>{7C256903-9097-41AE-81B6-54681B33301F}</TransactionIndex>
    <AuthorisationCode>543305</AuthorisationCode>
    <CCNumber>4242........4242</CCNumber>
    <AcquirerDate>20221229</AcquirerDate>
    <AcquirerTime>102825</AcquirerTime>
    <DisplayAmount>R 50.00</DisplayAmount>
  </Transaction>
</V_XML>
```

### Decoded VXML — Failed Payment

```xml
<V_XML Version="2.0" Direction="Response">
  <Transaction RequestID="{REQ-GUID}" ...>
    <Result Status="-1" Code="4" Description="Denied"
            AcquirerCode="05" AcquirerDescription="Do not honour" />
    <MerchantReference>ORDER-20221108-002</MerchantReference>
  </Transaction>
</V_XML>
```

### What to Extract

| VXML Field | Where it is | Meaning |
|---|---|---|
| `Result/@Status` | `<Result Status="...">` attribute | `0` = success, `-1` = failed |
| `RequestID` | `<Transaction RequestID="...">` attribute | iVeri unique ID — use for dedup |
| `MerchantReference` | `<MerchantReference>` element | Your original order reference |
| `TransactionIndex` | `<TransactionIndex>` element | iVeri token for future use |
| `Amount` | `<Amount>` element | Transaction amount in cents |
| `Currency` | `<Currency>` element | Currency code |
| `AuthorisationCode` | `<AuthorisationCode>` element | Bank approval code |

### Implementation Checklist

- [ ] Your endpoint is HTTPS with TLS 1.2
- [ ] Register URL with iVeri support
- [ ] Enable OOB on your Application ID
- [ ] Return `HTTP 200 OK` within a few seconds (acknowledge first, process async)
- [ ] Implement deduplication using `RequestID` (gateway may retry)
- [ ] Parse the base64 VXML and extract the `Result Status`

---

## 15. Tokenization

Tokenization replaces sensitive card data with a safe token that can be used for future payments.

### 15.1 iVeri Tokens (TransactionIndex)

Every successful transaction returns a `TransactionIndex` GUID. This is iVeri's own token.

**How to use for a repeat payment:**

```json
{
  "Version": "2.0",
  "CertificateID": "{cert-id}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Transaction": {
    "ApplicationID": "{app-id}",
    "Command": "Debit",
    "Mode": "Test",
    "MerchantReference": "REPEAT-ORDER-002",
    "Currency": "ZAR",
    "Amount": "5000",
    "ExpiryDate": "1025",
    "PAN": "4242........4242",
    "PANFormat": "TransactionIndex",
    "TransactionIndex": "{7C256903-9097-41AE-81B6-54681B33301F}"
  }
}
```

**What to store in your database per customer card:**

```
TransactionIndex   → {7C256903-9097-41AE-81B6-54681B33301F}
PAN (masked)       → 4242........4242
ExpiryDate         → 102025
```

**Get a token without charging (PANToken enquiry):**

```json
{
  "Version": "2.0",
  "CertificateID": "{cert-id}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Enquiry": {
    "ApplicationID": "{app-id}",
    "Command": "PANToken",
    "Mode": "Test",
    "MerchantReference": "TOKEN-REQ-001",
    "PAN": "4242424242424242",
    "ExpiryDate": "1025"
  }
}
```

Response returns `TransactionIndex` without any funds movement.

---

### 15.2 Network Tokens (Visa / Mastercard)

Visa and Mastercard offer their own tokenization. The card network replaces the PAN with a network token (DPAN) that can be used across the payment ecosystem.

**Two flows:**

**Flow A — Merchant has their own Network Token (from Visa/MC directly):**

```
Merchant ──(Network Token + TAVV)──▶ iVeri ──▶ Acquirer ──▶ Card Network ──▶ Issuer
```

```json
{
  "Transaction": {
    "Command": "Debit",
    "PAN": "<network-token>",
    "ExpiryDate": "<token-expiry>",
    "CardHolderAuthenticationID": "<TAVV>",
    "ElectronicCommerceIndicator": "SecureChannel",
    "CardHolderPresence": "COF, SecureChannel",
    "Cryptogram": "<cryptogram>",
    "WalletProvider": "GooglePay"
  }
}
```

**Flow B — Merchant has iVeri Token, iVeri manages network token provisioning:**

```
Merchant ──(TransactionIndex)──▶ iVeri ──(TokenRequest with PAN)──▶ Card Network
                                         ◄──(Network Token)────────────────────────
iVeri maps: TransactionIndex → Network Token
iVeri ──(Payment with Network Token)──▶ Acquirer ──▶ Card Network ──▶ Issuer
```

```json
{
  "Transaction": {
    "Command": "Debit",
    "PAN": "4242........4242",
    "ExpiryDate": "1025",
    "PANFormat": "TransactionIndex",
    "TransactionIndex": "{your-iveri-token}",
    "CardHolderPresence": "COF"
  }
}
```

**Network Token Parameters by transaction type:**

| Parameter | Non-3DS | 3DS | Notes |
|---|---|---|---|
| `PAN` | Network Token | Network Token | As returned by network scheme |
| `ExpiryDate` | Token expiry | Token expiry | As returned by network scheme |
| `CardHolderAuthenticationID` | TAVV | XID | TAVV for non-3DS; XID for 3DS |
| `ElectronicCommerceIndicator` | `SecureChannel` | ECI value | e.g., `ThreeDSecure` |
| `CardHolderPresence` | `COF, SecureChannel` | `COF` | — |
| `CardHolderAuthenticationData` | — | CAVV | For 3DS transactions |
| `WalletProvider` | Required for MDES | Required for MDES | `SamsungPay`, `GooglePay`, `ApplePay`, `MasterPass` |
| `Cryptogram` | Cryptogram from MDES | — | MDES transactions |

---

### 15.3 Card on File (COF)

Card on File is when a customer consents to store their card details for future payments.

**First-time transaction** (customer initiates, 3DS):
1. Process Debit with full PAN + 3DS data
2. Save `TransactionIndex`, masked `PAN`, `ExpiryDate` from response

**Subsequent COF transaction** (merchant can initiate):
```json
{
  "Transaction": {
    "Command": "Debit",
    "PAN": "4242........4242",
    "ExpiryDate": "1025",
    "PANFormat": "TransactionIndex",
    "TransactionIndex": "{saved-token}",
    "CardHolderPresence": "COF",
    "CardHolderAuthenticationData": "...",
    "ElectronicCommerceIndicator": "ThreeDSecure"
  }
}
```

---

## 16. CIT / MIT Indicators

iVeri (in collaboration with Nedbank) requires explicit indicators for who initiated the transaction.

### CIT — Cardholder Initiated Transaction

The customer is present and actively initiating the payment.

| Scenario | `CardHolderPresence` Value | Notes |
|---|---|---|
| Ecommerce (no 3DS) | `CIT, COF, SecureChannel` | COF only if using stored card |
| Ecommerce (with 3DS) | `CIT, COF` | 3DS must be enabled and triggered |
| MOTO | `MOTO, SecureChannel` | Mail/telephone order |

### MIT — Merchant Initiated Transaction

The merchant initiates the charge on behalf of the customer (no customer present).

| Scenario | `CardHolderPresence` Value | Notes |
|---|---|---|
| Recurring (scheduled) | `MIT, Recurring, SecureChannel` | Scheduled recurring; omit COF |
| Recurring (unscheduled) | `MIT, COF, Recurring, SecureChannel` | Unscheduled; include COF |
| Adhoc (merchant-initiated) | `MIT, COF, SecureChannel` | e.g., re-billing a failed payment |

> **Merchant Profile Requirements:**
> - For scheduled recurring: `Recurring` must be enabled on the Application ID
> - Contact iVeri support to configure your profile

---

## 17. Recurring Payments

Recurring payments allow merchants to automatically charge customers on a schedule (subscriptions, school fees, utilities, etc.).

### Setup

1. **First transaction** — cardholder initiates and authenticates (3DS recommended)
2. **Store the token** — save `TransactionIndex`, masked `PAN`, `ExpiryDate` from response
3. **Subsequent transactions** — merchant initiates using the saved token

### First Transaction (Cardholder Initiated)

Process a normal `Debit with PAN`. Store the `TransactionIndex` from the response.

### Subsequent Recurring Transaction

```json
{
  "Version": "2.0",
  "CertificateID": "{cert-id}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Transaction": {
    "ApplicationID": "{recurring-app-id}",
    "Command": "Debit",
    "Mode": "Test",
    "MerchantReference": "SUBSCRIPTION-MONTH-2",
    "Currency": "ZAR",
    "Amount": "1600",
    "ExpiryDate": "1230",
    "PAN": "4242........4242",
    "CardHolderPresence": "COF, Recurring",
    "PANFormat": "TransactionIndex",
    "TransactionIndex": "{saved-transactionindex}"
  }
}
```

**Response confirms:**
```json
{
  "Transaction": {
    "PANMode": "Tokenized",
    "CardHolderPresence": "CardNotPresent, COF, Recurring",
    "Result": { "Status": "0" }
  }
}
```

### Batch Processing

For high volume recurring, use the batch file upload (see [File Transfer Commands](#24-file-transfer-commands)).

---

## 18. 3D Secure 2 (3DS2)

3D Secure 2 is the latest EMVCo standard for authenticating online card payments. It:
- Reduces fraud
- Provides liability shift to the issuer on authenticated transactions
- Supports **frictionless** flows (no OTP required) and **challenged** flows (OTP/biometric)

**Supported schemes:**
- Verified by Visa (VbV)
- SecureCode by Mastercard
- SafeKey by American Express
- UPOP by UnionPay
- Protect Buy by Diners

### 18.1 Integration via iVeri Gateway

iVeri acts as a 3DS proxy. You submit 3DS requests to iVeri's endpoint; iVeri communicates with the 3DS provider on your behalf.

**Endpoint:** `POST https://[portal]/threedsecure/EnrollmentInitial`
**Format:** FormData (not JSON)

**Prerequisites:**
1. Request a certificate in the iVeri Backoffice
2. Contact `assist@iveri.co.za` to enable 3DS2 on your Application ID
3. Use test cards from the 3DS2 test suite (see [Test Cards](#186-3ds2-test-cards))

---

### 18.2 Integration via Your Own 3DS Vendor

If you use your own 3DS vendor (MPI):
1. Complete 3DS authentication with your vendor
2. Receive 3DS result data (CAVV, XID/ECI, DSTransID)
3. Include 3DS data in your Debit/Authorisation request to iVeri

---

### 18.3 3DS2 Form Post

Submit a form POST from the customer's browser to the iVeri 3DS endpoint.

```html
<form name="ThreeDS" method="post"
      action="https://portal.nedsecure.co.za/threedsecure/EnrollmentInitial">
  <input type="hidden" name="ApplicationID"
         value="{851282c8-194c-42da-a09b-333160959e39}" />
  <input type="hidden" name="ReturnUrl"
         value="https://yoursite.com/payment/3ds-result" />
  <input type="hidden" name="Amount"     value="2000" />
  <input type="hidden" name="Currency"   value="ZAR" />
  <input type="hidden" name="MerchantReference" value="3DS2:20290920.001" />
  <input type="hidden" name="PAN"        value="5163426869252246" />
  <input type="hidden" name="ExpiryDate" value="012027" />
  <input type="submit" value="Pay Now" />
</form>
```

After 3DS completes, iVeri posts the result back to your `ReturnUrl`. If `ResultCode = 0`, proceed with the Debit/Auth.

**3DS Parameters:**

| Parameter | M/O | Description |
|---|---|---|
| `ReturnUrl` | M | Your page to receive the 3DS result |
| `ApplicationID` | M | Your merchant Application ID |
| `MerchantReference` | M | Your unique order reference |
| `Amount` | M | Amount in cents |
| `Currency` | M | ISO currency code |
| `PAN` | M | Card number (or masked PAN if using token) |
| `ExpiryDate` | M | Card expiry |
| `CardSecurityCode` | O | CVV |
| `PANFormat` | M (token) | `TransactionIndex` if using stored token |
| `TransactionIndex` | M (token) | iVeri token from previous transaction |

**3DS Response fields (posted to ReturnUrl):**

| Parameter | Description |
|---|---|
| `ResultCode` | `0` = proceed with payment; negative = do not proceed |
| `ResultDescription` | Human-readable result |
| `JWT` | JSON Web Token for the 3DS session |
| `CardHolderAuthenticationID` | XID — include in subsequent Debit/Auth |
| `CardHolderAuthenticationData` | CAVV — include in subsequent Debit/Auth |
| `ElectronicCommerceIndicator` | ECI — include in subsequent Debit/Auth |
| `ThreeDSecure_DSTransID` | Directory Server Transaction ID |
| `ThreeDSecure_ProtocolVersion` | 3DS protocol version used |

---

### 18.4 3DS2 Pop-Up Method

Requires jQuery and Bootstrap on your page.

```javascript
// Step 1: Initialize
$(document).ready(function () {
  tdsboxInitialise('[portal-domain]', tdsboxComplete);
});

// Step 2: Trigger popup
function loadModal() {
  var jsonObject = {
    ApplicationID: "{app-id}",
    MerchantReference: "ORDER-001",
    Amount: "2000",
    Currency: "ZAR",
    PAN: "4242424242424242",
    ExpiryDate: "1025"
  };
  tdsboxSubmit(JSON.stringify(jsonObject));
}

// Step 3: Handle result
function tdsboxComplete(data) {
  var result = JSON.parse(data);
  if (result.ResultCode === 0) {
    // Proceed with payment
  }
}
```

---

### 18.5 Debit/Auth with 3DS Data

After a successful 3DS authentication, submit the payment with 3DS fields:

```json
{
  "Version": "2.0",
  "CertificateID": "{cert-id}",
  "ProductType": "Enterprise",
  "ProductVersion": "WebAPI",
  "Direction": "Request",
  "Transaction": {
    "ApplicationID": "{app-id}",
    "Command": "Debit",
    "Mode": "Test",
    "MerchantReference": "3DS2:ORDER-001",
    "Currency": "ZAR",
    "Amount": "10000",
    "ExpiryDate": "0929",
    "PAN": "4069........9137",
    "PANFormat": "TransactionIndex",
    "TransactionIndex": "{D4AAEDFC-6C60-4E00-8AF1-67FB760DCF49}",
    "CardHolderPresence": "COF",
    "CardHolderAuthenticationID": "+9z/hOi4392ov0GJd2AEYIPQP8g=",
    "CardHolderAuthenticationData": "AAEBApN3IgAAAAPocQNYdISCkYQ=",
    "ElectronicCommerceIndicator": "ThreeDSecure",
    "ThreeDSecure_DSTransID": "3ee1816c-80b5-4cf3-933a-e5a258019d60",
    "ThreeDSecure_AuthenticationType": "01",
    "ThreeDSecure_ProtocolVersion": "2.1.0"
  }
}
```

**3DS Auth/Debit Parameters:**

| Parameter | M/O | Description |
|---|---|---|
| `CardHolderAuthenticationID` | O | XID — unique ID from 3DS process |
| `CardHolderAuthenticationData` | **M** | CAVV or UCAF — authentication verification value |
| `ElectronicCommerceIndicator` | **M** | `ThreeDSecure` (ECI 05/02) · `ThreeDSecureAttempted` (06/01) · `SecureChannel` (07) |
| `ThreeDSecure_ProtocolVersion` | **M** | Protocol version, e.g., `2.1.0` |
| `ThreeDSecure_DSTransID` | **M** | Directory Server Transaction ID |
| `ThreeDSecure_AuthenticationType` | O | Authentication method code, e.g., `"01"` |
| `ThreeDSecure_VEResEnrolled` | O | `Y` · `N` · `U` — enrollment status |

---

### 18.6 3DS2 Test Cards

#### BANKSERV (South Africa / Kenya)

| Scenario | Test Cards | Action |
|---|---|---|
| Frictionless Full Auth ✅ | Visa: `4070426536557386`, `4069421358347845` · MC: `5163426869252246` | Proceed with payment |
| Frictionless Attempted ✅ | MC: `5163426869252246`, `518935428295934` | Proceed with payment |
| Challenged Full Auth ✅ | Visa: `4070427646039018` | Proceed (complete OTP challenge) |
| Failed Frictionless ❌ | MC: `5178872338408971` · Diners: `36135234130393` | Do NOT proceed |

#### CYBERSOURCE

| Scenario | Test Cards | Action |
|---|---|---|
| Frictionless Full Auth ✅ | Visa: `4456530000001005` · MC: `5200000000001005` | Proceed with payment |
| Unsuccessful ❌ | Visa: `4456530000001013` · MC: `5200000000001013` | Do NOT proceed — ask for another card |
| Attempts Processing | Visa: `4456530000001021` · MC: `5200000000001021` | Do NOT proceed |

> **Test card rules:** CVV not required for 3DS test cards. Expiry must be current or future date.

---

## 19. Mobile Payment Methods

### 19.1 EcoCash (Zimbabwe)

Customers pay using their EcoCash mobile wallet. Available only in Zimbabwe.

**How it works:** Concatenate the EcoCash BIN with the customer's registered mobile number to form the `PAN`.

```json
{
  "Transaction": {
    "Command": "Debit",
    "Mode": "Live",
    "MerchantReference": "ECOCASH-ORDER-001",
    "Currency": "ZWG",
    "Amount": "330",
    "ExpiryDate": "1228",
    "PAN": "9100120773501244"
  }
}
```

> - `PAN` = EcoCash BIN + customer's EcoCash mobile number
> - `ExpiryDate` must be current or future date
> - Currency: `ZWG` (Zimbabwe Gold)
> - Register with CBZ Bank (Zimbabwe) to accept EcoCash

---

### 19.2 MasterPass / QR Code

Generate QR codes that customers scan with the MasterPass app to pay.

**Actions:**

| Action | Description |
|---|---|
| `CreateCode` | Generate a new payment QR code |
| `QueryCode` | Check the status of a code |
| `DeleteCode` | Delete a code |
| `UpdateCodeAmount` | Update the amount on a code |
| `BlockCode` | Temporarily block a code |
| `UnblockCode` | Re-enable a blocked code |

**Create Code Example:**

```json
{
  "Enquiry": {
    "ApplicationID": "{app-id}",
    "Command": "MasterPassQuickResponseCode",
    "Mode": "Live",
    "MasterPassMerchantID": "your-merchant-id",
    "MasterPassAction": "CreateCode",
    "Currency": "ZAR",
    "MerchantReference": "QR-ORDER-001",
    "Amount": "1075",
    "MasterPassShortDescription": "Basket of goods"
  }
}
```

Response returns `MasterPassCode` — use this to generate the QR code image and `MasterPassCodeExpiryDate` (epoch).

---

### 19.3 Visa Checkout

**Flow:**

1. Customer selects Visa Checkout on your page
2. You trigger the Visa Lightbox popup
3. Customer logs in and selects a saved card
4. Visa returns a **Call ID** (temporary token — card data never exposed to you)
5. You send the Call ID to iVeri
6. iVeri fetches encrypted payload from Visa using Call ID
7. iVeri decrypts and processes the payment
8. You update Visa with the transaction result

```json
{
  "Transaction": {
    "Command": "Debit",
    "Mode": "Test",
    "VisaCheckoutCallID": "call-id-from-visa-lightbox",
    "Amount": "5000",
    "Currency": "ZAR",
    "MerchantReference": "VCO-ORDER-001"
  }
}
```

> This functionality must be enabled by your acquirer. Not available by default.

---

### 19.4 Google Pay

iVeri provides a JavaScript SDK for Google Pay integration.

**Integration Steps:**

```javascript
// Step 1: Initialize the Google Pay handler
gpay.init("https://portal.iveri.net", gpayParams, (err, result) => {
  if (err) console.error("Google Pay failed:", err);
  else console.log("Google Pay tokenized data:", result);
});
```

**Step 2:** Render the Google Pay button in your page (`<div id="gpay-container"></div>`).

**Step 3:** Handle the callback — iVeri returns tokenized payment data:

```json
{
  "CardNumber": "4242........4242",
  "CardExpiry": "1025",
  "TransactionIndex": "{A622EDC3-743E-4E57-8354-86DAB1848AE1}",
  "threeDSecureData": {
    "electronicCommerceIndicator": "ThreeDSecure",
    "cardHolderAuthenticationData": "AAABCHIkAQAAAANWlyQBAAAAAAA="
  }
}
```

**Step 4:** Post payment to iVeri using tokenized data:

```json
{
  "Transaction": {
    "Command": "Debit",
    "Mode": "Test",
    "PAN": "4895........9709",
    "ExpiryDate": "0929",
    "CardHolderPresence": "CIT, COF",
    "PANFormat": "TransactionIndex",
    "TransactionIndex": "{A622EDC3-743E-4E57-8354-86DAB1848AE1}",
    "CardHolderAuthenticationID": "+9z/hOi4392ov0GJd2AEYIPQP8g=",
    "CardHolderAuthenticationData": "AAEBApN3IgAAAAPocQNYdISCkYQ=",
    "ElectronicCommerceIndicator": "ThreeDSecure"
  }
}
```

**Going Live with Google Pay:**
- Replace Test `ApplicationID` with Live `ApplicationID` in the `gpay.init` call
- Change `Mode` from `TEST` to `LIVE` in transaction requests

---

## 20. Dynamic Currency Conversion (DCC)

DCC lets international cardholders pay in their home currency at the point of sale.

**Flow:**
1. Query the DCC rate using card PAN and amount
2. Present the rate to the customer
3. Process the transaction in the customer's chosen currency

**Step 1 — Rate Request:**

```json
{
  "Enquiry": {
    "ApplicationID": "{app-id}",
    "Command": "DynamicCurrencyConversion",
    "Mode": "Live",
    "MerchantReference": "DCC-RATE-001",
    "Currency": "ZAR",
    "Amount": "5000",
    "ExpiryDate": "1225",
    "PAN": "5185520050000010"
  }
}
```

**Step 1 — Rate Response:**

```json
{
  "Enquiry": {
    "Currency": "ZAR",
    "Amount": "5000",
    "ForeignExchange": {
      "ForeignExchangeItem": [{
        "ForeignExchangeID": "{3056511A-360E-4C57-8437-4BEBE5CF0CD4}",
        "ForeignExchangeProvider": "Fexco",
        "BaseCurrency": "ZAR",
        "BaseAmount": "50.00",
        "ForeignCurrency": "KES",
        "ForeignAmount": "405.29",
        "ExchangeRate": "8.1058",
        "ExpiryDateTime": "2023-12-30 15:10:21",
        "MarginPercentage": "3.5",
        "Source": "REUTERS WHOLESALE INTERBANK"
      }]
    },
    "Result": { "Status": "0" }
  }
}
```

**Step 2 — Process in foreign currency:**

```json
{
  "Transaction": {
    "Command": "Debit",
    "Currency": "ZAR",
    "Amount": "5000",
    "ForeignAmount": "40529",
    "ForeignCurrency": "KES",
    "ForeignExchangeID": "{3056511A-360E-4C57-8437-4BEBE5CF0CD4}",
    "PAN": "5185520050000010",
    "ExpiryDate": "1225"
  }
}
```

---

## 21. Multi-Currency Pricing (MCP)

Similar to DCC but for multi-currency pricing scenarios. Same command pattern as DCC — use `Command: "MultiCurrencyPricing"`.

---

## 22. Marketplaces

A marketplace processes payments on behalf of multiple retailers.

**Requirements:**
1. Register a merchant account with an acquiring bank
2. The acquiring bank registers you with card networks
3. On each transaction, identify the retailer as `"Local"` or `"Foreign"` via `ForeignRetailIndicator`

```json
{
  "Transaction": {
    "Command": "Debit",
    "ApplicationID": "{marketplace-app-id}",
    "MerchantReference": "MARKETPLACE-ORDER-001",
    "Amount": "1000",
    "Currency": "ZAR",
    "PAN": "4242424242424242",
    "ExpiryDate": "1227",
    "ForeignRetailIndicator": "Foreign"
  }
}
```

| `ForeignRetailIndicator` | Meaning |
|---|---|
| `"Local"` | Retailer is in the same country as marketplace |
| `"Foreign"` | Retailer is outside the marketplace's country |

---

## 23. Payment Facilitator (PayFac)

A PayFac onboards sub-merchants and processes payments on their behalf. Each transaction must include sub-merchant data.

**Configuration:** PAYFac must be configured on iVeri + have an Enterprise Application ID with sub-merchant data allowances enabled.

**Sub-Merchant Parameters:**

| Parameter | Description |
|---|---|
| `MerchantCity` | Sub-merchant city |
| `MerchantName` | Sub-merchant trading name |
| `MerchantRegion` | Sub-merchant state/province |
| `MerchantPostalCode` | Sub-merchant postal code |
| `MerchantSubID` | Unique sub-merchant ID allocated by the PayFac |
| `MerchantAddress` | Sub-merchant physical address |
| `MerchantCategoryCode` | Sub-merchant business type (MCC) |

**Example Transaction with Sub-Merchant Data:**

```json
{
  "Transaction": {
    "ApplicationID": "{payfac-app-id}",
    "Command": "Debit",
    "Mode": "Test",
    "MerchantReference": "PAYFAC-ORDER-001",
    "Amount": "300",
    "Currency": "ZAR",
    "PAN": "4242424242424242",
    "ExpiryDate": "1023",
    "MerchantCategoryCode": "5311",
    "MerchantCity": "Durban",
    "MerchantRegion": "KZN",
    "MerchantPostalCode": "4001",
    "MerchantSubID": "SUB-MERCHANT-160019",
    "MerchantName": "Busi Retail",
    "MerchantAddress": "3rd Street Maude"
  }
}
```

---

## 24. File Transfer Commands

For batch processing, reconciliation, and transaction history downloads.

### Available Commands

| Direction | Command | Description |
|---|---|---|
| Upload | `Batch` | Upload a batch file of transactions |
| Upload | `Divert` | Upload payment request file (DiVert) |
| Download | `TransactionHistory` | Get transaction history for a date range |
| Download | `Recon` | Get reconciliation report for an acquirer cycle |
| Download | `Batch` | Download batch processing results |
| Download | `Divert` | Download DiVert response file |
| Download | `HotCard` | Get blacklisted cards |
| Download | `BinLookup` | Get BIN information |
| Download | `BinManagement` | Get BIN management file |
| Download | `BlackCard` | Get blacklist data |
| Download | `AcquirerRecon` | Acquirer reconciliation |
| Download | `Inventory` | Device inventory (Nedbank Fleet cards only) |

**File Transfer Parameters:**

| Parameter | Batch Upload | Batch Download | Recon Download | Transaction History | DiVert Upload | DiVert Download |
|---|---|---|---|---|---|---|
| `CertificateID` | M | M | M | M | M | M |
| `UserGroup` | M | M | M | M | M | M |
| `UserName` | M | M | M | M | M | M |
| `Password` | M | M | M | M | M | M |
| `Command` | M | M | M | M | M | M |
| `ApplicationID` | O | M | — | — | O | — |
| `Mode` | O | M | M | — | O | O |
| `FileName` | O | — | — | — | O | — |
| `FileFormat` | — | M | M | M | — | M |
| `StartDateTime` | — | — | — | M | — | — |
| `EndDateTime` | — | — | — | M | — | — |
| `Acquirer` | M | M | M | M | M | M |
| `AcquirerCycle` | — | — | M | — | — | — |
| `MerchantUsn` | — | — | M | — | — | — |

---

## 25. Result Codes & Error Handling

### Result Status

| `Result.Status` | Meaning |
|---|---|
| `"0"` | **Successful** — transaction approved |
| `"-1"` | **Unsuccessful** — transaction declined or error |
| `"1"` | **Successful with warning** — check `Code` and `Description` |

### Common Acquirer Codes (ISO 8583)

| `AcquirerCode` | Meaning |
|---|---|
| `"00"` | Approved |
| `"05"` | Do not honour |
| `"12"` | Invalid transaction |
| `"14"` | Invalid card number |
| `"51"` | Insufficient funds |
| `"54"` | Expired card |
| `"55"` | Incorrect PIN |
| `"57"` | Transaction not permitted to cardholder |
| `"62"` | Restricted card |
| `"91"` | Issuer or switch inoperative |

### Error Handling Best Practices

```
1. Always check Result.Status first:
   "0"  → Payment approved, proceed
   "-1" → Payment declined, inform customer
   "1"  → Warning, log and check AcquirerCode

2. Log the full Result object including AppServer and DBServer for debugging

3. Save TransactionIndex on every successful response — needed for refunds/voids

4. Use MerchantTrace for your own request tracking

5. For OOB webhooks: use RequestID as the deduplication key

6. If Status is uncertain: use TransactionStatus command to verify
```

---

## 26. Test Cards

### Standard Test Cards

| Card Number | Network | Type | Notes |
|---|---|---|---|
| `4242424242424242` | Visa | Credit | Standard test card — all transactions |
| `5185520050000010` | Mastercard | Credit | Standard MC test card |
| `4069421358347845` | Visa | — | 3DS2 frictionless (BankServ) |
| `4070426536557386` | Visa | — | 3DS2 frictionless (BankServ) |
| `5163426869252246` | Mastercard | — | 3DS2 frictionless (BankServ) |
| `4070427646039018` | Visa | — | 3DS2 challenged (BankServ) |
| `4456530000001005` | Visa | — | 3DS2 CyberSource frictionless |
| `5200000000001005` | Mastercard | — | 3DS2 CyberSource frictionless |
| `9100120773501244` | EcoCash | Mobile | EcoCash Zimbabwe test |

### Test Card Rules

- Any **future expiry date** is valid (e.g., `1230` = December 2030)
- CVV: any 3-digit value works in Test mode
- For 3DS test cards: CVV is not required

### Test Mode Checklist

- [ ] Use Test `ApplicationID` (not your Live ID)
- [ ] Set `"Mode": "Test"` on all requests
- [ ] Use test cards listed above
- [ ] Do NOT use real card numbers in Test mode
- [ ] Test all scenarios: success, decline, 3DS frictionless, 3DS challenged

### Going Live

1. Replace `ApplicationID` with your Live Application ID
2. Change `"Mode": "Test"` to `"Mode": "Live"`
3. Use real card numbers (do not use test cards in Live mode)
4. Ensure all OOB webhook URLs are HTTPS and production-ready

---

## 27. Data Types Reference

| Data Type | Description | Example |
|---|---|---|
| `A` | Alpha only (A–Z, a–z) | `ZAR` |
| `AN` | Alphanumeric (A–Z, a–z, 0–9) | `ABC123` |
| `Base64` | Base64 encoding of binary data | `SGVsbG8=` |
| `Boolean` | `true` or `false` | `true` |
| `Guid` | Globally Unique Identifier | `{7C256903-9097-41AE-81B6-54681B33301F}` |
| `Hex` | Hexadecimal (0–9, A–F, a–f) | `1A2B3C` |
| `N` | Numeric, positive integer | `5000` |
| `N.` | Digits and dots | `50.00` |
| `N:` | Digits and colons | `95702:04641684` |
| `String` | ANPS free-format ASCII text | `Order description` |
| `Z` | Positive or negative integer | `-1` or `5000` |

---

## 28. Supported Acquirers

| Acquirer Code | Full Name | Country |
|---|---|---|
| `NBPostilionNBSouthAfrica` | Nedbank South Africa | South Africa |
| `NBPostilionNBZimbabwe` | Nedbank Zimbabwe | Zimbabwe |
| `NBPostilionUSD` | Nedbank Zimbabwe (USD) | Zimbabwe |
| `CBZPostilionCBZZimbabwe` | CBZ Bank Zimbabwe | Zimbabwe |
| `NBPostilionNBNamibia` | Nedbank Namibia | Namibia |
| `OWWay4IMKenya` | I&M Bank Kenya | Kenya |
| `ICPSPwCCIMMauritius` | CIM Mauritius | Mauritius |
| `CSCFIS` | CSC Lebanon | Lebanon |

---

## 29. Quick Reference Cheat Sheet

### Decision Tree: Which command to use?

```
Need to charge a customer?
  ├── Has full card details? → Debit with PAN
  ├── Has iVeri token?       → Debit with TransactionIndex
  ├── Card present (POS)?    → Debit with Track2
  └── Want a payment link?   → RequestForDebit

Need to reserve funds (hold)?
  └── Authorisation with PAN → then later Debit with TransactionIndex

Need to refund?
  ├── Have TransactionIndex?  → Credit with TransactionIndex
  └── Standalone refund?      → Credit with PAN

Need to cancel?
  └── Void (quickly after transaction)

Need to check status?
  └── TransactionStatus (query by MerchantReference or TransactionIndex)

Need a token without charging?
  └── PANToken enquiry
```

### Key Things to Remember

| Topic | Key Rule |
|---|---|
| **Amounts** | Always in smallest currency unit (cents). R50.00 = `5000` |
| **Expiry Date** | Format: `MMYY` or `MMYYYY` |
| **TransactionIndex** | Save this from every response — it's your token for refunds and recurring |
| **MerchantReference** | Must be unique per transaction sequence |
| **Result.Status** | Always check this first: `0` = success, `-1` = failure |
| **OOB Webhooks** | Use `RequestID` as dedup key; gateway may retry |
| **3DS** | Only proceed with payment if `ResultCode = 0` from 3DS endpoint |
| **Test vs Live** | Test and Live use same gateway URL — only `ApplicationID` and `Mode` differ |
| **Card Numbers** | Never store raw PANs — use `TransactionIndex` tokens |
| **COF** | Always include `CardHolderPresence: COF` when using stored card tokens |
| **Recurring** | Needs `Recurring` enabled on your Application ID (contact iVeri support) |

### Common Mistakes

| Mistake | Correct Approach |
|---|---|
| Not saving `TransactionIndex` | Always save it — you need it for refunds, voids, and recurring |
| Using `Mode: "Live"` with test cards | Use `Mode: "Test"` for all integration testing |
| Not handling `Status: "1"` (warning) | Log and check AcquirerCode — may indicate a partial issue |
| Synchronous OOB processing | Acknowledge the webhook immediately (return 200), process asynchronously |
| Not checking `ResultCode` after 3DS | Never proceed with payment if 3DS `ResultCode != 0` |
| Same `MerchantReference` for different transactions | Must be unique per transaction sequence |
| Amount in rands instead of cents | Always use cents: R50.00 = `"Amount": "5000"` |

---

*For API support, contact iVeri at `assist@iveri.co.za`*
*For certificate and account management, log into the iVeri Backoffice portal for your acquiring bank*
