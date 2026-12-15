from pathlib import Path

from fastapi import APIRouter, Request, status
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.templating import Jinja2Templates

from app.api.deps import DbSession, OptionalUser
from app.models.user import UserRole
from app.services.auth_service import admin_list_audit_logs, admin_list_users

TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"
templates = Jinja2Templates(directory=str(TEMPLATES_DIR))

router = APIRouter(include_in_schema=False)


@router.get("/", response_class=HTMLResponse)
def landing_page(
    request: Request,
    current_user: OptionalUser,
):
    return templates.TemplateResponse(
        request,
        "landing.html",
        {"user": current_user},
    )


@router.get("/register", response_class=HTMLResponse)
def register_page(
    request: Request,
    current_user: OptionalUser,
):
    if current_user is not None:
        return RedirectResponse(url="/dashboard", status_code=status.HTTP_303_SEE_OTHER)
    return templates.TemplateResponse(
        request,
        "register.html",
        {"user": None},
    )


@router.get("/login", response_class=HTMLResponse)
def login_page(
    request: Request,
    current_user: OptionalUser,
):
    if current_user is not None:
        return RedirectResponse(url="/dashboard", status_code=status.HTTP_303_SEE_OTHER)
    return templates.TemplateResponse(
        request,
        "login.html",
        {"user": None, "registered": request.query_params.get("registered") == "1"},
    )


@router.get("/dashboard", response_class=HTMLResponse)
def dashboard_page(
    request: Request,
    current_user: OptionalUser,
):
    if current_user is None:
        return RedirectResponse(url="/login", status_code=status.HTTP_303_SEE_OTHER)
    return templates.TemplateResponse(
        request,
        "dashboard.html",
        {"user": current_user},
    )


@router.get("/profile", response_class=HTMLResponse)
def profile_page(
    request: Request,
    current_user: OptionalUser,
):
    if current_user is None:
        return RedirectResponse(url="/login", status_code=status.HTTP_303_SEE_OTHER)
    return templates.TemplateResponse(
        request,
        "profile.html",
        {"user": current_user},
    )


@router.get("/admin", response_class=HTMLResponse)
def admin_page(
    request: Request,
    current_user: OptionalUser,
    db: DbSession,
):
    if current_user is None:
        return RedirectResponse(url="/login", status_code=status.HTTP_303_SEE_OTHER)
    if current_user.role != UserRole.ADMIN.value:
        return templates.TemplateResponse(
            request,
            "forbidden.html",
            {"user": current_user},
            status_code=status.HTTP_403_FORBIDDEN,
        )

    users = admin_list_users(db)
    audit_logs = admin_list_audit_logs(db, limit=25)
    return templates.TemplateResponse(
        request,
        "admin.html",
        {
            "user": current_user,
            "users": users,
            "audit_logs": audit_logs,
        },
    )
