import json
import urllib.error
import urllib.request
from dataclasses import dataclass
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.user import User
from app.prompts.registry import (
    ACTIVE_CHATBOT_PROMPT_VERSION,
    ACTIVE_RECOMMEND_PROMPT_VERSION,
    CHATBOT_PROMPTS,
    RECOMMENDATION_PROMPTS,
    get_chatbot_prompt,
    get_recommend_prompt,
)
from app.schemas.ai import (
    ChatRequest,
    ChatResponse,
    PromptCatalogResponse,
    PromptVersionPublic,
    RecommendedPlanPublic,
    RecommendRequest,
    RecommendResponse,
)
from app.services.auth_service import record_audit_log
from app.services.payment_service import (
    COUPON_RULES,
    get_coupons_overview,
    get_wallet_summary,
    list_user_payments,
)


@dataclass(frozen=True)
class InsurancePlanSpec:
    """Authorized partner gadget insurance plan specification."""

    plan_id: str
    plan_name: str
    provider: str
    supported_gadgets: tuple[str, ...]
    max_device_age_months: int
    base_premium_inr: Decimal
    duration_months: int
    covered_risks: tuple[str, ...]
    coverage_summary: str
    key_exclusions: tuple[str, ...]


PLAN_CATALOG: tuple[InsurancePlanSpec, ...] = (
    InsurancePlanSpec(
        plan_id="PLAN_SCREEN_SHIELD",
        plan_name="Screen Shield Essential",
        provider="InsureSave Partner Shield",
        supported_gadgets=("smartphone", "tablet", "smartwatch"),
        max_device_age_months=36,
        base_premium_inr=Decimal("299.00"),
        duration_months=12,
        covered_risks=("screen_damage",),
        coverage_summary="Covers 1 cracked or shattered display replacement up to ₹15,000.",
        key_exclusions=(
            "Cosmetic scratches not affecting touch/display",
            "Liquid spill, theft, or loss",
            "Pre-existing screen cracks",
        ),
    ),
    InsurancePlanSpec(
        plan_id="PLAN_ACCIDENTAL_LIQUID",
        plan_name="Accidental & Liquid Guard",
        provider="InsureSave Partner Shield",
        supported_gadgets=("smartphone", "laptop", "tablet", "smartwatch"),
        max_device_age_months=24,
        base_premium_inr=Decimal("599.00"),
        duration_months=12,
        covered_risks=("screen_damage", "liquid_spill", "hardware_breakdown"),
        coverage_summary=(
            "Covers accidental drops, cracked screens, liquid spills, and post-warranty "
            "hardware failures up to ₹50,000."
        ),
        key_exclusions=(
            "Theft or mysterious disappearance",
            "Unauthorized third-party repairs",
            "Intentional damage",
        ),
    ),
    InsurancePlanSpec(
        plan_id="PLAN_COMPLETE_PRO",
        plan_name="Complete Theft + Damage Pro",
        provider="InsureSave Partner Assure",
        supported_gadgets=("smartphone", "laptop", "tablet"),
        max_device_age_months=18,
        base_premium_inr=Decimal("999.00"),
        duration_months=12,
        covered_risks=("screen_damage", "liquid_spill", "theft_loss", "hardware_breakdown"),
        coverage_summary=(
            "Comprehensive protection against screen damage, liquid spills, burglary/theft, "
            "and electrical surges up to ₹1,00,000."
        ),
        key_exclusions=(
            "Unattended loss in public spaces without FIR",
            "Devices older than 18 months at policy start",
            "Accessories and chargers",
        ),
    ),
    InsurancePlanSpec(
        plan_id="PLAN_LAPTOP_WORKSAFE",
        plan_name="Laptop WorkSafe Care",
        provider="InsureSave Partner Assure",
        supported_gadgets=("laptop",),
        max_device_age_months=36,
        base_premium_inr=Decimal("749.00"),
        duration_months=12,
        covered_risks=("screen_damage", "liquid_spill", "hardware_breakdown"),
        coverage_summary=(
            "Tailored for laptops: motherboard surge, keyboard liquid spill, and display "
            "replacement up to ₹85,000."
        ),
        key_exclusions=(
            "Battery wear-and-tear degradation",
            "Theft without forced entry",
            "Software or data recovery",
        ),
    ),
)

MAX_STACKABLE_COUPONS = 5
COUPON_DISCOUNT_INR = Decimal("20.00")


def _call_gemini(system_prompt: str, user_prompt: str) -> str | None:
    """Call Gemini REST API if GEMINI_API_KEY is configured; return None on fallback."""
    settings = get_settings()
    if not settings.GEMINI_API_KEY:
        return None

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
    )
    payload = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {"temperature": 0.3, "maxOutputTokens": 600},
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        candidates = body.get("candidates") or []
        if candidates:
            parts = candidates[0].get("content", {}).get("parts") or []
            if parts and parts[0].get("text"):
                return str(parts[0]["text"]).strip()
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError):
        return None
    return None


def list_prompt_versions() -> PromptCatalogResponse:
    """Return all versioned system prompts for recommendation and chatbot."""
    return PromptCatalogResponse(
        active_recommend_version=ACTIVE_RECOMMEND_PROMPT_VERSION,
        active_chatbot_version=ACTIVE_CHATBOT_PROMPT_VERSION,
        recommendation_prompts=[
            PromptVersionPublic(
                version=p.version,
                domain=p.domain,
                title=p.title,
                changelog=p.changelog,
                is_active=(p.version == ACTIVE_RECOMMEND_PROMPT_VERSION),
            )
            for p in RECOMMENDATION_PROMPTS.values()
        ],
        chatbot_prompts=[
            PromptVersionPublic(
                version=p.version,
                domain=p.domain,
                title=p.title,
                changelog=p.changelog,
                is_active=(p.version == ACTIVE_CHATBOT_PROMPT_VERSION),
            )
            for p in CHATBOT_PROMPTS.values()
        ],
    )


def recommend_plans(
    db: Session,
    user: User,
    payload: RecommendRequest,
    *,
    ip_address: str | None = None,
) -> RecommendResponse:
    """Score eligible plans from questionnaire answers and generate AI-backed explanations."""
    prompt_tpl = get_recommend_prompt(payload.prompt_version)
    wallet = get_wallet_summary(db, user.id)
    coupons_overview = get_coupons_overview(db, user.id)
    active_coupons = coupons_overview.active_coupons_count

    eligible = [
        plan
        for plan in PLAN_CATALOG
        if payload.gadget_type in plan.supported_gadgets
        and payload.device_age_months <= plan.max_device_age_months
    ]
    if not eligible:
        eligible = [
            plan for plan in PLAN_CATALOG if payload.gadget_type in plan.supported_gadgets
        ]

    scored: list[tuple[int, InsurancePlanSpec, int, Decimal, Decimal]] = []
    requested_risks = set(payload.primary_risks)

    for plan in eligible:
        covered = set(plan.covered_risks)
        risk_matches = len(requested_risks & covered)
        score = int((risk_matches / len(requested_risks)) * 60)

        # Usage environment & device value alignment
        if (
            (payload.usage_environment in {"daily_commute", "travel_heavy"} and "theft_loss" in covered)
            or (payload.usage_environment == "home_office" and "liquid_spill" in covered)
        ):
            score += 15
        else:
            score += 10

        if payload.purchase_price_inr >= Decimal(40000) and plan.base_premium_inr >= Decimal(599):
            score += 15
        else:
            score += 10

        # Apply Rule 9: max 5 coupons (₹100), minimum ₹1 payable
        coupons_applied = 0
        discount = Decimal("0.00")
        if payload.apply_wallet_coupons and active_coupons > 0:
            max_by_price = int((plan.base_premium_inr - Decimal("1.00")) // COUPON_DISCOUNT_INR)
            coupons_applied = min(active_coupons, MAX_STACKABLE_COUPONS, max(0, max_by_price))
            discount = (Decimal(coupons_applied) * COUPON_DISCOUNT_INR).quantize(Decimal("0.01"))

        net_payable = (plan.base_premium_inr - discount).quantize(Decimal("0.01"))

        if payload.monthly_budget_inr is not None:
            monthly_equivalent = net_payable / Decimal(plan.duration_months)
            if monthly_equivalent <= payload.monthly_budget_inr:
                score += 10

        scored.append((min(score, 100), plan, coupons_applied, discount, net_payable))

    scored.sort(key=lambda item: item[0], reverse=True)
    top_items = scored[:3]

    top_plan = top_items[0][1]
    top_net = top_items[0][4]
    top_discount = top_items[0][3]

    # Try live Gemini summary when GEMINI_API_KEY is configured
    gemini_context = {
        "questionnaire": payload.model_dump(mode="json"),
        "active_coupons": active_coupons,
        "candidates": [
            {
                "plan_name": item[1].plan_name,
                "match_score": item[0],
                "base_premium_inr": str(item[1].base_premium_inr),
                "coupon_discount_inr": str(item[3]),
                "net_payable_inr": str(item[4]),
                "covered_risks": list(item[1].covered_risks),
            }
            for item in top_items
        ],
    }
    ai_text = _call_gemini(
        prompt_tpl.system_prompt,
        "Summarize the top recommendation in 2-3 clear sentences based on this JSON:\n"
        + json.dumps(gemini_context),
    )
    engine_mode = "gemini_ai" if ai_text else "rule_plus_ai_fallback"

    if not ai_text:
        risk_labels = ", ".join(r.replace("_", " ") for r in payload.primary_risks)
        coupon_note = (
            f" Applying {top_items[0][2]}× ₹20 coupon(s) saves ₹{top_discount:.2f}, bringing "
            f"net payable to ₹{top_net:.2f}."
            if top_items[0][2] > 0
            else " Complete ₹100 Paytm Scan & Pay milestones to unlock ₹20 coupons for extra savings."
        )
        ai_text = (
            f"For your {payload.brand_model} ({payload.gadget_type}, {payload.device_age_months} "
            f"months old) used in {payload.usage_environment.replace('_', ' ')} with focus on "
            f"{risk_labels}, {top_plan.plan_name} is the strongest match.{coupon_note}"
        )

    recommendations = [
        RecommendedPlanPublic(
            plan_id=plan.plan_id,
            plan_name=plan.plan_name,
            provider=plan.provider,
            match_score=score,
            coverage_summary=plan.coverage_summary,
            covered_risks=list(plan.covered_risks),
            duration_months=plan.duration_months,
            base_premium_inr=plan.base_premium_inr,
            coupons_applied=coupons_applied,
            coupon_discount_inr=discount,
            net_payable_inr=net_payable,
            why_recommended=(
                f"Matches {len(requested_risks & set(plan.covered_risks))}/{len(requested_risks)} "
                f"selected risks for your {payload.brand_model} "
                f"({payload.usage_environment.replace('_', ' ')})."
            ),
            key_exclusions=list(plan.key_exclusions),
        )
        for score, plan, coupons_applied, discount, net_payable in top_items
    ]

    record_audit_log(
        db,
        action="ai.recommend",
        actor_user_id=user.id,
        target_user_id=user.id,
        details=f"prompt_version={prompt_tpl.version} gadget={payload.gadget_type} engine={engine_mode}",
        ip_address=ip_address,
    )
    db.commit()

    return RecommendResponse(
        prompt_version=prompt_tpl.version,
        prompt_title=prompt_tpl.title,
        engine_mode=engine_mode,
        active_coupons_available=active_coupons,
        wallet_balance_inr=wallet.available_balance_inr,
        ai_summary=ai_text,
        recommendations=recommendations,
    )


def chat_with_assistant(
    db: Session,
    user: User,
    payload: ChatRequest,
    *,
    ip_address: str | None = None,
) -> ChatResponse:
    """Answer user questions using live read-only wallet/coupon/payment context."""
    prompt_tpl = get_chatbot_prompt(payload.prompt_version)
    wallet = get_wallet_summary(db, user.id)
    coupons = get_coupons_overview(db, user.id)
    recent_payments = list_user_payments(db, user.id, limit=5)

    user_context = {
        "customer_name": user.full_name,
        "wallet_balance_inr": str(wallet.available_balance_inr),
        "active_coupons_count": coupons.active_coupons_count,
        "milestone_progress_inr": str(coupons.milestone_progress_inr),
        "next_coupon_remaining_inr": str(coupons.next_coupon_remaining_inr),
        "recent_payments": [
            {
                "order_id": p.order_id,
                "payee_name": p.payee_name,
                "amount_inr": f"{p.amount_paise / 100:.2f}",
                "status": p.status,
            }
            for p in recent_payments
        ],
        "coupon_rules": [
            {"title": r.title, "description": r.description} for r in COUPON_RULES
        ],
    }

    history_text = "\n".join(f"{m.role}: {m.content}" for m in payload.history[-6:])
    full_user_prompt = (
        f"Live Read-Only Context:\n{json.dumps(user_context)}\n\n"
        f"Conversation History:\n{history_text}\n\n"
        f"Customer Question: {payload.message}"
    )

    ai_reply = _call_gemini(prompt_tpl.system_prompt, full_user_prompt)
    engine_mode = "gemini_ai" if ai_reply else "context_aware_fallback"

    if not ai_reply:
        q = payload.message.lower()
        if any(word in q for word in ("balance", "wallet", "money", "add")):
            ai_reply = (
                f"Your InsureSave Wallet balance is ₹{wallet.available_balance_inr:.2f}, and you "
                f"have {coupons.active_coupons_count} active ₹20 Insurance Coupon(s). You can add "
                "money anytime on the Wallet page."
            )
        elif any(word in q for word in ("coupon", "100", "20", "milestone", "rule")):
            ai_reply = (
                f"Every ₹100 of verified Paytm Scan & Pay unlocks a ₹20 Insurance Coupon "
                f"(up to 5/day and 25/month, valid 90 days). Your current milestone progress is "
                f"₹{coupons.milestone_progress_inr:.2f}/₹100.00 — pay "
                f"₹{coupons.next_coupon_remaining_inr:.2f} more to unlock your next ₹20 coupon!"
            )
        elif any(word in q for word in ("paytm", "scan", "qr", "phone", "laptop")):
            ai_reply = (
                "On Scan & Pay, scan any UPI/Paytm QR with your camera (or Take QR Photo on phone), "
                "enter the amount on the keypad, and click Pay Now. On a phone it opens the Paytm "
                "app directly (paytmmp://); on a laptop it redirects to Paytm web."
            )
        elif any(word in q for word in ("recommend", "plan", "insurance", "gadget", "phone")):
            ai_reply = (
                "Open the AI Recommend page and fill out the gadget questionnaire (device type, "
                "price, age, and risks). We'll score eligible plans and automatically show how "
                f"your {coupons.active_coupons_count} active ₹20 coupon(s) reduce the premium."
            )
        else:
            ai_reply = (
                f"Hi {user.full_name}! Your wallet balance is ₹{wallet.available_balance_inr:.2f}, "
                f"milestone progress is ₹{coupons.milestone_progress_inr:.2f}/₹100.00, and you have "
                f"{coupons.active_coupons_count} active ₹20 coupon(s). Ask me about Scan & Pay, "
                "₹100→₹20 coupon rules, or gadget insurance recommendations!"
            )

    record_audit_log(
        db,
        action="ai.chat",
        actor_user_id=user.id,
        target_user_id=user.id,
        details=f"prompt_version={prompt_tpl.version} engine={engine_mode}",
        ip_address=ip_address,
    )
    db.commit()

    return ChatResponse(
        reply=ai_reply,
        prompt_version=prompt_tpl.version,
        prompt_title=prompt_tpl.title,
        engine_mode=engine_mode,
        suggested_questions=[
            "How many ₹20 coupons do I have?",
            "How much more to pay for my next coupon?",
            "How does Paytm Scan & Pay work on phone vs laptop?",
        ],
    )
