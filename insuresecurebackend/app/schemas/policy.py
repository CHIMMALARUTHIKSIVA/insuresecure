from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class PolicyClaimRequest(BaseModel):
    policy_id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=2, max_length=160)
    category: Literal["theft", "protection", "warranty"]
    coverage_limit: str = Field(min_length=1, max_length=64)
    premium_inr: Decimal = Field(gt=0, decimal_places=2)
    payment_mode: Literal["wallet", "manual", "split"]
    manual_payment_method: str | None = Field(default=None, max_length=32)


class PurchasedPolicyPublic(BaseModel):
    id: str
    policy_id: str
    policy_number: str
    title: str
    category: str
    coverage_limit: str
    premium_inr: Decimal
    wallet_used_inr: Decimal
    manual_paid_inr: Decimal
    payment_mode: str
    manual_payment_method: str | None = None
    status: str
    purchased_at: datetime


class PolicyClaimResponse(BaseModel):
    policy: PurchasedPolicyPublic
    wallet_balance_inr: Decimal
    message: str


class MyPoliciesResponse(BaseModel):
    policies: list[PurchasedPolicyPublic]
