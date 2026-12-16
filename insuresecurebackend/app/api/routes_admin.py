from fastapi import APIRouter, Request

from app.api.deps import AdminUser, DbSession, get_client_ip
from app.schemas.auth import AdminUserUpdateRequest, AuditLogPublic, UserPublic
from app.services.auth_service import (
    admin_list_audit_logs,
    admin_list_users,
    admin_update_user,
)

router = APIRouter(prefix="/api/v1/admin", tags=["Admin"])


@router.get(
    "/users",
    response_model=list[UserPublic],
    summary="List all registered accounts (admin only)",
)
def list_users(
    _: AdminUser,
    db: DbSession,
) -> list[UserPublic]:
    users = admin_list_users(db)
    return [UserPublic.model_validate(u) for u in users]


@router.patch(
    "/users/{user_id}",
    response_model=UserPublic,
    summary="Update a user's role or active status (admin only)",
)
def update_user(
    user_id: str,
    payload: AdminUserUpdateRequest,
    request: Request,
    admin_user: AdminUser,
    db: DbSession,
) -> UserPublic:
    updated = admin_update_user(
        db,
        admin_user=admin_user,
        target_user_id=user_id,
        payload=payload,
        ip_address=get_client_ip(request),
    )
    return UserPublic.model_validate(updated)


@router.get(
    "/audit-logs",
    response_model=list[AuditLogPublic],
    summary="View recent security & admin audit logs (admin only)",
)
def list_audit_logs(
    _: AdminUser,
    db: DbSession,
) -> list[AuditLogPublic]:
    logs = admin_list_audit_logs(db)
    return [AuditLogPublic.model_validate(entry) for entry in logs]
