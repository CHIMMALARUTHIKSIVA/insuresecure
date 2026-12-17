from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class RecommendRequest(BaseModel):
    """Questionnaire form inputs for AI-assisted gadget insurance recommendation."""

    gadget_type: Literal["smartphone", "laptop", "tablet", "smartwatch"]
    brand_model: str = Field(..., min_length=2, max_length=120)
    purchase_price_inr: Decimal = Field(..., gt=Decimal(0), le=Decimal(500000))
    device_age_months: int = Field(..., ge=0, le=60)
    primary_risks: list[
        Literal["screen_damage", "liquid_spill", "theft_loss", "hardware_breakdown"]
    ] = Field(..., min_length=1)
    usage_environment: Literal[
        "daily_commute",
        "home_office",
        "travel_heavy",
        "student_campus",
    ] = "daily_commute"
    monthly_budget_inr: Decimal | None = Field(default=None, gt=Decimal(0), le=Decimal(50000))
    apply_wallet_coupons: bool = True
    prompt_version: str | None = Field(default=None, max_length=32)


class RecommendedPlanPublic(BaseModel):
    """Eligible insurance plan scored and explained for the user's questionnaire."""

    plan_id: str
    plan_name: str
    provider: str
    match_score: int
    coverage_summary: str
    covered_risks: list[str]
    duration_months: int
    base_premium_inr: Decimal
    coupons_applied: int
    coupon_discount_inr: Decimal
    net_payable_inr: Decimal
    why_recommended: str
    key_exclusions: list[str]


class RecommendResponse(BaseModel):
    """AI recommendation response including prompt version metadata."""

    prompt_version: str
    prompt_title: str
    engine_mode: str
    active_coupons_available: int
    wallet_balance_inr: Decimal
    ai_summary: str
    recommendations: list[RecommendedPlanPublic]


class ChatMessage(BaseModel):
    """Single message in the chatbot conversation history."""

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    """Customer message sent to the InsureSave AI Support Chatbot."""

    message: str = Field(..., min_length=1, max_length=2000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=12)
    prompt_version: str | None = Field(default=None, max_length=32)


class ChatResponse(BaseModel):
    """Chatbot reply with prompt version and suggested follow-up prompts."""

    reply: str
    prompt_version: str
    prompt_title: str
    engine_mode: str
    suggested_questions: list[str]


class PromptVersionPublic(BaseModel):
    """Metadata for a registered system prompt version."""

    version: str
    domain: str
    title: str
    changelog: str
    is_active: bool


class PromptCatalogResponse(BaseModel):
    """All versioned system prompts for recommendation and chatbot."""

    active_recommend_version: str
    active_chatbot_version: str
    recommendation_prompts: list[PromptVersionPublic]
    chatbot_prompts: list[PromptVersionPublic]
