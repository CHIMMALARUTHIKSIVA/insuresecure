from fastapi import APIRouter, Request

from app.api.deps import CurrentUser, DbSession, get_client_ip
from app.schemas.auth import (
    MessageResponse,
    PasswordChangeRequest,
    ProfileUpdateRequest,
    UserPublic,
)
from app.services.auth_service import change_user_password, update_user_profile

router = APIRouter(prefix="/api/v1/users", tags=["Profile"])


@router.get("/me", response_model=UserPublic, summary="Get authenticated user profile")
def read_me(current_user: CurrentUser) -> UserPublic:
    return UserPublic.model_validate(current_user)


@router.patch("/me", response_model=UserPublic, summary="Update authenticated user profile")
def update_me(
    payload: ProfileUpdateRequest,
    request: Request,
    current_user: CurrentUser,
    db: DbSession,
) -> UserPublic:
    updated = update_user_profile(
        db,
        current_user,
        payload,
        ip_address=get_client_ip(request),
    )
    return UserPublic.model_validate(updated)


@router.post(
    "/me/password",
    response_model=MessageResponse,
    summary="Change authenticated user password",
)
def change_my_password(
    payload: PasswordChangeRequest,
    request: Request,
    current_user: CurrentUser,
    db: DbSession,
) -> MessageResponse:
    change_user_password(
        db,
        current_user,
        payload,
        ip_address=get_client_ip(request),
    )
    return MessageResponse(message="Password updated successfully.")
