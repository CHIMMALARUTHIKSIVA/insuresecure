from fastapi import APIRouter, Request, status

from app.api.deps import CurrentUser, DbSession, get_client_ip
from app.models.payment import DeviceType
from app.schemas.payment import (
    InitiatePaymentRequest,
    InitiatePaymentResponse,
    ParsedQrResponse,
    ParseQrRequest,
    PaymentTransactionPublic,
    VerifyPaymentRequest,
)
from app.services.payment_service import (
    get_user_payment,
    initiate_payment,
    list_user_payments,
    paise_to_inr,
    parse_upi_qr,
    to_payment_public,
    verify_payment,
)

router = APIRouter(prefix="/api/v1/payments", tags=["Payments"])


@router.post(
    "/parse-qr",
    response_model=ParsedQrResponse,
    summary="Parse a scanned UPI or Paytm QR payload",
)
def parse_qr(
    payload: ParseQrRequest,
    _: CurrentUser,
) -> ParsedQrResponse:
    return parse_upi_qr(payload.raw_qr)


@router.post(
    "/initiate",
    response_model=InitiatePaymentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Initiate a Scan & Pay transaction and generate Paytm redirect/deep-link targets",
)
def create_payment(
    payload: InitiatePaymentRequest,
    request: Request,
    current_user: CurrentUser,
    db: DbSession,
) -> InitiatePaymentResponse:
    txn, estimated_cashback_paise = initiate_payment(
        db,
        current_user,
        payload,
        ip_address=get_client_ip(request),
    )
    is_mobile = payload.device_type == DeviceType.MOBILE
    return InitiatePaymentResponse(
        transaction=to_payment_public(txn),
        recommended_action="open_paytm_app" if is_mobile else "redirect_paytm_web",
        recommended_url=txn.paytm_deeplink if is_mobile else txn.desktop_redirect_url,
        estimated_cashback_inr=paise_to_inr(estimated_cashback_paise),
        mode_notice=(
            "Prototype/test-mode payment handoff. Confirm status after returning from Paytm."
        ),
    )


@router.post(
    "/{order_id}/verify",
    response_model=PaymentTransactionPublic,
    summary="Verify or confirm payment status after Paytm handoff",
)
def confirm_payment(
    order_id: str,
    payload: VerifyPaymentRequest,
    request: Request,
    current_user: CurrentUser,
    db: DbSession,
) -> PaymentTransactionPublic:
    txn = verify_payment(
        db,
        current_user,
        order_id,
        payload,
        ip_address=get_client_ip(request),
    )
    return to_payment_public(txn)


@router.get(
    "",
    response_model=list[PaymentTransactionPublic],
    summary="List recent Scan & Pay transactions for the authenticated user",
)
def get_payments(
    current_user: CurrentUser,
    db: DbSession,
) -> list[PaymentTransactionPublic]:
    txns = list_user_payments(db, current_user.id)
    return [to_payment_public(txn) for txn in txns]


@router.get(
    "/{order_id}",
    response_model=PaymentTransactionPublic,
    summary="Get a single Scan & Pay transaction by order_id",
)
def get_payment(
    order_id: str,
    current_user: CurrentUser,
    db: DbSession,
) -> PaymentTransactionPublic:
    txn = get_user_payment(db, current_user.id, order_id)
    return to_payment_public(txn)
