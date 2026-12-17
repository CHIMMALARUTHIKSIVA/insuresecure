"""Add wallet_accounts, wallet_ledger, and payment_transactions tables.

Revision ID: 20261216_0002
Revises: 20261216_0001
Create Date: 2026-12-16 22:10:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "20261216_0002"
down_revision: str | Sequence[str] | None = "20261216_0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "wallet_accounts",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("available_balance_paise", sa.Integer(), nullable=False),
        sa.Column("pending_balance_paise", sa.Integer(), nullable=False),
        sa.Column("total_earned_paise", sa.Integer(), nullable=False),
        sa.Column("total_redeemed_paise", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_wallet_accounts_user_id", "wallet_accounts", ["user_id"], unique=True)

    op.create_table(
        "wallet_ledger",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("wallet_id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("entry_type", sa.String(length=20), nullable=False),
        sa.Column("amount_paise", sa.Integer(), nullable=False),
        sa.Column("balance_after_paise", sa.Integer(), nullable=False),
        sa.Column("reference_id", sa.String(length=64), nullable=True),
        sa.Column("description", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["wallet_id"], ["wallet_accounts.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_wallet_ledger_created_at", "wallet_ledger", ["created_at"], unique=False)
    op.create_index("ix_wallet_ledger_entry_type", "wallet_ledger", ["entry_type"], unique=False)
    op.create_index("ix_wallet_ledger_reference_id", "wallet_ledger", ["reference_id"], unique=False)
    op.create_index("ix_wallet_ledger_user_id", "wallet_ledger", ["user_id"], unique=False)
    op.create_index("ix_wallet_ledger_wallet_id", "wallet_ledger", ["wallet_id"], unique=False)

    op.create_table(
        "payment_transactions",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("order_id", sa.String(length=64), nullable=False),
        sa.Column("idempotency_key", sa.String(length=64), nullable=True),
        sa.Column("payee_vpa", sa.String(length=120), nullable=False),
        sa.Column("payee_name", sa.String(length=120), nullable=False),
        sa.Column("amount_paise", sa.Integer(), nullable=False),
        sa.Column("currency", sa.String(length=8), nullable=False),
        sa.Column("note", sa.String(length=255), nullable=True),
        sa.Column("raw_qr_data", sa.Text(), nullable=True),
        sa.Column("device_type", sa.String(length=16), nullable=False),
        sa.Column("channel", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("cashback_paise", sa.Integer(), nullable=False),
        sa.Column("paytm_txn_id", sa.String(length=120), nullable=True),
        sa.Column("paytm_deeplink", sa.Text(), nullable=False),
        sa.Column("upi_deeplink", sa.Text(), nullable=False),
        sa.Column("desktop_redirect_url", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "idempotency_key", name="uq_payment_user_idempotency"),
    )
    op.create_index("ix_payment_transactions_created_at", "payment_transactions", ["created_at"], unique=False)
    op.create_index("ix_payment_transactions_idempotency_key", "payment_transactions", ["idempotency_key"], unique=False)
    op.create_index("ix_payment_transactions_order_id", "payment_transactions", ["order_id"], unique=True)
    op.create_index("ix_payment_transactions_status", "payment_transactions", ["status"], unique=False)
    op.create_index("ix_payment_transactions_user_id", "payment_transactions", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_payment_transactions_user_id", table_name="payment_transactions")
    op.drop_index("ix_payment_transactions_status", table_name="payment_transactions")
    op.drop_index("ix_payment_transactions_order_id", table_name="payment_transactions")
    op.drop_index("ix_payment_transactions_idempotency_key", table_name="payment_transactions")
    op.drop_index("ix_payment_transactions_created_at", table_name="payment_transactions")
    op.drop_table("payment_transactions")

    op.drop_index("ix_wallet_ledger_wallet_id", table_name="wallet_ledger")
    op.drop_index("ix_wallet_ledger_user_id", table_name="wallet_ledger")
    op.drop_index("ix_wallet_ledger_reference_id", table_name="wallet_ledger")
    op.drop_index("ix_wallet_ledger_entry_type", table_name="wallet_ledger")
    op.drop_index("ix_wallet_ledger_created_at", table_name="wallet_ledger")
    op.drop_table("wallet_ledger")

    op.drop_index("ix_wallet_accounts_user_id", table_name="wallet_accounts")
    op.drop_table("wallet_accounts")
