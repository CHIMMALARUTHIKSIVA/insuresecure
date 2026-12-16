"""Add milestone_progress_paise to wallet_accounts and create insurance_coupons table.

Revision ID: 20261216_0003
Revises: 20261216_0002
Create Date: 2026-12-16 22:55:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "20261216_0003"
down_revision: str | Sequence[str] | None = "20261216_0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "wallet_accounts",
        sa.Column(
            "milestone_progress_paise",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),
    )

    op.create_table(
        "insurance_coupons",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("wallet_id", sa.String(length=36), nullable=False),
        sa.Column("payment_order_id", sa.String(length=64), nullable=True),
        sa.Column("coupon_code", sa.String(length=32), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("amount_paise", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("rule_applied", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("redeemed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["wallet_id"], ["wallet_accounts.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_insurance_coupons_coupon_code", "insurance_coupons", ["coupon_code"], unique=True)
    op.create_index("ix_insurance_coupons_created_at", "insurance_coupons", ["created_at"], unique=False)
    op.create_index("ix_insurance_coupons_payment_order_id", "insurance_coupons", ["payment_order_id"], unique=False)
    op.create_index("ix_insurance_coupons_status", "insurance_coupons", ["status"], unique=False)
    op.create_index("ix_insurance_coupons_user_id", "insurance_coupons", ["user_id"], unique=False)
    op.create_index("ix_insurance_coupons_wallet_id", "insurance_coupons", ["wallet_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_insurance_coupons_wallet_id", table_name="insurance_coupons")
    op.drop_index("ix_insurance_coupons_user_id", table_name="insurance_coupons")
    op.drop_index("ix_insurance_coupons_status", table_name="insurance_coupons")
    op.drop_index("ix_insurance_coupons_payment_order_id", table_name="insurance_coupons")
    op.drop_index("ix_insurance_coupons_created_at", table_name="insurance_coupons")
    op.drop_index("ix_insurance_coupons_coupon_code", table_name="insurance_coupons")
    op.drop_table("insurance_coupons")

    op.drop_column("wallet_accounts", "milestone_progress_paise")
