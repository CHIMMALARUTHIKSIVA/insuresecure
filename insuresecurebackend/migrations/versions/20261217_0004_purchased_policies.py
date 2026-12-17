"""Add purchased_policies table.

Revision ID: 20261217_0004
Revises: 20261216_0003
Create Date: 2026-12-17
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261217_0004"
down_revision: str | None = "20261216_0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "purchased_policies",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("policy_id", sa.String(length=64), nullable=False),
        sa.Column("policy_number", sa.String(length=32), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("category", sa.String(length=32), nullable=False),
        sa.Column("coverage_limit", sa.String(length=64), nullable=False),
        sa.Column("premium_paise", sa.Integer(), nullable=False),
        sa.Column("wallet_used_paise", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("manual_paid_paise", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("payment_mode", sa.String(length=20), nullable=False),
        sa.Column("manual_payment_method", sa.String(length=32), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="active"),
        sa.Column("purchased_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("policy_number"),
    )
    op.create_index("ix_purchased_policies_user_id", "purchased_policies", ["user_id"])
    op.create_index("ix_purchased_policies_policy_id", "purchased_policies", ["policy_id"])
    op.create_index("ix_purchased_policies_category", "purchased_policies", ["category"])
    op.create_index("ix_purchased_policies_purchased_at", "purchased_policies", ["purchased_at"])


def downgrade() -> None:
    op.drop_index("ix_purchased_policies_purchased_at", table_name="purchased_policies")
    op.drop_index("ix_purchased_policies_category", table_name="purchased_policies")
    op.drop_index("ix_purchased_policies_policy_id", table_name="purchased_policies")
    op.drop_index("ix_purchased_policies_user_id", table_name="purchased_policies")
    op.drop_table("purchased_policies")
