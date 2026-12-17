from fastapi import APIRouter, Request, status

from app.api.deps import CurrentUser, DbSession, get_client_ip
from app.schemas.policy import MyPoliciesResponse, PolicyClaimRequest, PolicyClaimResponse
from app.services.policy_service import claim_policy, list_my_policies

router = APIRouter(prefix="/api/v1/policies", tags=["Policies"])


@router.get(
    "/my",
    response_model=MyPoliciesResponse,
    summary="List all policies and insurances claimed/purchased by the authenticated user",
)
def get_my_policies(
    current_user: CurrentUser,
    db: DbSession,
) -> MyPoliciesResponse:
    return list_my_policies(db, current_user.id)


@router.post(
    "/claim",
    response_model=PolicyClaimResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Claim or purchase a policy using wallet balance, manual pay, or both",
)
def claim_user_policy(
    payload: PolicyClaimRequest,
    request: Request,
    current_user: CurrentUser,
    db: DbSession,
) -> PolicyClaimResponse:
    return claim_policy(
        db,
        current_user,
        payload,
        ip_address=get_client_ip(request),
    )
