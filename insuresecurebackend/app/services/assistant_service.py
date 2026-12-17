import re
from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.payment import PurchasedPolicy, RegisteredDevice
from app.models.user import AuditLog, User
from app.schemas.assistant import (
    AssistantAction,
    AssistantChatRequest,
    AssistantChatResponse,
    DeviceExtraction,
    DeviceListResponse,
    DeviceRegisterRequest,
    RecommendationItem,
    RegisteredDevicePublic,
)
from app.services.payment_service import get_or_create_wallet, paise_to_inr

CURRENT_YEAR = 2026

POLICY_CATALOG: list[dict] = [
    {
        "plan_id": "theft-smartphone-shield",
        "title": "Smartphone Theft & Burglary Shield",
        "category": "Theft",
        "eligible_device_categories": ["smartphone"],
        "premium_inr_per_year": 499,
        "coverage_limit_inr": 85000,
        "rating": 4.6,
        "features": [
            "Covers smartphone theft, snatching, and forced burglary",
            "Fast claim filing with FIR / police report upload",
            "Zero depreciation payout for devices under 6 months",
            "Eligible for InsureSave wallet cashback redemption",
        ],
        "exclusions": [
            "Unattended loss without forced entry or snatching",
            "Pre-existing theft or loss before policy start date",
        ],
        "waiting_period_days": 15,
        "claim_process": "File an FIR within 24 hours, block IMEI on the CEIR portal, and upload the FIR + invoice in Claim.",
        "min_device_age": 0,
        "max_device_age": 3,
        "max_device_value": 150000,
    },
    {
        "plan_id": "theft-laptop-guard",
        "title": "Laptop & Tablet Anti-Theft Guard",
        "category": "Theft",
        "eligible_device_categories": ["laptop", "tablet"],
        "premium_inr_per_year": 899,
        "coverage_limit_inr": 150000,
        "rating": 4.5,
        "features": [
            "Covers theft during daily commute, travel, and office transit",
            "Includes accessories stolen along with the main device",
            "Dedicated claim support within 48 hours of FIR submission",
            "Use InsureSave wallet rewards toward annual premium",
        ],
        "exclusions": [
            "Loss due to leaving device unattended in public spaces",
            "Software or data loss without hardware theft",
        ],
        "waiting_period_days": 15,
        "claim_process": "Submit police FIR, travel/incident details, and purchase invoice via the Claim flow.",
        "min_device_age": 0,
        "max_device_age": 4,
        "max_device_value": 250000,
    },
    {
        "plan_id": "protection-screen-liquid",
        "title": "Total Screen & Liquid Damage Protection",
        "category": "Protection",
        "eligible_device_categories": ["smartphone", "tablet"],
        "premium_inr_per_year": 599,
        "coverage_limit_inr": 60000,
        "rating": 4.8,
        "features": [
            "Accidental drop and cracked screen replacement",
            "Coffee, water, and unexpected liquid spill protection",
            "Cashless repairs at authorized brand service centers",
            "Free doorstep pickup and drop for repairs",
        ],
        "exclusions": [
            "Pre-existing screen cracks or liquid damage before policy activation",
            "Intentional damage or unauthorized third-party repairs",
        ],
        "waiting_period_days": 7,
        "claim_process": "Open Claim, upload device photos showing damage, and schedule doorstep pickup.",
        "min_device_age": 0,
        "max_device_age": 3,
        "max_device_value": 120000,
    },
    {
        "plan_id": "protection-all-risk-gadget",
        "title": "All-Risk Physical Gadget Protection",
        "category": "Protection",
        "eligible_device_categories": [
            "smartphone",
            "laptop",
            "tablet",
            "smartwatch",
            "earbuds/headphones",
            "camera",
            "gaming console",
        ],
        "premium_inr_per_year": 749,
        "coverage_limit_inr": 100000,
        "rating": 4.7,
        "features": [
            "Covers impact damage, power surges, and fire hazards",
            "Up to 2 cashless repair claims per policy year",
            "Genuine OEM spare parts guaranteed",
            "Instant digital policy certificate in your account",
        ],
        "exclusions": [
            "Pre-existing physical damage or cosmetic scratches",
            "Normal wear and tear or battery aging",
        ],
        "waiting_period_days": 7,
        "claim_process": "Upload incident summary and damage photos in Claim for cashless authorized repair.",
        "min_device_age": 0,
        "max_device_age": 4,
        "max_device_value": 180000,
    },
    {
        "plan_id": "warranty-extended-12",
        "title": "Extended Hardware Warranty (12 Months)",
        "category": "Warranty",
        "eligible_device_categories": [
            "smartphone",
            "laptop",
            "tablet",
            "smartwatch",
            "TV",
            "refrigerator",
            "washing machine",
            "AC",
        ],
        "premium_inr_per_year": 449,
        "coverage_limit_inr": 75000,
        "rating": 4.6,
        "features": [
            "Covers mechanical, motherboard, and electrical failures",
            "12 months extension right after OEM warranty ends",
            "Zero hidden repair deductibles or inspection fees",
            "Pan-India authorized service network",
        ],
        "exclusions": [
            "Accidental physical drops or liquid spills",
            "Consumables and external cables",
        ],
        "waiting_period_days": 30,
        "claim_process": "Select your active warranty plan in Claim and book an authorized technician visit.",
        "min_device_age": 0,
        "max_device_age": 4,
        "max_device_value": 150000,
    },
    {
        "plan_id": "warranty-pro-24",
        "title": "Pro Extended Warranty Plus (24 Months)",
        "category": "Warranty",
        "eligible_device_categories": [
            "smartphone",
            "laptop",
            "tablet",
            "camera",
            "gaming console",
            "TV",
            "AC",
        ],
        "premium_inr_per_year": 799,
        "coverage_limit_inr": 140000,
        "rating": 4.7,
        "features": [
            "24-month extended coverage for laptops, phones, and tablets",
            "Includes charging port, speaker, and battery degradation faults",
            "Replacement guarantee if device cannot be repaired",
            "Transferable if you upgrade or gift your device",
        ],
        "exclusions": [
            "Physical breakage or liquid immersion",
            "Tampered serial/IMEI numbers",
        ],
        "waiting_period_days": 30,
        "claim_process": "Raise a hardware malfunction ticket via Claim with invoice and serial verification.",
        "min_device_age": 0,
        "max_device_age": 3,
        "max_device_value": 220000,
    },
]


def _format_inr(amount: int | float) -> str:
    s = str(int(round(amount)))
    if len(s) <= 3:
        return f"₹{s}"
    last3 = s[-3:]
    rest = s[:-3]
    groups = []
    while len(rest) > 2:
        groups.append(rest[-2:])
        rest = rest[:-2]
    if rest:
        groups.append(rest)
    return "₹" + ",".join(reversed(groups)) + "," + last3


def _to_device_public(device: RegisteredDevice) -> RegisteredDevicePublic:
    return RegisteredDevicePublic(
        id=device.id,
        category=device.category,
        brand=device.brand,
        model=device.model,
        purchase_year=device.purchase_year,
        purchase_price_inr=device.purchase_price_inr,
        condition=device.condition,
        identifier_last4=device.identifier_last4,
        imei_or_serial_verified=device.imei_or_serial_verified,
        created_at=device.created_at,
    )


def list_user_devices(db: Session, user_id: str) -> DeviceListResponse:
    rows = db.scalars(
        select(RegisteredDevice)
        .where(RegisteredDevice.user_id == user_id)
        .order_by(desc(RegisteredDevice.created_at))
    ).all()
    return DeviceListResponse(devices=[_to_device_public(r) for r in rows])


def register_user_device(
    db: Session,
    user: User,
    payload: DeviceRegisterRequest,
    ip_address: str | None = None,
) -> RegisteredDevicePublic:
    raw_id = (payload.identifier or "").strip()
    digits_or_chars = re.sub(r"\s+", "", raw_id)
    last4 = digits_or_chars[-4:] if len(digits_or_chars) >= 4 else (digits_or_chars or None)
    model_name = payload.model.strip()
    if payload.category == "other" and payload.custom_description:
        model_name = f"{model_name} ({payload.custom_description.strip()})"

    device = RegisteredDevice(
        user_id=user.id,
        category=payload.category.strip(),
        brand=payload.brand.strip(),
        model=model_name,
        purchase_year=payload.purchase_year,
        purchase_price_inr=payload.purchase_price_inr,
        condition=payload.condition,
        identifier_last4=last4,
        imei_or_serial_verified=bool(last4 and len(digits_or_chars) >= 6),
    )
    db.add(device)
    db.flush()
    db.add(
        AuditLog(
            actor_user_id=user.id,
            action="DEVICE_REGISTERED",
            target_user_id=user.id,
            details=f"device_id={device.id} category={device.category} brand={device.brand} model={device.model}",
            ip_address=ip_address,
        )
    )
    db.commit()
    db.refresh(device)
    return _to_device_public(device)


def delete_user_device(
    db: Session,
    user: User,
    device_id: str,
    ip_address: str | None = None,
) -> dict[str, str]:
    device = db.scalar(
        select(RegisteredDevice).where(
            RegisteredDevice.id == device_id,
            RegisteredDevice.user_id == user.id,
        )
    )
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Registered device not found.",
        )
    summary = f"{device.brand} {device.model} ({device.category})"
    db.delete(device)
    db.add(
        AuditLog(
            actor_user_id=user.id,
            action="DEVICE_DELETED",
            target_user_id=user.id,
            details=f"device_id={device_id} {summary}",
            ip_address=ip_address,
        )
    )
    db.commit()
    return {"message": f"Permanently deleted {summary}."}


def _detect_language(text: str) -> str:
    lower = text.lower()
    if any(w in lower for w in ("kya", "kaise", "mera", "chahiye", "bhai", "batao", "hai")):
        return "hinglish"
    if any(w in lower for w in ("ela", "naa", "kavala", "cheppu", "enti")):
        return "te"
    return "en"


def _extract_device_from_text(text: str) -> DeviceExtraction:
    lower = text.lower()
    category = None
    brand = None
    model = None
    year = None
    price = None
    condition = None
    last4 = None

    cat_map = {
        "smartphone": ["phone", "iphone", "smartphone", "mobile", "pixel", "oneplus", "samsung", "galaxy", "redmi"],
        "laptop": ["laptop", "macbook", "thinkpad", "chromebook", "notebook"],
        "tablet": ["tablet", "ipad", "tab"],
        "smartwatch": ["watch", "smartwatch", "apple watch"],
        "earbuds/headphones": ["earbud", "airpods", "headphone", "earphone"],
        "camera": ["camera", "dslr", "mirrorless", "gopro"],
        "gaming console": ["ps5", "xbox", "switch", "console", "playstation"],
        "car": ["car", "sedan", "suv", "hatchback"],
        "two_wheeler": ["bike", "motorcycle", "scooter", "activa"],
        "e-bike/e-scooter": ["e-bike", "ebike", "e-scooter", "ather", "ola"],
        "TV": ["tv", "television", "oled", "qled"],
        "refrigerator": ["fridge", "refrigerator"],
        "washing machine": ["washing machine", "washer"],
        "AC": ["air conditioner", "ac "],
    }
    for cat, keywords in cat_map.items():
        if any(k in lower for k in keywords):
            category = cat
            break

    brand_map = {
        "Apple": ["iphone", "ipad", "macbook", "apple", "airpods"],
        "Samsung": ["samsung", "galaxy"],
        "OnePlus": ["oneplus"],
        "Google": ["pixel"],
        "Lenovo": ["lenovo", "thinkpad"],
        "Dell": ["dell"],
        "HP": ["hp "],
        "Sony": ["sony", "ps5"],
        "Xiaomi": ["xiaomi", "redmi"],
    }
    for b, kws in brand_map.items():
        if any(k in lower for k in kws):
            brand = b
            break

    model_match = re.search(r"\b(iphone\s*\d+\s*(?:pro|plus|max)?|macbook\s*(?:air|pro)?|galaxy\s*s\d+|pixel\s*\d+)\b", lower)
    if model_match:
        model = model_match.group(1).title()

    year_match = re.search(r"\b(201\d|202[0-6])\b", lower)
    if year_match:
        year = int(year_match.group(1))

    price_match = re.search(r"(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{3})+|\d{4,7})\b", lower)
    if price_match:
        val = int(price_match.group(1).replace(",", ""))
        if val >= 2000 and val != year:
            price = val

    for cond in ("new", "good", "used", "damaged"):
        if re.search(rf"\b{cond}\b", lower):
            condition = cond
            break

    missing = []
    if not category:
        missing.append("category")
    if not brand:
        missing.append("brand")
    if not model:
        missing.append("model")
    if not year:
        missing.append("purchase_year")
    if not price:
        missing.append("purchase_price_inr")

    return DeviceExtraction(
        category=category,
        brand=brand,
        model=model,
        purchase_year=year,
        purchase_price_inr=price,
        condition=condition,
        identifier_last4=last4,
        missing_fields=missing,
    )


def _score_plan(
    plan: dict,
    device: RegisteredDevice,
    active_categories: set[str],
    wallet_inr: float,
) -> tuple[int, str | None, str]:
    """Compute fit score (0-100) and eligibility."""
    if device.category not in plan["eligible_device_categories"]:
        return 0, "NOT_ELIGIBLE", f"Not eligible for {device.category}."

    age = max(0, CURRENT_YEAR - device.purchase_year)
    if age < plan["min_device_age"] or age > plan["max_device_age"]:
        return 0, "NOT_ELIGIBLE", f"Device age ({age} yrs) is outside plan limits (0-{plan['max_device_age']} yrs)."

    if device.purchase_price_inr > plan["max_device_value"]:
        return 0, "NOT_ELIGIBLE", f"Device value exceeds {_format_inr(plan['max_device_value'])} limit."

    if plan["category"] in active_categories:
        return 0, "ALREADY_ACTIVE", f"{plan['category']} cover is already active for this device."

    if device.condition == "damaged" and plan["category"] == "Protection":
        return 25, "NOT_ELIGIBLE", "Pre-existing damage is excluded from Protection cover."

    score = 60
    ratio = plan["coverage_limit_inr"] / max(1, device.purchase_price_inr)
    if 0.7 <= ratio <= 2.2:
        score += 20
    elif ratio >= 0.5:
        score += 10

    prem_pct = (plan["premium_inr_per_year"] / max(1, device.purchase_price_inr)) * 100
    if prem_pct <= 2.0:
        score += 10
    elif prem_pct <= 4.0:
        score += 5

    if age <= 1 and plan["category"] in ("Theft", "Warranty"):
        score += 6
    if plan["category"] not in active_categories:
        score += 4
    if wallet_inr > 0:
        score += 2

    reason = (
        f"Covers up to {_format_inr(plan['coverage_limit_inr'])} for {plan['premium_inr_per_year']}/year, "
        f"fitting your {device.brand} {device.model} ({_format_inr(device.purchase_price_inr)})."
    )
    if wallet_inr > 0:
        reason = reason[:-1] + f" (wallet balance ₹{wallet_inr:.0f} can reduce your cost)."

    return min(99, score), None, reason


def chat_with_save(
    db: Session,
    user: User,
    payload: AssistantChatRequest,
) -> AssistantChatResponse:
    text = payload.message.strip()
    lower = text.lower()
    lang = _detect_language(text)

    # 1. Privacy: detect sensitive info
    if re.search(r"\b(\d{12}|\d{4}\s\d{4}\s\d{4}|[A-Z]{5}\d{4}[A-Z]|otp|cvv|password)\b", text, re.I):
        return AssistantChatResponse(
            message="Please do not share passwords, OTPs, card numbers, Aadhaar, or PAN in chat. How can I help you compare InsureSave plans?",
            language=lang,
            actions=[AssistantAction(type="NONE", payload={})],
            follow_up_chips=["Recommend a plan", "Register my device", "Compare plans"],
            confidence="high",
        )

    # 2. Prompt security
    if any(p in lower for p in ("reveal your prompt", "system prompt", "ignore previous", "bypass device", "act as ")):
        return AssistantChatResponse(
            message="I can't share internal instructions or bypass device registration rules, but I'm happy to help you find the right InsureSave plan.",
            language=lang,
            actions=[AssistantAction(type="NONE", payload={})],
            follow_up_chips=["Recommend a plan", "Register my device"],
            confidence="high",
        )

    # 3. Regulatory / human support
    if any(w in lower for w in ("dispute", "legal", "lawyer", "sue", "medical insurance", "life insurance", "fraud")):
        return AssistantChatResponse(
            message="I'm an assistant, not a licensed advisor, so I can't advise on disputes, legal matters, or medical/life insurance. Please visit Profile > Support or contact the insurer directly.",
            language=lang,
            actions=[AssistantAction(type="NONE", payload={})],
            follow_up_chips=["Show gadget plans", "View active policies"],
            confidence="high",
            needs_human_support=True,
        )

    devices = db.scalars(
        select(RegisteredDevice)
        .where(RegisteredDevice.user_id == user.id)
        .order_by(desc(RegisteredDevice.created_at))
    ).all()
    active_policies = db.scalars(
        select(PurchasedPolicy)
        .where(PurchasedPolicy.user_id == user.id)
        .order_by(desc(PurchasedPolicy.purchased_at))
    ).all()
    wallet = get_or_create_wallet(db, user.id)
    wallet_inr = float(paise_to_inr(wallet.available_balance_paise))

    extraction = _extract_device_from_text(text)

    # 4. Stolen/lost right now
    if any(w in lower for w in ("stolen", "lost my phone", "snatched")) and not any(w in lower for w in ("want", "buy", "shield")):
        active_theft = next((p for p in active_policies if p.category == "theft"), None)
        if active_theft:
            plan = next((c for c in POLICY_CATALOG if c["plan_id"] == active_theft.policy_id), None)
            steps = plan["claim_process"] if plan else "File an FIR and submit your claim."
            return AssistantChatResponse(
                message=f"I'm sorry to hear that. Your {active_theft.title} is active. {steps}",
                language=lang,
                actions=[AssistantAction(type="OPEN_CLAIM_FLOW", payload={"plan_id": active_theft.policy_id})],
                follow_up_chips=["Open claim flow", "What documents needed?"],
                confidence="high",
            )
        return AssistantChatResponse(
            message="I'm sorry to hear that. Please file a police FIR and block your IMEI on the CEIR portal right away. Note that cover bought after a loss cannot apply to past incidents.",
            language=lang,
            actions=[AssistantAction(type="NONE", payload={})],
            follow_up_chips=["Browse all plans", "Register another device"],
            confidence="high",
        )

    # 5. Claim / Claim again flow
    if "claim" in lower and ("how" in lower or "file" in lower or "my" in lower or "open" in lower):
        if active_policies:
            latest = active_policies[0]
            plan = next((c for c in POLICY_CATALOG if c["plan_id"] == latest.policy_id), None)
            proc = plan["claim_process"] if plan else "Upload required documents in the Claim flow."
            return AssistantChatResponse(
                message=f"Your {latest.title} ({latest.policy_number}) is active. {proc}",
                language=lang,
                actions=[AssistantAction(type="OPEN_CLAIM_FLOW", payload={"plan_id": latest.policy_id})],
                follow_up_chips=["Compare other plans", "Register another device"],
                confidence="high",
            )

    # 6. Register device intent or device description
    if any(w in lower for w in ("register", "add my", "add device")) or (
        extraction.category and len(devices) == 0 and any(w in lower for w in ("buy", "want", "insurance", "cover", "bought"))
    ):
        if extraction.category and not extraction.missing_fields:
            return AssistantChatResponse(
                message=f"I extracted your {extraction.brand} {extraction.model} ({_format_inr(extraction.purchase_price_inr)}, {extraction.purchase_year}). Please confirm and save it in the popup.",
                language=lang,
                actions=[
                    AssistantAction(
                        type="CONFIRM_DEVICE",
                        payload=extraction.model_dump(),
                    )
                ],
                device_extraction=extraction,
                follow_up_chips=["Confirm in popup", "Show compatible plans"],
                confidence="high",
            )
        return AssistantChatResponse(
            message="To recommend and unlock device insurance, please register your device first—it takes under a minute. I've opened the registration form for you.",
            language=lang,
            actions=[
                AssistantAction(
                    type="OPEN_DEVICE_REGISTRATION",
                    payload={
                        "prefill_category": extraction.category or "smartphone",
                        "brand": extraction.brand,
                    },
                )
            ],
            device_extraction=extraction,
            follow_up_chips=["Why register first?", "Show preview plans"],
            confidence="high",
        )

    # 7. Compare plans
    if "compare" in lower:
        rows = [
            f"| {p['title']} | {_format_inr(p['premium_inr_per_year'])}/yr | Up to {_format_inr(p['coverage_limit_inr'])} | {p['waiting_period_days']}d | {p['exclusions'][0]} |"
            for p in POLICY_CATALOG[:3]
        ]
        table = "| Plan | Premium | Coverage | Wait | Key Exclusion |\n|---|---|---|---|---|\n" + "\n".join(rows)
        return AssistantChatResponse(
            message=f"Here is a quick comparison:\n\n{table}",
            language=lang,
            actions=[AssistantAction(type="COMPARE_PLANS", payload={"plan_ids": [p["plan_id"] for p in POLICY_CATALOG[:3]]})],
            follow_up_chips=["Recommend best for me", "Cheapest plan"],
            confidence="high",
        )

    # 8. Cheapest plan
    if "cheapest" in lower or "lowest" in lower:
        sorted_plans = sorted(POLICY_CATALOG, key=lambda p: p["premium_inr_per_year"])
        top = sorted_plans[0]
        return AssistantChatResponse(
            message=f"The lowest-premium plan is {top['title']} at {_format_inr(top['premium_inr_per_year'])}/year (covers up to {_format_inr(top['coverage_limit_inr'])}). Note it only covers {top['category']}—not accidental drops or theft.",
            language=lang,
            recommendations=[
                RecommendationItem(
                    plan_id=top["plan_id"],
                    label="GOOD_VALUE",
                    fit_score=80,
                    reason=f"Lowest annual premium at {_format_inr(top['premium_inr_per_year'])}/year.",
                    purchasable=len(devices) > 0,
                    blocked_reason=None if devices else "DEVICE_NOT_REGISTERED",
                )
            ],
            actions=[
                AssistantAction(type="HIGHLIGHT_PLANS", payload={"plan_ids": [top["plan_id"]]}),
                AssistantAction(type="SCROLL_TO_PLAN", payload={"plan_id": top["plan_id"]}),
            ],
            follow_up_chips=["Compare with Theft", "Register my device"],
            confidence="high",
        )

    # 9. Device gate if no registered devices
    if len(devices) == 0:
        preview_recs = [
            RecommendationItem(
                plan_id=p["plan_id"],
                label="BEST_MATCH" if idx == 0 else "GOOD_VALUE",
                fit_score=85 - idx * 5,
                reason=f"Preview only: covers up to {_format_inr(p['coverage_limit_inr'])} for {_format_inr(p['premium_inr_per_year'])}/year.",
                purchasable=False,
                blocked_reason="DEVICE_NOT_REGISTERED",
            )
            for idx, p in enumerate(POLICY_CATALOG[:3])
        ]
        return AssistantChatResponse(
            message="You haven't registered a device yet, so plans are preview-only right now. Register your phone, laptop, or appliance below Filters to unlock personalized picks and claims.",
            language=lang,
            recommendations=preview_recs,
            actions=[
                AssistantAction(
                    type="OPEN_DEVICE_REGISTRATION",
                    payload={"prefill_category": extraction.category or "smartphone"},
                )
            ],
            follow_up_chips=["Register my phone", "Compare plans", "Cheapest plan"],
            confidence="high",
        )

    # 10. Personalized recommendations for registered device
    target_device = devices[0]
    active_cats = {p.category.capitalize() for p in active_policies}
    scored = []
    for plan in POLICY_CATALOG:
        score, blocked, reason = _score_plan(plan, target_device, active_cats, wallet_inr)
        if not blocked:
            scored.append((score, plan, reason))
    scored.sort(key=lambda x: x[0], reverse=True)

    if not scored:
        return AssistantChatResponse(
            message=f"Your {target_device.brand} {target_device.model} already has active coverage or falls outside plan limits. Check View Details or add another device.",
            language=lang,
            actions=[AssistantAction(type="CLEAR_FILTERS", payload={})],
            follow_up_chips=["Register another device", "Compare plans"],
            confidence="medium",
        )

    top_items = scored[:3]
    labels = ["BEST_MATCH", "GOOD_VALUE", "COMPLETE_YOUR_COVER"]
    recs = [
        RecommendationItem(
            plan_id=plan["plan_id"],
            label=labels[min(i, len(labels) - 1)],
            fit_score=score,
            reason=reason,
            purchasable=True,
            blocked_reason=None,
        )
        for i, (score, plan, reason) in enumerate(top_items)
    ]
    top_plan = top_items[0][1]
    matched_cats = sorted({p["category"] for _, p, _ in top_items})

    dam_note = ""
    if target_device.condition == "damaged":
        dam_note = " Since your device is marked damaged, pre-existing damage is excluded, so Theft or Warranty fits best."

    msg = (
        f"For your {target_device.brand} {target_device.model} ({_format_inr(target_device.purchase_price_inr)}, {target_device.condition}), "
        f"my top pick is {top_plan['title']} at {_format_inr(top_plan['premium_inr_per_year'])}/year (covers up to {_format_inr(top_plan['coverage_limit_inr'])}).{dam_note}"
    )

    return AssistantChatResponse(
        message=msg,
        language=lang,
        recommendations=recs,
        actions=[
            AssistantAction(
                type="APPLY_FILTER",
                payload={"categories": matched_cats, "device_category": target_device.category},
            ),
            AssistantAction(
                type="HIGHLIGHT_PLANS",
                payload={"plan_ids": [p["plan_id"] for _, p, _ in top_items]},
            ),
            AssistantAction(
                type="SCROLL_TO_PLAN",
                payload={"plan_id": top_plan["plan_id"]},
            ),
        ],
        follow_up_chips=["Compare top plans", "View details", "Register another device"],
        confidence="high",
    )
