from datetime import UTC, datetime

import jwt
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.models.user import AuditLog, RevokedToken, User, UserRole
from app.schemas.auth import (
    AdminUserUpdateRequest,
    LoginRequest,
    PasswordChangeRequest,
    ProfileUpdateRequest,
    RegisterRequest,
)


def record_audit_log(
    db: Session,
    *,
    action: str,
    actor_user_id: str | None = None,
    target_user_id: str | None = None,
    details: str | None = None,
    ip_address: str | None = None,
) -> AuditLog:
    """Persist an immutable audit log entry."""
    entry = AuditLog(
        actor_user_id=actor_user_id,
        action=action,
        target_user_id=target_user_id,
        details=details,
        ip_address=ip_address,
    )
    db.add(entry)
    return entry


def get_user_by_email(db: Session, email: str) -> User | None:
    """Fetch a user by normalized lowercase email."""
    stmt = select(User).where(User.email == email.strip().lower())
    return db.scalar(stmt)


def get_user_by_id(db: Session, user_id: str) -> User | None:
    """Fetch a user by primary key."""
    stmt = select(User).where(User.id == user_id)
    return db.scalar(stmt)


def is_token_revoked(db: Session, jti: str) -> bool:
    """Return True if a token identifier has been revoked."""
    stmt = select(RevokedToken.id).where(RevokedToken.jti == jti)
    return db.scalar(stmt) is not None


def register_customer(
    db: Session,
    payload: RegisterRequest,
    *,
    ip_address: str | None = None,
) -> User:
    """Register a new customer account with securely hashed password."""
    existing = get_user_by_email(db, payload.email)
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=UserRole.CUSTOMER.value,
        is_active=True,
    )
    db.add(user)
    db.flush()

    record_audit_log(
        db,
        action="user.registered",
        actor_user_id=user.id,
        target_user_id=user.id,
        details=f"Registered customer account ({user.email})",
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(
    db: Session,
    payload: LoginRequest,
    *,
    ip_address: str | None = None,
) -> tuple[User, str, datetime]:
    """Authenticate credentials and issue a signed JWT access token."""
    user = get_user_by_email(db, payload.email)
    if user is None or not verify_password(payload.password, user.password_hash):
        record_audit_log(
            db,
            action="auth.login_failed",
            actor_user_id=user.id if user else None,
            target_user_id=user.id if user else None,
            details=f"Failed login attempt for {payload.email}",
            ip_address=ip_address,
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        record_audit_log(
            db,
            action="auth.login_blocked_inactive",
            actor_user_id=user.id,
            target_user_id=user.id,
            details="Login attempted on deactivated account",
            ip_address=ip_address,
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated. Contact support.",
        )

    user.last_login_at = datetime.now(UTC)
    token, _, expires_at = create_access_token(subject=user.id, role=user.role)
    record_audit_log(
        db,
        action="auth.login_success",
        actor_user_id=user.id,
        target_user_id=user.id,
        details=f"Logged in with role={user.role}",
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(user)
    return user, token, expires_at


def revoke_token(
    db: Session,
    token: str,
    *,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
) -> None:
    """Revoke a JWT token by storing its jti until expiry."""
    try:
        claims = decode_access_token(token)
    except jwt.PyJWTError:
        return

    jti = claims.get("jti")
    exp_ts = claims.get("exp")
    sub = claims.get("sub") or actor_user_id
    if not jti or not exp_ts:
        return

    if not is_token_revoked(db, str(jti)):
        expires_at = datetime.fromtimestamp(int(exp_ts), tz=UTC)
        db.add(RevokedToken(jti=str(jti), expires_at=expires_at))

    record_audit_log(
        db,
        action="auth.logout",
        actor_user_id=str(sub) if sub else None,
        target_user_id=str(sub) if sub else None,
        details="User logged out and token revoked",
        ip_address=ip_address,
    )
    db.commit()


def update_user_profile(
    db: Session,
    user: User,
    payload: ProfileUpdateRequest,
    *,
    ip_address: str | None = None,
) -> User:
    """Update allowed self-service profile fields for an authenticated user."""
    changes: list[str] = []
    if payload.full_name is not None and payload.full_name != user.full_name:
        user.full_name = payload.full_name
        changes.append("full_name")

    if "phone" in payload.model_fields_set and payload.phone != user.phone:
        user.phone = payload.phone
        changes.append("phone")

    if changes:
        record_audit_log(
            db,
            action="user.profile_updated",
            actor_user_id=user.id,
            target_user_id=user.id,
            details=f"Updated fields: {', '.join(changes)}",
            ip_address=ip_address,
        )
        db.commit()
        db.refresh(user)
    return user


def change_user_password(
    db: Session,
    user: User,
    payload: PasswordChangeRequest,
    *,
    ip_address: str | None = None,
) -> None:
    """Verify current password and update the user's bcrypt password hash."""
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    if verify_password(payload.new_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from the current password.",
        )

    user.password_hash = hash_password(payload.new_password)
    record_audit_log(
        db,
        action="user.password_changed",
        actor_user_id=user.id,
        target_user_id=user.id,
        details="Password rotated by user",
        ip_address=ip_address,
    )
    db.commit()


def admin_list_users(db: Session) -> list[User]:
    """Return all registered users ordered by newest first."""
    stmt = select(User).order_by(User.created_at.desc())
    return list(db.scalars(stmt).all())


def admin_update_user(
    db: Session,
    *,
    admin_user: User,
    target_user_id: str,
    payload: AdminUserUpdateRequest,
    ip_address: str | None = None,
) -> User:
    """Allow an administrator to update a user's role or active status with audit logging."""
    target = get_user_by_id(db, target_user_id)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    if target.id == admin_user.id and payload.is_active is False:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot deactivate their own active account.",
        )

    changes: list[str] = []
    if payload.role is not None and payload.role.value != target.role:
        changes.append(f"role:{target.role}->{payload.role.value}")
        target.role = payload.role.value

    if payload.is_active is not None and payload.is_active != target.is_active:
        changes.append(f"is_active:{target.is_active}->{payload.is_active}")
        target.is_active = payload.is_active

    if changes:
        record_audit_log(
            db,
            action="admin.user_updated",
            actor_user_id=admin_user.id,
            target_user_id=target.id,
            details=", ".join(changes),
            ip_address=ip_address,
        )
        db.commit()
        db.refresh(target)
    return target


def admin_list_audit_logs(db: Session, limit: int = 100) -> list[AuditLog]:
    """Return recent audit logs for administrative review."""
    stmt = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
    return list(db.scalars(stmt).all())
