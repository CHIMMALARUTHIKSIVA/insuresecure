import argparse
import sys

from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.services.auth_service import get_user_by_email, record_audit_log


def seed_admin() -> None:
    """Create or verify the initial administrator account from settings."""
    settings = get_settings()
    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        existing = get_user_by_email(db, settings.SEED_ADMIN_EMAIL)
        if existing is not None:
            if existing.role != UserRole.ADMIN.value:
                existing.role = UserRole.ADMIN.value
                record_audit_log(
                    db,
                    action="cli.admin_promoted",
                    target_user_id=existing.id,
                    details=f"Promoted {existing.email} to admin via CLI",
                )
                db.commit()
            print(f"Admin account ready: {existing.email}")
            return

        admin = User(
            full_name=settings.SEED_ADMIN_NAME,
            email=settings.SEED_ADMIN_EMAIL.strip().lower(),
            password_hash=hash_password(settings.SEED_ADMIN_PASSWORD),
            role=UserRole.ADMIN.value,
            is_active=True,
        )
        db.add(admin)
        db.flush()
        record_audit_log(
            db,
            action="cli.admin_seeded",
            actor_user_id=admin.id,
            target_user_id=admin.id,
            details=f"Seeded initial admin ({admin.email})",
        )
        db.commit()
        print(f"Created admin account: {admin.email}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="InsureSave management CLI")
    subparsers = parser.add_subparsers(dest="command", required=True)
    subparsers.add_parser("seed-admin", help="Create initial admin user from env settings")

    args = parser.parse_args(argv)
    if args.command == "seed-admin":
        seed_admin()
        return 0
    return 1


if __name__ == "__main__":
    sys.exit(main())
