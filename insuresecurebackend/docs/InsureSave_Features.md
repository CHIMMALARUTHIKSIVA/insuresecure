# InsureSave -- Application Features

## 1. Project Overview

InsureSave is an embedded gadget-insurance platform that lets customers
earn cashback from eligible everyday transactions, save rewards in an
insurance wallet, and later use eligible rewards to reduce
gadget-insurance premiums.

**Core message:** Earn now. Protect later.

**Important:** Cashback earning and insurance purchasing are separate
activities. Customers do not need to buy insurance to earn cashback.

## 2. Customer Features

### 2.1 Registration and Login

-   Customer registration, login and logout.
-   Secure password hashing and authentication.
-   Profile management.
-   Role-based access for customers and administrators.

### 2.2 Customer Dashboard

-   Available and pending cashback balances.
-   Total rewards earned and redeemed.
-   Registered gadgets and active policies.
-   Recent transactions and reward activity.
-   Relevant offers and campaigns.

### 2.3 Everyday Transaction Rewards

Eligible categories may include: - Mobile recharges. - Utility bill
payments. - Online shopping. - Merchant payments. - Other categories
supported by participating partners.

Features: - Display active campaigns, reward rates, limits and
validity. - Calculate cashback using campaign rules. - Show transaction
and reward statuses. - Notify customers when rewards become available.

Only verified transactions that meet active campaign terms qualify.
InsureSave needs authorized partner integrations or verified transaction
events; it cannot automatically read a customer's complete UPI history.

### 2.4 Insurance Savings Wallet

-   Dedicated wallet for eligible insurance rewards.
-   Available, pending and redeemed balances.
-   Transaction history for credits, redemptions, reversals and
    expirations.
-   Apply eligible rewards towards insurance premiums.
-   Show the remaining amount payable.
-   Clearly disclose wallet restrictions, expiry and permitted uses.

### 2.5 Gadget Registration

Support gadgets such as smartphones, laptops, tablets and smartwatches.
Capture: - Brand and model. - Purchase date and price. - Serial number
or IMEI, where appropriate. - Invoice and gadget image.

### 2.6 AI-Assisted Gadget Identification

-   Upload a gadget image.
-   Suggest gadget type, brand or model where supported.
-   Allow customers to review and correct suggestions.
-   Request missing details before generating a quote.

AI suggestions are assistance, not final verification.

### 2.7 Insurance Plan Discovery

-   Browse available gadget insurance plans.
-   View premium, coverage, duration, benefits and exclusions.
-   Compare plans.
-   Review policy terms before purchase.

Plan information must come from an insurer or authorized insurance
partner.

### 2.8 Insurance Recommendations

-   Suggest relevant plans based on gadget details and customer-selected
    needs.
-   Explain the reasons for a suggestion.
-   Highlight important limitations and exclusions.
-   Let the customer make the final choice.

### 2.9 UPI Premium Payment

-   Calculate the premium payable.
-   Apply eligible wallet rewards.
-   Display cashback applied and the remaining amount.
-   Integrate an approved payment provider or bank-supported UPI
    solution.
-   Verify payment status on the backend.
-   Handle successful, pending and failed payments.

For a prototype, use payment-provider test mode or a clearly labelled
simulated payment. Do not rely only on a frontend success message.

### 2.10 Policy Management

-   View purchased policies and policy references.
-   Display coverage details, policy period and status.
-   Access policy documents where available.
-   Provide insurer or claims-support information.

A policy should be shown as active only after confirmation from the
insurer or authorized policy-issuance partner.

### 2.11 Notifications

-   Cashback credited or pending.
-   Campaign updates.
-   Wallet redemption confirmation.
-   Payment status.
-   Policy issuance and renewal reminders, where supported.

## 3. Admin Features

### 3.1 Admin Dashboard

-   Customer and transaction summaries.
-   Cashback issued, pending and redeemed.
-   Wallet and redemption activity.
-   Insurance-plan and policy activity.
-   Campaign performance.

### 3.2 Campaign Management

-   Create, edit, pause and activate campaigns.
-   Configure eligible categories and reward rates.
-   Set minimum transaction amounts and reward caps.
-   Configure customer limits and campaign dates.
-   Record the campaign funding source.

### 3.3 Transaction Monitoring

-   View verified transaction events.
-   Track transaction and reward statuses.
-   Identify duplicates or suspicious events.
-   Review refunds, reversals and failures.
-   Maintain an audit trail.

### 3.4 Wallet and Reward Monitoring

-   Review credits, debits, pending rewards and redemptions.
-   Track expirations and reversals.
-   Reconcile wallet summaries against the wallet ledger.
-   Require authorization and audit records for administrative
    adjustments.

### 3.5 Gadget and Insurance Management

-   Manage supported gadget categories.
-   View insurance plans supplied by authorized partners.
-   Monitor quotes, policy statuses and integration errors.

## 4. AI-Assisted Features

1.  Gadget identification assistance from uploaded images.
2.  Plain-language explanations of approved policy documents.
3.  Insurance plan comparison and recommendations.
4.  Customer support assistant for common questions.
5.  Explanations of cashback campaign eligibility.

**Financial control:** AI must not independently credit cashback, change
wallet balances, approve payments, underwrite insurance or issue
policies. These actions must use verified backend rules and authorized
partners.

## 5. Core Workflows

### 5.1 Cashback Earning

1.  Customer completes a transaction through a supported partner or
    integrated service.
2.  Partner sends an authenticated transaction confirmation.
3.  Backend verifies the event and checks for duplicates.
4.  Cashback engine checks campaign rules and eligibility.
5.  System calculates the reward.
6.  Reward is marked pending or available according to campaign terms.
7.  Wallet ledger records the credit.
8.  Customer sees the updated reward status.

For a hackathon demo, use a clearly labelled test transaction simulator.
Do not expose a public endpoint that lets customers create cashback
credits themselves.

### 5.2 Insurance Purchase and Cashback Redemption

1.  Customer selects a registered gadget.
2.  Customer views available plans.
3.  Backend obtains or calculates an authorized quote.
4.  Customer selects a plan.
5.  System checks available wallet funds and redemption limits.
6.  Customer chooses the cashback amount to apply.
7.  Backend reserves the selected reward amount.
8.  Customer pays the remaining premium using test mode or an approved
    UPI integration.
9.  Backend verifies payment.
10. Insurer or authorized partner confirms policy issuance.
11. Redemption is finalized and wallet ledger updated.
12. Customer sees policy status and remaining wallet balance.

If payment or policy issuance fails, the system must release or
reconcile the reserved reward amount.

## 6. Suggested Technology Stack

  -----------------------------------------------------------------------
  Layer                               Suggested technology
  ----------------------------------- -----------------------------------
  Frontend                            React.js

  UI styling                          Tailwind CSS or Bootstrap

  Backend                             Node.js + Express.js

  Database                            MongoDB

  Authentication                      JWT and bcrypt

  API communication                   Axios

  API testing                         Postman

  Payment                             Paytm or another approved payment
                                      provider, subject to onboarding

  Image storage                       Cloudinary or Amazon S3

  AI services                         Optional image and language-model
                                      APIs

  Version control                     Git and GitHub
  -----------------------------------------------------------------------

## 7. Suggested Application Modules

### Frontend Pages

-   Landing page.
-   Registration and login.
-   Customer dashboard.
-   Transactions and cashback activity.
-   Insurance savings wallet.
-   Gadget registration.
-   Insurance plans and comparison.
-   Premium checkout.
-   My policies.
-   Profile and settings.
-   Admin dashboard and campaign management.

### Backend Modules

-   Authentication and authorization.
-   Customer management.
-   Transaction verification.
-   Cashback campaign engine.
-   Reward management.
-   Wallet and ledger.
-   Gadget management.
-   Insurance plan and quote integration.
-   Payment integration.
-   Redemption management.
-   Policy status integration.
-   Notifications.
-   Admin and reporting.

## 8. Security and Reliability

-   Hash passwords securely.
-   Keep API keys and merchant credentials on the backend.
-   Verify payment status through trusted server-side APIs or signed
    webhooks.
-   Verify partner transaction events before awarding cashback.
-   Use unique transaction references and idempotency checks to prevent
    duplicate rewards.
-   Maintain an append-only wallet ledger.
-   Use atomic operations or database transactions for wallet
    reservations and redemptions.
-   Record reversals as compensating ledger entries; do not delete
    financial history.
-   Validate input and enforce role-based access.
-   Maintain audit logs for sensitive administrative actions.
-   Protect customer data and collect only what is needed.

## 9. Hackathon MVP -- Build First

1.  Customer registration and login.
2.  Customer dashboard.
3.  Simulated recharge, bill-payment, shopping and merchant
    transactions.
4.  Configurable cashback campaigns.
5.  Cashback calculation and reward history.
6.  Insurance savings wallet.
7.  Gadget registration.
8.  Sample insurance plans.
9.  Cashback application at checkout.
10. Simulated payment or payment-provider test-mode integration.
11. Sample policy status screen.
12. Basic admin campaign dashboard.

Clearly label simulated transactions, test payments and sample policies.
Do not imply that the prototype processes real payments or issues real
insurance policies unless those integrations are approved and
operational.

## 10. Production Readiness

Before launch: - Establish authorized partnerships for transaction data
and cashback funding. - Confirm applicable RBI requirements for the
proposed wallet or reward structure. - Work with an appropriately
authorized insurer or insurance distribution partner and confirm
applicable IRDAI requirements. - Obtain payment-provider and merchant
approvals. - Publish clear reward eligibility, expiry, reversal and
refund terms. - Implement customer support, complaint handling,
reconciliation and audit processes. - Complete security, privacy and
legal reviews.

## 11. Product Summary

InsureSave connects eligible everyday transaction rewards with future
gadget protection. Customers accumulate cashback in an insurance savings
wallet and later use eligible rewards to reduce the premium on a gadget
insurance plan.

**InsureSave -- Earn now. Protect later.**
