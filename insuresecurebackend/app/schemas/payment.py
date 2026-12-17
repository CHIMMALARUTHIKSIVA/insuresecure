from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.payment import DeviceType, PaymentStatus


class ParseQrRequest(BaseModel):
    """Raw QR string or UPI ID submitted from camera scan or manual entry."""

    raw_qr: str = Field(..., min_length=3, max_length=2000)


class ParsedQrResponse(BaseModel):
    """Structured payee information extracted from a UPI QR payload."""

    payee_vpa: str
    payee_name: str
    amount: Decimal | None = None
    currency: str = "INR"
    note: str | None = None
    merchant_code: str | None = None
    raw_qr_data: str


class InitiatePaymentRequest(BaseModel):
    """Request to create a Scan & Pay transaction and generate Paytm links."""

    payee_vpa: str = Field(..., min_length=3, max_length=120)
    payee_name: str = Field(default="Merchant", min_length=1, max_length=120)
    amount: Decimal = Field(..., gt=Decimal(0), le=Decimal(100000))
    note: str | None = Field(default=None, max_length=255)
    raw_qr_data: str | None = Field(default=None, max_length=2000)
    device_type: DeviceType = DeviceType.DESKTOP
    idempotency_key: str | None = Field(default=None, min_length=4, max_length=64)

    @field_validator("payee_vpa")
    @classmethod
    def validate_vpa(cls, value: str) -> str:
        cleaned = value.strip()
        if "@" not in cleaned or len(cleaned.split("@")) != 2:
            raise ValueError("Enter a valid UPI ID (for example, merchant@paytm).")
        local, domain = cleaned.split("@")
        if not local or not domain:
            raise ValueError("Enter a valid UPI ID (for example, merchant@paytm).")
        return cleaned

    @field_validator("payee_name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = value.strip()
        return cleaned or "Merchant"

    @field_validator("amount")
    @classmethod
    def quantize_amount(cls, value: Decimal) -> Decimal:
        quantized = value.quantize(Decimal("0.01"))
        if quantized <= Decimal(0):
            raise ValueError("Amount must be greater than ₹0.00.")
        return quantized


class VerifyPaymentRequest(BaseModel):
    """Confirm or update payment status after Paytm handoff."""

    status: PaymentStatus
    paytm_txn_id: str | None = Field(default=None, max_length=120)

    @field_validator("status")
    @classmethod
    def validate_terminal_or_pending_status(cls, value: PaymentStatus) -> PaymentStatus:
        if value == PaymentStatus.INITIATED:
            raise ValueError("Verification status must be pending, success, or failed.")
        return value


class PaymentTransactionPublic(BaseModel):
    """Public representation of a Scan & Pay transaction."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    order_id: str
    payee_vpa: str
    payee_name: str
    amount_paise: int
    amount_inr: Decimal
    currency: str
    note: str | None
    device_type: str
    channel: str
    status: str
    cashback_paise: int
    cashback_inr: Decimal
    paytm_txn_id: str | None
    paytm_deeplink: str
    upi_deeplink: str
    desktop_redirect_url: str
    created_at: datetime
    updated_at: datetime
    completed_at: datetime | None


class InitiatePaymentResponse(BaseModel):
    """Response returned when clicking Pay Now, with Paytm app & web redirect targets."""

    transaction: PaymentTransactionPublic
    recommended_action: str
    recommended_url: str
    estimated_cashback_inr: Decimal
    mode_notice: str


class WalletLedgerPublic(BaseModel):
    """Append-only wallet ledger entry."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    entry_type: str
    amount_paise: int
    amount_inr: Decimal
    balance_after_paise: int
    balance_after_inr: Decimal
    reference_id: str | None
    description: str
    created_at: datetime


class InsuranceCouponPublic(BaseModel):
    """Issued ₹20 Insurance Coupon record."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    coupon_code: str
    title: str
    amount_paise: int
    amount_inr: Decimal
    status: str
    rule_applied: str
    payment_order_id: str | None
    expires_at: datetime
    redeemed_at: datetime | None
    created_at: datetime


class CouponRulePublic(BaseModel):
    """Human-readable insurance coupon rule definition."""

    code: str
    title: str
    description: str


class CouponsOverviewResponse(BaseModel):
    """Customer's coupons, ₹100 Paytm milestone progress, and active rules."""

    milestone_target_inr: Decimal
    milestone_progress_inr: Decimal
    next_coupon_remaining_inr: Decimal
    coupon_value_inr: Decimal
    active_coupons_count: int
    coupons: list[InsuranceCouponPublic]
    rules: list[CouponRulePublic]


class WalletSummaryResponse(BaseModel):
    """Customer's InsureSave Insurance Savings Wallet summary."""

    available_balance_paise: int
    available_balance_inr: Decimal
    pending_balance_paise: int
    pending_balance_inr: Decimal
    total_earned_paise: int
    total_earned_inr: Decimal
    total_redeemed_paise: int
    total_redeemed_inr: Decimal
    milestone_progress_paise: int
    milestone_progress_inr: Decimal
    next_coupon_remaining_inr: Decimal
    active_coupons_count: int
    recent_ledger: list[WalletLedgerPublic]


class WalletAddMoneyRequest(BaseModel):
    """Request to add money to the customer's InsureSave Wallet."""

    amount: Decimal = Field(..., gt=Decimal(0), le=Decimal(100000))
    payment_method: str = Field(default="paytm", min_length=2, max_length=32)
    note: str | None = Field(default=None, max_length=255)
    device_type: DeviceType = DeviceType.DESKTOP
    reference_id: str | None = Field(default=None, max_length=64)

    @field_validator("amount")
    @classmethod
    def quantize_topup_amount(cls, value: Decimal) -> Decimal:
        quantized = value.quantize(Decimal("0.01"))
        if quantized <= Decimal(0):
            raise ValueError("Amount must be greater than ₹0.00.")
        return quantized


class WalletAddMoneyResponse(BaseModel):
    """Response after adding money to the wallet, with optional Paytm redirect links."""

    wallet: WalletSummaryResponse
    added_amount_inr: Decimal
    reference_id: str
    paytm_deeplink: str
    desktop_redirect_url: str
    message: str
