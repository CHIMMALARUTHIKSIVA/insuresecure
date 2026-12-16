from collections.abc import Callable
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.user import User, UserRole
from app.services.auth_service import get_user_by_id, is_token_revoked

ACCESS_COOKIE_NAME = "access_token"
_bearer_scheme = HTTPBearer(auto_error=False)

DbSession = Annotated[Session, Depends(get_db)]
BearerCredentials = Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)]


def get_client_ip(request: Request) -> str | None:
    """Extract client IP address for audit logging."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None


def extract_raw_token(
    request: Request,
    credentials: BearerCredentials,
) -> str | None:
    """Read JWT token from Authorization Bearer header or HttpOnly cookie."""
    if credentials and credentials.scheme.lower() == "bearer" and credentials.credentials:
        return credentials.credentials
    cookie_token = request.cookies.get(ACCESS_COOKIE_NAME)
    if cookie_token:
        return cookie_token
    return None


RawToken = Annotated[str | None, Depends(extract_raw_token)]


def _resolve_user_from_token(db: Session, token: str) -> User:
    try:
        claims = decode_access_token(token)
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    jti = claims.get("jti")
    user_id = claims.get("sub")
    if not jti or not user_id or is_token_revoked(db, str(jti)):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has been revoked or is invalid.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = get_user_by_id(db, str(user_id))
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is unavailable or deactivated.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def get_current_user(token: RawToken, db: DbSession) -> User:
    """Require a valid, non-revoked authenticated user."""
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return _resolve_user_from_token(db, token)


def get_optional_current_user(token: RawToken, db: DbSession) -> User | None:
    """Return the authenticated user if present and valid, else None (for UI views)."""
    if not token:
        return None
    try:
        return _resolve_user_from_token(db, token)
    except HTTPException:
        return None


CurrentUser = Annotated[User, Depends(get_current_user)]
OptionalUser = Annotated[User | None, Depends(get_optional_current_user)]


def require_roles(*allowed_roles: UserRole) -> Callable[[CurrentUser], User]:
    """Build a FastAPI dependency enforcing role-based access control."""
    allowed_values = {role.value for role in allowed_roles}

    def _checker(current_user: CurrentUser) -> User:
        if current_user.role not in allowed_values:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions for this resource.",
            )
        return current_user

    return _checker


require_admin = require_roles(UserRole.ADMIN)
require_customer_or_admin = require_roles(UserRole.CUSTOMER, UserRole.ADMIN)

AdminUser = Annotated[User, Depends(require_admin)]
