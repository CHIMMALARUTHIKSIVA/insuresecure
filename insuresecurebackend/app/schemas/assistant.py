from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

SUPPORTED_DEVICE_CATEGORIES = {
    "smartphone",
    "laptop",
    "tablet",
    "smartwatch",
    "earbuds/headphones",
    "camera",
    "gaming console",
    "car",
    "two_wheeler",
    "e-bike/e-scooter",
    "TV",
    "refrigerator",
    "washing machine",
    "AC",
    "other",
}


class DeviceRegisterRequest(BaseModel):
    category: str = Field(min_length=2, max_length=48)
    brand: str = Field(min_length=1, max_length=80)
    model: str = Field(min_length=1, max_length=120)
    purchase_year: int = Field(ge=2010, le=2027)
    purchase_price_inr: int = Field(gt=0, le=50000000)
    condition: Literal["new", "good", "used", "damaged"] = "good"
    identifier: str | None = Field(default=None, max_length=64)
    custom_description: str | None = Field(default=None, max_length=120)


class RegisteredDevicePublic(BaseModel):
    id: str
    category: str
    brand: str
    model: str
    purchase_year: int
    purchase_price_inr: int
    condition: str
    identifier_last4: str | None = None
    imei_or_serial_verified: bool
    created_at: datetime


class DeviceListResponse(BaseModel):
    devices: list[RegisteredDevicePublic]


class UiStateInput(BaseModel):
    active_filters: list[str] = Field(default_factory=list)
    search_query: str = ""
    visible_plan_ids: list[str] = Field(default_factory=list)
    device_registered: bool = False


class AssistantChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    ui_state: UiStateInput = Field(default_factory=UiStateInput)


class RecommendationItem(BaseModel):
    plan_id: str
    label: Literal["BEST_MATCH", "GOOD_VALUE", "COMPLETE_YOUR_COVER"]
    fit_score: int
    reason: str
    purchasable: bool
    blocked_reason: str | None = None


class AssistantAction(BaseModel):
    type: Literal[
        "OPEN_DEVICE_REGISTRATION",
        "CONFIRM_DEVICE",
        "APPLY_FILTER",
        "HIGHLIGHT_PLANS",
        "SCROLL_TO_PLAN",
        "OPEN_PLAN_DETAILS",
        "OPEN_CLAIM_FLOW",
        "COMPARE_PLANS",
        "CLEAR_FILTERS",
        "NONE",
    ]
    payload: dict[str, Any] = Field(default_factory=dict)


class DeviceExtraction(BaseModel):
    category: str | None = None
    brand: str | None = None
    model: str | None = None
    purchase_year: int | None = None
    purchase_price_inr: int | None = None
    condition: str | None = None
    identifier_last4: str | None = None
    missing_fields: list[str] = Field(default_factory=list)


class AssistantChatResponse(BaseModel):
    message: str
    language: Literal["en", "hi", "te", "hinglish"] = "en"
    recommendations: list[RecommendationItem] = Field(default_factory=list)
    actions: list[AssistantAction] = Field(default_factory=list)
    device_extraction: DeviceExtraction = Field(default_factory=DeviceExtraction)
    follow_up_chips: list[str] = Field(default_factory=list)
    confidence: Literal["high", "medium", "low"] = "high"
    needs_human_support: bool = False
