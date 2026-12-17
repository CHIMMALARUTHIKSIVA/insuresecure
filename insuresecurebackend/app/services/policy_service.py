from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.payment import LedgerEntryType, PurchasedPolicy, WalletLedger
from app.models.user import AuditLog, User
from app.schemas.policy import (
    MyPoliciesResponse,
    PolicyClaimRequest,
    PolicyClaimResponse,
    PurchasedPolicyPublic,
)
from app.services.payment_service import get_or_create_wallet, inr_to_paise, paise_to_inr


def _to_policy_public(policy: PurchasedPolicy) -> PurchasedPolicyPublic:
    return PurchasedPolicyPublic(
        id=policy.id,
        policy_id=policy.policy_id,
        policy_number=policy.policy_number,
        title=policy.title,
        category=policy.category,
        coverage_limit=policy.coverage_limit,
        premium_inr=paise_to_inr(policy.premium_paise),
        wallet_used_inr=paise_to_inr(policy.wallet_used_paise),
        manual_paid_inr=paise_to_inr(policy.manual_paid_paise),
        payment_mode=policy.payment_mode,
        manual_payment_method=policy.manual_payment_method,
        status=policy.status,
        purchased_at=policy.purchased_at,
    )


def claim_policy(
    db: Session,
    user: User,
    payload: PolicyClaimRequest,
    ip_address: str | None = None,
) -> PolicyClaimResponse:
    """Claim/purchase a policy using wallet balance, manual pay, or both."""
    premium_paise = inr_to_paise(payload.premium_inr)
    wallet = get_or_create_wallet(db, user.id)

    wallet_used_paise = 0
    manual_paid_paise = 0

    if payload.payment_mode == "wallet":
        if wallet.available_balance_paise < premium_paise:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Insufficient wallet balance. Use Wallet + Manual Pay or Manual Pay.",
            )
        wallet_used_paise = premium_paise
    elif payload.payment_mode == "split":
        if wallet.available_balance_paise <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Your wallet balance is ₹0.00. Add money or choose Manual Pay.",
            )
        wallet_used_paise = min(wallet.available_balance_paise, premium_paise)
        manual_paid_paise = premium_paise - wallet_used_paise
    else:
        manual_paid_paise = premium_paise

    if manual_paid_paise > 0 and not (payload.manual_payment_method and payload.manual_payment_method.strip()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please select a manual payment method.",
        )

    policy_number = f"INS-{str(uuid4()).split('-')[0].upper()}"
    purchased = PurchasedPolicy(
        user_id=user.id,
        policy_id=payload.policy_id,
        policy_number=policy_number,
        title=payload.title.strip(),
        category=payload.category,
        coverage_limit=payload.coverage_limit.strip(),
        premium_paise=premium_paise,
        wallet_used_paise=wallet_used_paise,
        manual_paid_paise=manual_paid_paise,
        payment_mode=payload.payment_mode,
        manual_payment_method=payload.manual_payment_method.strip() if manual_paid_paise > 0 and payload.manual_payment_method else None,
        status="active",
    )
    db.add(purchased)
    db.flush()

    if wallet_used_paise > 0:
        wallet.available_balance_paise -= wallet_used_paise
        wallet.total_redeemed_paise += wallet_used_paise
        db.add(
            WalletLedger(
                wallet_id=wallet.id,
                user_id=user.id,
                entry_type=LedgerEntryType.REDEEM.value,
                amount_paise=-wallet_used_paise,
                balance_after_paise=wallet.available_balance_paise,
                reference_id=policy_number,
                description=f"Policy claimed: {payload.title.strip()}",
            )
        )

    db.add(
        AuditLog(
            actor_user_id=user.id,
            action="POLICY_CLAIMED",
            target_user_id=user.id,
            details=f"policy_id={purchased.id} policy={policy_number} mode={payload.payment_mode} wallet_paise={wallet_used_paise} manual_paise={manual_paid_paise}",
            ip_address=ip_address,
        )
    )
    db.commit()
    db.refresh(purchased)
    db.refresh(wallet)

    return PolicyClaimResponse(
        policy=_to_policy_public(purchased),
        wallet_balance_inr=paise_to_inr(wallet.available_balance_paise),
        message=f"Policy {policy_number} activated and added to My Insurance.",
    )


def list_my_policies(db: Session, user_id: str) -> MyPoliciesResponse:
    rows = db.scalars(
        select(PurchasedPolicy)
        .where(PurchasedPolicy.user_id == user_id)
        .order_by(desc(PurchasedPolicy.purchased_at))
    ).all()
    return MyPoliciesResponse(policies=[_to_policy_public(row) for row in rows])
