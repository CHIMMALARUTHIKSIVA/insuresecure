"""Add registered_devices table.

Revision ID: 20261217_0005
Revises: 20261217_0004
Create Date: 2026-12-17
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261217_0005"
down_revision: str | None = "20261217_0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "registered_devices",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("category", sa.String(length=48), nullable=False),
        sa.Column("brand", sa.String(length=80), nullable=False),
        sa.Column("model", sa.String(length=120), nullable=False),
        sa.Column("purchase_year", sa.Integer(), nullable=False),
        sa.Column("purchase_price_inr", sa.Integer(), nullable=False),
        sa.Column("condition", sa.String(length=24), nullable=False, server_default="good"),
        sa.Column("identifier_last4", sa.String(length=8), nullable=True),
        sa.Column("imei_or_serial_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_registered_devices_user_id", "registered_devices", ["user_id"])
    op.create_index("ix_registered_devices_category", "registered_devices", ["category"])
    op.create_index("ix_registered_devices_created_at", "registered_devices", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_registered_devices_created_at", table_name="registered_devices")
    op.drop_index("ix_registered_devices_category", table_name="registered_devices")
    op.drop_index("ix_registered_devices_user_id", table_name="registered_devices")
    op.drop_table("registered_devices")
