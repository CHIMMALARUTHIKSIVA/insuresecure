from fastapi.testclient import TestClient


def _register_and_login(client: TestClient, email: str = "aiclient@insuresave.com") -> str:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "AI Tester",
            "email": email,
            "phone": "+919876543211",
            "password": "StrongPassword123!",
        },
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123!"},
    )
    assert login.status_code == 200
    return login.json()["access_token"]


def test_prompt_catalog_and_ai_recommend_with_coupons(client: TestClient) -> None:
    token = _register_and_login(client, "airec@insuresave.com")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Check versioned system prompt catalog
    prompts_resp = client.get("/api/v1/ai/prompts", headers=headers)
    assert prompts_resp.status_code == 200
    prompts = prompts_resp.json()
    assert prompts["active_recommend_version"] == "v1.1.0"
    assert prompts["active_chatbot_version"] == "v1.1.0"
    assert len(prompts["recommendation_prompts"]) >= 2
    assert len(prompts["chatbot_prompts"]) >= 2

    # 2. Earn 2x ₹20 coupons via ₹200 Paytm payment
    order_id = client.post(
        "/api/v1/payments/initiate",
        headers=headers,
        json={
            "payee_vpa": "store@paytm",
            "payee_name": "Store",
            "amount": "200.00",
            "device_type": "mobile",
        },
    ).json()["transaction"]["order_id"]
    verify = client.post(f"/api/v1/payments/{order_id}/verify", headers=headers, json={"status": "success"})
    assert verify.status_code == 200

    # 3. Call AI Recommend with questionnaire answers + explicit prompt version v1.1.0
    rec_resp = client.post(
        "/api/v1/ai/recommend",
        headers=headers,
        json={
            "gadget_type": "smartphone",
            "brand_model": "iPhone 15",
            "purchase_price_inr": "75000.00",
            "device_age_months": 4,
            "primary_risks": ["screen_damage", "liquid_spill", "theft_loss"],
            "usage_environment": "daily_commute",
            "monthly_budget_inr": "120.00",
            "apply_wallet_coupons": True,
            "prompt_version": "v1.1.0",
        },
    )
    assert rec_resp.status_code == 200
    rec = rec_resp.json()
    assert rec["prompt_version"] == "v1.1.0"
    assert rec["active_coupons_available"] == 2
    assert len(rec["recommendations"]) >= 1
    top = rec["recommendations"][0]
    assert top["coupons_applied"] == 2
    assert top["coupon_discount_inr"] == "40.00"
    assert float(top["net_payable_inr"]) < float(top["base_premium_inr"])


def test_ai_chatbot_uses_live_context_and_prompt_version(client: TestClient) -> None:
    token = _register_and_login(client, "aichat@insuresave.com")
    headers = {"Authorization": f"Bearer {token}"}

    chat_resp = client.post(
        "/api/v1/ai/chat",
        headers=headers,
        json={
            "message": "How do the ₹100 to ₹20 coupon rules work?",
            "history": [],
            "prompt_version": "v1.0.0",
        },
    )
    assert chat_resp.status_code == 200
    chat = chat_resp.json()
    assert chat["prompt_version"] == "v1.0.0"
    assert "100" in chat["reply"]
    assert "20" in chat["reply"]
    assert len(chat["suggested_questions"]) >= 1
