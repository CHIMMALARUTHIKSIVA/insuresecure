from fastapi import APIRouter, Request, Response, status

from app.api.deps import (
    ACCESS_COOKIE_NAME,
    DbSession,
    OptionalUser,
    RawToken,
    get_client_ip,
)
from app.core.config import get_settings
from app.schemas.auth import (
    AuthResponse,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    UserPublic,
)
from app.services.auth_service import (
    authenticate_user,
    register_customer,
    revoke_token,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=UserPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new InsureSave customer account",
)
def register(
    payload: RegisterRequest,
    request: Request,
    db: DbSession,
) -> UserPublic:
    user = register_customer(db, payload, ip_address=get_client_ip(request))
    return UserPublic.model_validate(user)


@router.post(
    "/login",
    response_model=AuthResponse,
    summary="Authenticate and obtain a bearer token + session cookie",
)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: DbSession,
) -> AuthResponse:
    settings = get_settings()
    user, token, expires_at = authenticate_user(
        db,
        payload,
        ip_address=get_client_ip(request),
    )

    response.set_cookie(
        key=ACCESS_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.APP_ENV == "production",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )

    return AuthResponse(
        access_token=token,
        expires_at=expires_at,
        user=UserPublic.model_validate(user),
    )


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Revoke the active token and clear session cookie",
)
def logout(
    request: Request,
    response: Response,
    token: RawToken,
    current_user: OptionalUser,
    db: DbSession,
) -> MessageResponse:
    if token:
        revoke_token(
            db,
            token,
            actor_user_id=current_user.id if current_user else None,
            ip_address=get_client_ip(request),
        )
    response.delete_cookie(key=ACCESS_COOKIE_NAME, path="/")
    return MessageResponse(message="Logged out successfully.")
