# InsureSave — ₹100 to ₹20 Insurance Coupon Rules

**Core Principle:** *Earn now. Protect later.*  
Every **₹100** spent through verified Paytm Scan & Pay transactions unlocks a **₹20 Gadget Insurance Coupon** (`INS20-XXXXXX`) in the customer's InsureSave Wallet.

---

## Summary of Limits & Parameters

| Parameter | Value |
|---|---|
| Qualifying Milestone | **₹100.00** (`10,000` paise) |
| Reward per Milestone | **₹20.00** (`2,000` paise) Insurance Coupon |
| Daily Fair-Use Cap | **5 coupons / day** (`₹100.00` max/day) |
| Monthly Fair-Use Cap | **25 coupons / month** (`₹500.00` max/month) |
| Coupon Validity | **90 days** from issuance |
| Max Coupons Stacked per Policy | **5 coupons** (`₹100.00` max discount, min ₹1 payable) |
| Cash Withdrawal | **Not permitted** (Insurance Savings Wallet only) |

---

## Detailed Reward Rules

### 1. ₹20 Insurance Coupon per ₹100 Paytm Payment (`EVERY_100_PAYTM_COUPON`)
- Every verified Paytm Scan & Pay transaction of **₹100 or more** unlocks **1× ₹20 Insurance Coupon** per ₹100 slab.
- Payments below ₹100 do **not** immediately issue a coupon; they contribute to the cumulative ₹100 milestone (Rule 2).

### 2. Cumulative ₹100 Milestone Rollover (`CUMULATIVE_MILESTONE_ROLLOVER`)
- Smaller Paytm payments accumulate in `wallet_accounts.milestone_progress_paise` until the total reaches **₹100**.
- **Examples:**
  - Pay **₹60** → `0` coupons issued; milestone = `₹60 / ₹100` (`₹40` left).
  - Next pay **₹50** → cumulative `₹110` → **1× ₹20 coupon** (`INS20-...`) issued, and **₹10** rolls over (`₹10 / ₹100`).
  - Pay **₹250** in one transaction → **2× ₹20 coupons** (`₹40`) issued immediately, and **₹50** rolls over.

### 3. Daily Fair-Use Limit (`DAILY_FAIR_USE_CAP`)
- A customer can earn at most **5 Insurance Coupons (₹100 total)** per UTC day.
- Prevents automated transaction splitting while covering normal daily UPI spending.

### 4. Monthly Fair-Use Limit (`MONTHLY_FAIR_USE_CAP`)
- A customer can earn at most **25 Insurance Coupons (₹500 total)** per calendar month.

### 5. Insurance-Only Redemption & 90-Day Validity (`INSURANCE_ONLY_VALIDITY_90D`)
- Each coupon credits **₹20.00** to the customer's **Insurance Savings Wallet** via an append-only `CREDIT` entry in `wallet_ledger`.
- Coupons expire **90 days** after issuance and can only be redeemed toward gadget insurance premiums (screen protection, accidental damage, theft/loss), never as cash.

### 6. Verified Paytm Settlement Required (`VERIFIED_SETTLEMENT_ONLY`)
- Coupons are issued **only** after backend verification (`POST /api/v1/payments/{order_id}/verify` with `status = "success"`).
- Failed, pending, or cancelled payments never advance the milestone or issue coupons.

### 7. Wallet Top-Ups Excluded (`NO_TOPUP_LOOPING`)
- Adding money directly to the InsureSave Wallet (`POST /api/v1/wallet/add-money`) increases spendable wallet balance but **does not** advance the ₹100 Paytm milestone or issue coupons.
- Only verified Scan & Pay merchant/UPI payments qualify.

### 8. Idempotency & No Self-Transfer Rewards (`NO_SELF_TRANSFER_REWARD`)
- Repeated verification calls for the same `order_id` or duplicate `idempotency_key` never double-credit coupons.
- Self-transfers or circular payments are ineligible for coupon rewards.

### 9. Multi-Coupon Stacking Policy (`COUPON_STACKING_POLICY`)
- Customers can stack up to **5 active ₹20 coupons (`₹100` max discount)** on a single gadget insurance policy purchase, with a minimum payable balance of ₹1.

### 10. Weekly Streak & Active Policy Perks (`STREAK_PROTECTION_BONUS`)
- Customers who unlock **3 or more coupons** in a calendar week qualify for seasonal bonus insurance campaigns and priority gadget protection offers.

---

## Related Backend Endpoints

| Endpoint | Description |
|---|---|
| `GET /api/v1/wallet/me` | Wallet balance, ₹100 milestone progress, active coupon count, and ledger |
| `GET /api/v1/wallet/coupons` | Issued ₹20 coupons, milestone progress, and all active rules |
| `POST /api/v1/wallet/coupons/{coupon_id}/redeem` | Redeem an active ₹20 coupon toward gadget protection |
| `POST /api/v1/payments/initiate` | Initiate Scan & Pay and generate Paytm app (`paytmmp://`) & web links |
| `POST /api/v1/payments/{order_id}/verify` | Verify Paytm payment and trigger ₹100 milestone coupon issuance |
