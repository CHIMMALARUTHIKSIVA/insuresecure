from datetime import UTC, datetime
from enum import StrEnum
from uuid import uuid4

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(UTC)


class PaymentStatus(StrEnum):
    """Lifecycle states for a Scan & Pay transaction."""

    INITIATED = "initiated"
    PENDING = "pending"
    SUCCESS = "success"
    FAILED = "failed"


class DeviceType(StrEnum):
    """Client device type used for Paytm routing."""

    MOBILE = "mobile"
    DESKTOP = "desktop"


class LedgerEntryType(StrEnum):
    """Append-only wallet ledger entry types."""

    CREDIT = "credit"
    PENDING = "pending"
    REDEEM = "redeem"
    REVERSAL = "reversal"


class CouponStatus(StrEnum):
    """Lifecycle states for a ₹20 Insurance Coupon."""

    ACTIVE = "active"
    REDEEMED = "redeemed"
    EXPIRED = "expired"


class WalletAccount(Base):
    """Customer's InsureSave Insurance Savings Wallet."""

    __tablename__ = "wallet_accounts"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid4()),
    )
    user_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    available_balance_paise: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pending_balance_paise: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_earned_paise: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_redeemed_paise: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    milestone_progress_paise: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
        onupdate=_utcnow,
    )


class WalletLedger(Base):
    """Append-only ledger recording every wallet balance change."""

    __tablename__ = "wallet_ledger"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid4()),
    )
    wallet_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("wallet_accounts.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    user_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    entry_type: Mapped[str] = mapped_column(String(20), index=True, nullable=False)
    amount_paise: Mapped[int] = mapped_column(Integer, nullable=False)
    balance_after_paise: Mapped[int] = mapped_column(Integer, nullable=False)
    reference_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    description: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
        index=True,
    )


class PaymentTransaction(Base):
    """Scan & Pay UPI / Paytm transaction record."""

    __tablename__ = "payment_transactions"
    __table_args__ = (
        UniqueConstraint("user_id", "idempotency_key", name="uq_payment_user_idempotency"),
    )

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid4()),
    )
    user_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    order_id: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    idempotency_key: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    payee_vpa: Mapped[str] = mapped_column(String(120), nullable=False)
    payee_name: Mapped[str] = mapped_column(String(120), nullable=False)
    amount_paise: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(8), nullable=False, default="INR")
    note: Mapped[str | None] = mapped_column(String(255), nullable=True)
    raw_qr_data: Mapped[str | None] = mapped_column(Text, nullable=True)
    device_type: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        default=DeviceType.DESKTOP.value,
    )
    channel: Mapped[str] = mapped_column(String(32), nullable=False, default="paytm_web")
    status: Mapped[str] = mapped_column(
        String(20),
        index=True,
        nullable=False,
        default=PaymentStatus.INITIATED.value,
    )
    cashback_paise: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    paytm_txn_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    paytm_deeplink: Mapped[str] = mapped_column(Text, nullable=False)
    upi_deeplink: Mapped[str] = mapped_column(Text, nullable=False)
    desktop_redirect_url: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
        index=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
        onupdate=_utcnow,
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )


class InsuranceCoupon(Base):
    """₹20 Insurance Coupon unlocked after every ₹100 of verified Paytm payments."""

    __tablename__ = "insurance_coupons"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid4()),
    )
    user_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    wallet_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("wallet_accounts.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    payment_order_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    coupon_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(
        String(120),
        nullable=False,
        default="₹20 Gadget Insurance Coupon",
    )
    amount_paise: Mapped[int] = mapped_column(Integer, nullable=False, default=2000)
    status: Mapped[str] = mapped_column(
        String(20),
        index=True,
        nullable=False,
        default=CouponStatus.ACTIVE.value,
    )
    rule_applied: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        default="EVERY_100_PAYTM_MILESTONE",
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    redeemed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
        index=True,
    )


class PurchasedPolicy(Base):
    """Gadget insurance or policy claimed/purchased by a customer."""

    __tablename__ = "purchased_policies"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid4()),
    )
    user_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    policy_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    policy_number: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    coverage_limit: Mapped[str] = mapped_column(String(64), nullable=False)
    premium_paise: Mapped[int] = mapped_column(Integer, nullable=False)
    wallet_used_paise: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    manual_paid_paise: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    payment_mode: Mapped[str] = mapped_column(String(20), nullable=False)
    manual_payment_method: Mapped[str | None] = mapped_column(String(32), nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")
    purchased_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
        index=True,
    )


class RegisteredDevice(Base):
    """Customer's registered gadget, vehicle, or appliance for insurance eligibility."""

    __tablename__ = "registered_devices"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid4()),
    )
    user_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    category: Mapped[str] = mapped_column(String(48), index=True, nullable=False)
    brand: Mapped[str] = mapped_column(String(80), nullable=False)
    model: Mapped[str] = mapped_column(String(120), nullable=False)
    purchase_year: Mapped[int] = mapped_column(Integer, nullable=False)
    purchase_price_inr: Mapped[int] = mapped_column(Integer, nullable=False)
    condition: Mapped[str] = mapped_column(String(24), nullable=False, default="good")
    identifier_last4: Mapped[str | None] = mapped_column(String(8), nullable=True)
    imei_or_serial_verified: Mapped[bool] = mapped_column(nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
        index=True,
    )
