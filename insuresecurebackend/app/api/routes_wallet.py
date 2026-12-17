from fastapi import APIRouter, Request, status

from app.api.deps import CurrentUser, DbSession, get_client_ip
from app.schemas.payment import (
    CouponsOverviewResponse,
    InsuranceCouponPublic,
    WalletAddMoneyRequest,
    WalletAddMoneyResponse,
    WalletSummaryResponse,
)
from app.services.payment_service import (
    add_money_to_wallet,
    get_coupons_overview,
    get_wallet_summary,
    redeem_insurance_coupon,
)

router = APIRouter(prefix="/api/v1/wallet", tags=["Wallet"])


@router.get(
    "/me",
    response_model=WalletSummaryResponse,
    summary="Get the authenticated customer's Insurance Savings Wallet summary and ledger",
)
def my_wallet(
    current_user: CurrentUser,
    db: DbSession,
) -> WalletSummaryResponse:
    return get_wallet_summary(db, current_user.id)


@router.post(
    "/add-money",
    response_model=WalletAddMoneyResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add money to the customer's InsureSave Wallet",
)
def add_wallet_money(
    payload: WalletAddMoneyRequest,
    request: Request,
    current_user: CurrentUser,
    db: DbSession,
) -> WalletAddMoneyResponse:
    return add_money_to_wallet(
        db,
        current_user,
        payload,
        ip_address=get_client_ip(request),
    )


@router.get(
    "/coupons",
    response_model=CouponsOverviewResponse,
    summary="Get ₹20 Insurance Coupons, ₹100 Paytm milestone progress, and reward rules",
)
def my_coupons(
    current_user: CurrentUser,
    db: DbSession,
) -> CouponsOverviewResponse:
    return get_coupons_overview(db, current_user.id)


@router.post(
    "/coupons/{coupon_id}/redeem",
    response_model=InsuranceCouponPublic,
    summary="Redeem an active ₹20 Insurance Coupon toward gadget insurance",
)
def redeem_coupon(
    coupon_id: str,
    request: Request,
    current_user: CurrentUser,
    db: DbSession,
) -> InsuranceCouponPublic:
    return redeem_insurance_coupon(
        db,
        current_user,
        coupon_id,
        ip_address=get_client_ip(request),
    )
