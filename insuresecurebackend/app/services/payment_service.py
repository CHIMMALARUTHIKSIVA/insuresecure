from datetime import UTC, datetime, timedelta
from decimal import Decimal, InvalidOperation
from urllib.parse import parse_qs, urlencode, urlparse
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.payment import (
    CouponStatus,
    DeviceType,
    InsuranceCoupon,
    LedgerEntryType,
    PaymentStatus,
    PaymentTransaction,
    WalletAccount,
    WalletLedger,
)
from app.models.user import User
from app.schemas.payment import (
    CouponRulePublic,
    CouponsOverviewResponse,
    InitiatePaymentRequest,
    InsuranceCouponPublic,
    ParsedQrResponse,
    PaymentTransactionPublic,
    VerifyPaymentRequest,
    WalletAddMoneyRequest,
    WalletAddMoneyResponse,
    WalletLedgerPublic,
    WalletSummaryResponse,
)
from app.services.auth_service import record_audit_log

# InsureSave Insurance Coupon Rules:
# Every ₹100 (10,000 paise) of verified Paytm Scan & Pay unlocks 1x ₹20 (2,000 paise) Insurance Coupon.
COUPON_MILESTONE_PAISE = 10_000
COUPON_VALUE_PAISE = 2_000
DAILY_COUPON_CAP = 5
MONTHLY_COUPON_CAP = 25
COUPON_VALIDITY_DAYS = 90

COUPON_RULES: list[CouponRulePublic] = [
    CouponRulePublic(
        code="EVERY_100_PAYTM_COUPON",
        title="₹20 Insurance Coupon per ₹100 Paytm Payment",
        description=(
            "Every ₹100 of verified Paytm Scan & Pay transactions unlocks one ₹20 "
            "Gadget Insurance Coupon (code INS20-XXXX)."
        ),
    ),
    CouponRulePublic(
        code="CUMULATIVE_MILESTONE_ROLLOVER",
        title="Cumulative ₹100 Milestone Rollover",
        description=(
            "Payments under ₹100 (e.g., ₹40 + ₹60) accumulate in your milestone tracker "
            "and unlock a ₹20 coupon as soon as the total reaches ₹100. Remainder carries forward."
        ),
    ),
    CouponRulePublic(
        code="DAILY_FAIR_USE_CAP",
        title="Daily Fair-Use Limit (5 Coupons / Day)",
        description=(
            "Customers can earn up to 5 Insurance Coupons (₹100 total value) per UTC day "
            "to keep rewards fair and prevent automated splitting."
        ),
    ),
    CouponRulePublic(
        code="MONTHLY_FAIR_USE_CAP",
        title="Monthly Fair-Use Limit (25 Coupons / Month)",
        description=(
            "Customers can earn up to 25 Insurance Coupons (₹500 total value) per calendar "
            "month across all Paytm Scan & Pay transactions."
        ),
    ),
    CouponRulePublic(
        code="INSURANCE_ONLY_VALIDITY_90D",
        title="Insurance-Only Redemption & 90-Day Validity",
        description=(
            "Coupons credit to your Insurance Savings Wallet and apply exclusively toward "
            "gadget insurance premiums within 90 days of issuance (not withdrawable as cash)."
        ),
    ),
    CouponRulePublic(
        code="VERIFIED_SETTLEMENT_ONLY",
        title="Verified Paytm Settlement Required",
        description=(
            "Coupons are issued only after backend payment verification succeeds. Failed or "
            "cancelled payments do not advance the milestone or issue coupons."
        ),
    ),
    CouponRulePublic(
        code="NO_TOPUP_LOOPING",
        title="Wallet Top-Ups Excluded from Milestone",
        description=(
            "Adding money to your InsureSave Wallet does not count toward the ₹100 Paytm "
            "milestone—only verified Scan & Pay merchant/UPI payments qualify."
        ),
    ),
    CouponRulePublic(
        code="NO_SELF_TRANSFER_REWARD",
        title="Idempotent & No Duplicate Verification Rewards",
        description=(
            "Repeated verification calls or duplicate idempotency keys never double-credit "
            "coupons, and self-transfers are excluded from reward eligibility."
        ),
    ),
    CouponRulePublic(
        code="COUPON_STACKING_POLICY",
        title="Stack Up to 5 Coupons per Insurance Policy",
        description=(
            "You can stack up to 5 active ₹20 coupons (₹100 off) on a single gadget "
            "insurance plan purchase, subject to a minimum ₹1 payable balance."
        ),
    ),
    CouponRulePublic(
        code="STREAK_PROTECTION_BONUS",
        title="Weekly Streak & Active Policy Perks",
        description=(
            "Unlocking 3+ coupons in a week keeps you eligible for seasonal bonus "
            "campaigns and priority gadget protection offers."
        ),
    ),
]


def paise_to_inr(paise: int) -> Decimal:
    """Convert integer paise to 2-decimal INR."""
    return (Decimal(paise) / Decimal(100)).quantize(Decimal("0.01"))


def inr_to_paise(amount: Decimal) -> int:
    """Convert INR Decimal to integer paise."""
    return int((amount * Decimal(100)).quantize(Decimal(1)))


def estimate_cashback_paise(amount_paise: int) -> int:
    """Estimate ₹20 coupon value unlocked by this payment's ₹100 slabs."""
    if amount_paise < COUPON_MILESTONE_PAISE:
        return 0
    slabs = min(amount_paise // COUPON_MILESTONE_PAISE, DAILY_COUPON_CAP)
    return slabs * COUPON_VALUE_PAISE


def _parse_emvco_tlv(payload: str) -> dict[str, str]:
    """Parse EMVCo / BharatQR TLV tags (e.g. 000201...) into a tag -> value dict."""
    tags: dict[str, str] = {}
    idx = 0
    length = len(payload)
    while idx + 4 <= length:
        tag = payload[idx : idx + 2]
        raw_len = payload[idx + 2 : idx + 4]
        if not raw_len.isdigit():
            break
        val_len = int(raw_len)
        start = idx + 4
        end = start + val_len
        if end > length:
            break
        tags[tag] = payload[start:end]
        idx = end
    return tags


def parse_upi_qr(raw_qr: str) -> ParsedQrResponse:
    """Parse a UPI QR (`upi://pay?...`), EMVCo BharatQR (`000201...`), or UPI ID (`merchant@paytm`)."""
    cleaned = raw_qr.strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="QR payload cannot be empty.",
        )

    # Support EMVCo / BharatQR / Paytm Standee TLV QR codes starting with 000201
    if cleaned.startswith("000201"):
        top_tags = _parse_emvco_tlv(cleaned)
        payee_vpa = ""
        for container_tag in ("26", "27", "28"):
            if container_tag in top_tags:
                sub_tags = _parse_emvco_tlv(top_tags[container_tag])
                candidate = sub_tags.get("01", "").strip()
                if "@" in candidate:
                    payee_vpa = candidate
                    break
        if payee_vpa:
            payee_name = top_tags.get("59", "").strip() or payee_vpa.split("@")[0].title()
            amount_val: Decimal | None = None
            if "54" in top_tags:
                try:
                    candidate_amt = Decimal(top_tags["54"]).quantize(Decimal("0.01"))
                    if candidate_amt > Decimal(0):
                        amount_val = candidate_amt
                except (InvalidOperation, ValueError):
                    amount_val = None
            return ParsedQrResponse(
                payee_vpa=payee_vpa[:120],
                payee_name=payee_name[:120],
                amount=amount_val,
                currency="INR",
                note=None,
                merchant_code=top_tags.get("52"),
                raw_qr_data=cleaned,
            )

    # Support direct UPI ID entry such as `merchant@paytm`
    if "@" in cleaned and "://" not in cleaned and "?" not in cleaned:
        local, _, domain = cleaned.partition("@")
        if not local or not domain or " " in cleaned:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Invalid UPI ID format.",
            )
        return ParsedQrResponse(
            payee_vpa=cleaned,
            payee_name=local.replace(".", " ").replace("_", " ").title(),
            amount=None,
            currency="INR",
            note=None,
            merchant_code=None,
            raw_qr_data=cleaned,
        )

    parsed = urlparse(cleaned)
    params = parse_qs(parsed.query)
    payee_vpa = (params.get("pa") or [""])[0].strip()

    if parsed.scheme.lower() not in {"upi", "paytmmp"} and not payee_vpa:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Unsupported QR code. Please scan a valid UPI or Paytm QR code.",
        )

    if not payee_vpa or "@" not in payee_vpa:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="QR code does not contain a valid UPI payee address (pa).",
        )

    payee_name = (params.get("pn") or [""])[0].strip() or payee_vpa.split("@")[0].title()
    currency = (params.get("cu") or ["INR"])[0].strip().upper() or "INR"
    note = (params.get("tn") or [None])[0]
    merchant_code = (params.get("mc") or [None])[0]

    amount_val: Decimal | None = None
    raw_amount = (params.get("am") or [""])[0].strip()
    if raw_amount:
        try:
            candidate = Decimal(raw_amount).quantize(Decimal("0.01"))
            if candidate > Decimal(0):
                amount_val = candidate
        except (InvalidOperation, ValueError):
            amount_val = None

    return ParsedQrResponse(
        payee_vpa=payee_vpa,
        payee_name=payee_name[:120],
        amount=amount_val,
        currency=currency[:8],
        note=note[:255] if note else None,
        merchant_code=merchant_code[:32] if merchant_code else None,
        raw_qr_data=cleaned,
    )


def _build_paytm_links(
    *,
    order_id: str,
    payee_vpa: str,
    payee_name: str,
    amount_inr: Decimal,
    note: str | None,
) -> tuple[str, str, str]:
    """Build Paytm mobile deep link, standard UPI deep link, and desktop web redirect URL."""
    settings = get_settings()
    amount_str = f"{amount_inr:.2f}"
    txn_note = (note or f"InsureSave Pay {order_id}").strip()

    upi_params = urlencode(
        {
            "pa": payee_vpa,
            "pn": payee_name,
            "am": amount_str,
            "cu": "INR",
            "tn": txn_note,
            "tr": order_id,
        }
    )
    paytm_deeplink = f"paytmmp://pay?{upi_params}"
    upi_deeplink = f"upi://pay?{upi_params}"

    base_web_url = settings.PAYTM_WEB_REDIRECT_URL.strip() or "https://paytm.com/"
    web_query = urlencode(
        {
            "orderId": order_id,
            "pa": payee_vpa,
            "pn": payee_name,
            "am": amount_str,
            "cu": "INR",
            "tn": txn_note,
            **({"mid": settings.PAYTM_MID} if settings.PAYTM_MID else {}),
            **({"callbackUrl": settings.PAYTM_CALLBACK_URL} if settings.PAYTM_CALLBACK_URL else {}),
        }
    )
    separator = "&" if "?" in base_web_url else "?"
    desktop_redirect_url = f"{base_web_url}{separator}{web_query}"

    return paytm_deeplink, upi_deeplink, desktop_redirect_url


def to_payment_public(txn: PaymentTransaction) -> PaymentTransactionPublic:
    """Convert ORM PaymentTransaction to public schema."""
    return PaymentTransactionPublic(
        id=txn.id,
        order_id=txn.order_id,
        payee_vpa=txn.payee_vpa,
        payee_name=txn.payee_name,
        amount_paise=txn.amount_paise,
        amount_inr=paise_to_inr(txn.amount_paise),
        currency=txn.currency,
        note=txn.note,
        device_type=txn.device_type,
        channel=txn.channel,
        status=txn.status,
        cashback_paise=txn.cashback_paise,
        cashback_inr=paise_to_inr(txn.cashback_paise),
        paytm_txn_id=txn.paytm_txn_id,
        paytm_deeplink=txn.paytm_deeplink,
        upi_deeplink=txn.upi_deeplink,
        desktop_redirect_url=txn.desktop_redirect_url,
        created_at=txn.created_at,
        updated_at=txn.updated_at,
        completed_at=txn.completed_at,
    )


def get_or_create_wallet(db: Session, user_id: str) -> WalletAccount:
    """Fetch existing wallet account or lazily create one for the user."""
    wallet = db.scalar(select(WalletAccount).where(WalletAccount.user_id == user_id))
    if wallet is not None:
        return wallet

    wallet = WalletAccount(user_id=user_id)
    db.add(wallet)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = db.scalar(select(WalletAccount).where(WalletAccount.user_id == user_id))
        if existing is not None:
            return existing
        raise
    db.refresh(wallet)
    return wallet


def _count_active_coupons(db: Session, user_id: str) -> int:
    return int(
        db.scalar(
            select(func.count(InsuranceCoupon.id)).where(
                InsuranceCoupon.user_id == user_id,
                InsuranceCoupon.status == CouponStatus.ACTIVE.value,
            )
        )
        or 0
    )


def _count_coupons_issued_today(db: Session, user_id: str) -> int:
    today_start = datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)
    return int(
        db.scalar(
            select(func.count(InsuranceCoupon.id)).where(
                InsuranceCoupon.user_id == user_id,
                InsuranceCoupon.created_at >= today_start,
            )
        )
        or 0
    )


def _count_coupons_issued_this_month(db: Session, user_id: str) -> int:
    month_start = datetime.now(UTC).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return int(
        db.scalar(
            select(func.count(InsuranceCoupon.id)).where(
                InsuranceCoupon.user_id == user_id,
                InsuranceCoupon.created_at >= month_start,
            )
        )
        or 0
    )


def get_wallet_summary(db: Session, user_id: str, limit: int = 20) -> WalletSummaryResponse:
    """Return wallet balances, ₹100 milestone progress, and recent append-only ledger entries."""
    wallet = get_or_create_wallet(db, user_id)
    entries = list(
        db.scalars(
            select(WalletLedger)
            .where(WalletLedger.user_id == user_id)
            .order_by(desc(WalletLedger.created_at))
            .limit(limit)
        ).all()
    )
    progress_paise = wallet.milestone_progress_paise % COUPON_MILESTONE_PAISE
    remaining_paise = COUPON_MILESTONE_PAISE - progress_paise

    return WalletSummaryResponse(
        available_balance_paise=wallet.available_balance_paise,
        available_balance_inr=paise_to_inr(wallet.available_balance_paise),
        pending_balance_paise=wallet.pending_balance_paise,
        pending_balance_inr=paise_to_inr(wallet.pending_balance_paise),
        total_earned_paise=wallet.total_earned_paise,
        total_earned_inr=paise_to_inr(wallet.total_earned_paise),
        total_redeemed_paise=wallet.total_redeemed_paise,
        total_redeemed_inr=paise_to_inr(wallet.total_redeemed_paise),
        milestone_progress_paise=progress_paise,
        milestone_progress_inr=paise_to_inr(progress_paise),
        next_coupon_remaining_inr=paise_to_inr(remaining_paise),
        active_coupons_count=_count_active_coupons(db, user_id),
        recent_ledger=[
            WalletLedgerPublic(
                id=entry.id,
                entry_type=entry.entry_type,
                amount_paise=entry.amount_paise,
                amount_inr=paise_to_inr(entry.amount_paise),
                balance_after_paise=entry.balance_after_paise,
                balance_after_inr=paise_to_inr(entry.balance_after_paise),
                reference_id=entry.reference_id,
                description=entry.description,
                created_at=entry.created_at,
            )
            for entry in entries
        ],
    )


def initiate_payment(
    db: Session,
    user: User,
    payload: InitiatePaymentRequest,
    *,
    ip_address: str | None = None,
) -> tuple[PaymentTransaction, int]:
    """Create an idempotent Scan & Pay transaction and return Paytm deep/web links."""
    if payload.idempotency_key:
        existing = db.scalar(
            select(PaymentTransaction).where(
                PaymentTransaction.user_id == user.id,
                PaymentTransaction.idempotency_key == payload.idempotency_key,
            )
        )
        if existing is not None:
            return existing, estimate_cashback_paise(existing.amount_paise)

    order_id = f"ISPAY_{uuid4().hex[:12].upper()}"
    amount_paise = inr_to_paise(payload.amount)
    paytm_deeplink, upi_deeplink, desktop_redirect_url = _build_paytm_links(
        order_id=order_id,
        payee_vpa=payload.payee_vpa,
        payee_name=payload.payee_name,
        amount_inr=payload.amount,
        note=payload.note,
    )

    channel = (
        "paytm_app" if payload.device_type == DeviceType.MOBILE else "paytm_web"
    )
    txn = PaymentTransaction(
        user_id=user.id,
        order_id=order_id,
        idempotency_key=payload.idempotency_key,
        payee_vpa=payload.payee_vpa,
        payee_name=payload.payee_name,
        amount_paise=amount_paise,
        currency="INR",
        note=payload.note,
        raw_qr_data=payload.raw_qr_data,
        device_type=payload.device_type.value,
        channel=channel,
        status=PaymentStatus.INITIATED.value,
        cashback_paise=0,
        paytm_deeplink=paytm_deeplink,
        upi_deeplink=upi_deeplink,
        desktop_redirect_url=desktop_redirect_url,
    )
    db.add(txn)
    db.flush()

    record_audit_log(
        db,
        action="payment.initiated",
        actor_user_id=user.id,
        target_user_id=user.id,
        details=f"order_id={order_id} amount_paise={amount_paise} channel={channel}",
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(txn)

    return txn, estimate_cashback_paise(amount_paise)


def verify_payment(
    db: Session,
    user: User,
    order_id: str,
    payload: VerifyPaymentRequest,
    *,
    ip_address: str | None = None,
) -> PaymentTransaction:
    """Update payment status and credit InsureSave cashback once on success."""
    txn = db.scalar(
        select(PaymentTransaction).where(
            PaymentTransaction.order_id == order_id,
            PaymentTransaction.user_id == user.id,
        )
    )
    if txn is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment transaction not found.",
        )

    # Idempotent guard: if already terminal, return existing state without double-crediting
    if txn.status == PaymentStatus.SUCCESS.value:
        return txn

    if payload.paytm_txn_id:
        txn.paytm_txn_id = payload.paytm_txn_id.strip()

    if payload.status == PaymentStatus.SUCCESS:
        now = datetime.now(UTC)
        txn.status = PaymentStatus.SUCCESS.value
        txn.completed_at = now

        wallet = get_or_create_wallet(db, user.id)
        wallet.milestone_progress_paise += txn.amount_paise
        unlocked_slabs = wallet.milestone_progress_paise // COUPON_MILESTONE_PAISE
        wallet.milestone_progress_paise = wallet.milestone_progress_paise % COUPON_MILESTONE_PAISE

        issued_today = _count_coupons_issued_today(db, user.id)
        issued_this_month = _count_coupons_issued_this_month(db, user.id)
        remaining_daily_quota = max(0, DAILY_COUPON_CAP - issued_today)
        remaining_monthly_quota = max(0, MONTHLY_COUPON_CAP - issued_this_month)
        coupons_to_issue = min(unlocked_slabs, remaining_daily_quota, remaining_monthly_quota)

        total_coupon_paise = coupons_to_issue * COUPON_VALUE_PAISE
        txn.cashback_paise = total_coupon_paise

        for idx in range(coupons_to_issue):
            coupon_code = f"INS20-{uuid4().hex[:6].upper()}"
            coupon = InsuranceCoupon(
                user_id=user.id,
                wallet_id=wallet.id,
                payment_order_id=txn.order_id,
                coupon_code=coupon_code,
                title="₹20 Gadget Insurance Coupon",
                amount_paise=COUPON_VALUE_PAISE,
                status=CouponStatus.ACTIVE.value,
                rule_applied="EVERY_100_PAYTM_MILESTONE",
                expires_at=now + timedelta(days=COUPON_VALIDITY_DAYS),
            )
            db.add(coupon)

            wallet.available_balance_paise += COUPON_VALUE_PAISE
            wallet.total_earned_paise += COUPON_VALUE_PAISE

            ledger_entry = WalletLedger(
                wallet_id=wallet.id,
                user_id=user.id,
                entry_type=LedgerEntryType.CREDIT.value,
                amount_paise=COUPON_VALUE_PAISE,
                balance_after_paise=wallet.available_balance_paise,
                reference_id=coupon_code,
                description=(
                    f"₹20 Insurance Coupon ({coupon_code}) unlocked on ₹100 Paytm milestone "
                    f"[{txn.order_id} #{idx + 1}]"
                ),
            )
            db.add(ledger_entry)
    elif payload.status == PaymentStatus.FAILED:
        txn.status = PaymentStatus.FAILED.value
        txn.completed_at = datetime.now(UTC)
    else:
        txn.status = PaymentStatus.PENDING.value

    record_audit_log(
        db,
        action=f"payment.{txn.status}",
        actor_user_id=user.id,
        target_user_id=user.id,
        details=f"order_id={txn.order_id} cashback_paise={txn.cashback_paise}",
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(txn)
    return txn


def list_user_payments(db: Session, user_id: str, limit: int = 25) -> list[PaymentTransaction]:
    """List recent Scan & Pay transactions for a user."""
    return list(
        db.scalars(
            select(PaymentTransaction)
            .where(PaymentTransaction.user_id == user_id)
            .order_by(desc(PaymentTransaction.created_at))
            .limit(limit)
        ).all()
    )


def get_user_payment(db: Session, user_id: str, order_id: str) -> PaymentTransaction:
    """Get a single Scan & Pay transaction owned by the user."""
    txn = db.scalar(
        select(PaymentTransaction).where(
            PaymentTransaction.order_id == order_id,
            PaymentTransaction.user_id == user_id,
        )
    )
    if txn is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment transaction not found.",
        )
    return txn


def add_money_to_wallet(
    db: Session,
    user: User,
    payload: WalletAddMoneyRequest,
    *,
    ip_address: str | None = None,
) -> WalletAddMoneyResponse:
    """Credit added funds to the customer's wallet and record an append-only ledger entry."""
    amount_paise = inr_to_paise(payload.amount)
    reference_id = (
        payload.reference_id.strip()
        if payload.reference_id and payload.reference_id.strip()
        else f"ISWAL_{uuid4().hex[:12].upper()}"
    )

    wallet = get_or_create_wallet(db, user.id)
    wallet.available_balance_paise += amount_paise

    note_suffix = f" ({payload.note.strip()})" if payload.note and payload.note.strip() else ""
    ledger_entry = WalletLedger(
        wallet_id=wallet.id,
        user_id=user.id,
        entry_type=LedgerEntryType.CREDIT.value,
        amount_paise=amount_paise,
        balance_after_paise=wallet.available_balance_paise,
        reference_id=reference_id,
        description=f"Added money via {payload.payment_method.upper()}{note_suffix}",
    )
    db.add(ledger_entry)

    record_audit_log(
        db,
        action="wallet.add_money",
        actor_user_id=user.id,
        target_user_id=user.id,
        details=f"reference_id={reference_id} amount_paise={amount_paise} method={payload.payment_method}",
        ip_address=ip_address,
    )
    db.commit()

    paytm_deeplink, _, desktop_redirect_url = _build_paytm_links(
        order_id=reference_id,
        payee_vpa="insuresave.wallet@paytm",
        payee_name="InsureSave Wallet",
        amount_inr=payload.amount,
        note=payload.note or f"Wallet Top-up {reference_id}",
    )

    summary = get_wallet_summary(db, user.id)
    return WalletAddMoneyResponse(
        wallet=summary,
        added_amount_inr=payload.amount,
        reference_id=reference_id,
        paytm_deeplink=paytm_deeplink,
        desktop_redirect_url=desktop_redirect_url,
        message=f"Added ₹{payload.amount:.2f} to your InsureSave Wallet.",
    )


def get_coupons_overview(db: Session, user_id: str) -> CouponsOverviewResponse:
    """Return user's ₹20 Insurance Coupons, ₹100 milestone progress, and active rules."""
    wallet = get_or_create_wallet(db, user_id)
    coupons = list(
        db.scalars(
            select(InsuranceCoupon)
            .where(InsuranceCoupon.user_id == user_id)
            .order_by(desc(InsuranceCoupon.created_at))
        ).all()
    )
    progress_paise = wallet.milestone_progress_paise % COUPON_MILESTONE_PAISE
    remaining_paise = COUPON_MILESTONE_PAISE - progress_paise
    active_count = sum(1 for c in coupons if c.status == CouponStatus.ACTIVE.value)

    return CouponsOverviewResponse(
        milestone_target_inr=paise_to_inr(COUPON_MILESTONE_PAISE),
        milestone_progress_inr=paise_to_inr(progress_paise),
        next_coupon_remaining_inr=paise_to_inr(remaining_paise),
        coupon_value_inr=paise_to_inr(COUPON_VALUE_PAISE),
        active_coupons_count=active_count,
        coupons=[
            InsuranceCouponPublic(
                id=c.id,
                coupon_code=c.coupon_code,
                title=c.title,
                amount_paise=c.amount_paise,
                amount_inr=paise_to_inr(c.amount_paise),
                status=c.status,
                rule_applied=c.rule_applied,
                payment_order_id=c.payment_order_id,
                expires_at=c.expires_at,
                redeemed_at=c.redeemed_at,
                created_at=c.created_at,
            )
            for c in coupons
        ],
        rules=COUPON_RULES,
    )


def redeem_insurance_coupon(
    db: Session,
    user: User,
    coupon_id: str,
    *,
    ip_address: str | None = None,
) -> InsuranceCouponPublic:
    """Redeem an active ₹20 Insurance Coupon toward gadget insurance savings."""
    coupon = db.scalar(
        select(InsuranceCoupon).where(
            InsuranceCoupon.id == coupon_id,
            InsuranceCoupon.user_id == user.id,
        )
    )
    if coupon is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Insurance coupon not found.",
        )
    if coupon.status != CouponStatus.ACTIVE.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Coupon {coupon.coupon_code} is already {coupon.status}.",
        )

    now = datetime.now(UTC)
    expires_at = coupon.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=UTC)
    if expires_at < now:
        coupon.status = CouponStatus.EXPIRED.value
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Coupon {coupon.coupon_code} has expired.",
        )

    wallet = get_or_create_wallet(db, user.id)
    if wallet.available_balance_paise >= coupon.amount_paise:
        wallet.available_balance_paise -= coupon.amount_paise
    wallet.total_redeemed_paise += coupon.amount_paise

    coupon.status = CouponStatus.REDEEMED.value
    coupon.redeemed_at = now

    ledger_entry = WalletLedger(
        wallet_id=wallet.id,
        user_id=user.id,
        entry_type=LedgerEntryType.REDEEM.value,
        amount_paise=coupon.amount_paise,
        balance_after_paise=wallet.available_balance_paise,
        reference_id=coupon.coupon_code,
        description=f"Redeemed ₹20 Insurance Coupon ({coupon.coupon_code}) on Gadget Protection",
    )
    db.add(ledger_entry)

    record_audit_log(
        db,
        action="coupon.redeemed",
        actor_user_id=user.id,
        target_user_id=user.id,
        details=f"coupon_code={coupon.coupon_code} amount_paise={coupon.amount_paise}",
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(coupon)

    return InsuranceCouponPublic(
        id=coupon.id,
        coupon_code=coupon.coupon_code,
        title=coupon.title,
        amount_paise=coupon.amount_paise,
        amount_inr=paise_to_inr(coupon.amount_paise),
        status=coupon.status,
        rule_applied=coupon.rule_applied,
        payment_order_id=coupon.payment_order_id,
        expires_at=coupon.expires_at,
        redeemed_at=coupon.redeemed_at,
        created_at=coupon.created_at,
    )
