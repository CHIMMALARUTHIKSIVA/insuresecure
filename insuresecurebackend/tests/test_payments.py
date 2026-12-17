from fastapi.testclient import TestClient


def _register_and_login(client: TestClient, email: str = "payer@insuresave.com") -> str:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Paytm Tester",
            "email": email,
            "phone": "+919876543210",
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


def test_parse_upi_qr_and_vpa(client: TestClient) -> None:
    token = _register_and_login(client, "qruser@insuresave.com")
    headers = {"Authorization": f"Bearer {token}"}

    # Standard UPI QR string
    resp = client.post(
        "/api/v1/payments/parse-qr",
        headers=headers,
        json={
            "raw_qr": "upi://pay?pa=cafe@paytm&pn=Bean%20Cafe&am=250.50&cu=INR&tn=Coffee"
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["payee_vpa"] == "cafe@paytm"
    assert data["payee_name"] == "Bean Cafe"
    assert data["amount"] == "250.50"
    assert data["note"] == "Coffee"

    # Direct UPI ID fallback
    vpa_resp = client.post(
        "/api/v1/payments/parse-qr",
        headers=headers,
        json={"raw_qr": "shop.owner@paytm"},
    )
    assert vpa_resp.status_code == 200
    assert vpa_resp.json()["payee_vpa"] == "shop.owner@paytm"

    # Invalid QR string
    bad_resp = client.post(
        "/api/v1/payments/parse-qr",
        headers=headers,
        json={"raw_qr": "https://example.com/not-upi"},
    )
    assert bad_resp.status_code == 422


def test_initiate_payment_mobile_vs_desktop_and_verify_cashback(client: TestClient) -> None:
    token = _register_and_login(client, "scanpay@insuresave.com")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Mobile initiation should recommend Paytm app deep link
    mobile_resp = client.post(
        "/api/v1/payments/initiate",
        headers=headers,
        json={
            "payee_vpa": "gadgetstore@paytm",
            "payee_name": "Gadget Store",
            "amount": "500.00",
            "note": "Charger",
            "device_type": "mobile",
            "idempotency_key": "idem-mobile-1",
        },
    )
    assert mobile_resp.status_code == 201
    mobile_data = mobile_resp.json()
    assert mobile_data["recommended_action"] == "open_paytm_app"
    assert mobile_data["recommended_url"].startswith("paytmmp://pay?")
    assert "pa=gadgetstore%40paytm" in mobile_data["recommended_url"]
    assert "am=500.00" in mobile_data["recommended_url"]
    # ₹500 unlocks 5x ₹20 Insurance Coupons = ₹100.00
    assert mobile_data["estimated_cashback_inr"] == "100.00"

    # Idempotency check returns same order_id
    mobile_repeat = client.post(
        "/api/v1/payments/initiate",
        headers=headers,
        json={
            "payee_vpa": "gadgetstore@paytm",
            "payee_name": "Gadget Store",
            "amount": "500.00",
            "device_type": "mobile",
            "idempotency_key": "idem-mobile-1",
        },
    )
    assert mobile_repeat.status_code == 201
    assert mobile_repeat.json()["transaction"]["order_id"] == mobile_data["transaction"]["order_id"]

    # 2. Desktop initiation should recommend Paytm web redirect URL
    desktop_resp = client.post(
        "/api/v1/payments/initiate",
        headers=headers,
        json={
            "payee_vpa": "bakery@paytm",
            "payee_name": "City Bakery",
            "amount": "1000.00",
            "device_type": "desktop",
            "idempotency_key": "idem-desktop-1",
        },
    )
    assert desktop_resp.status_code == 201
    desktop_data = desktop_resp.json()
    assert desktop_data["recommended_action"] == "redirect_paytm_web"
    assert desktop_data["recommended_url"].startswith("https://")
    assert "orderId=" in desktop_data["recommended_url"]
    assert desktop_data["transaction"]["paytm_deeplink"].startswith("paytmmp://pay?")

    # 3. Verify desktop payment as SUCCESS -> credits cashback to wallet once
    order_id = desktop_data["transaction"]["order_id"]
    verify_resp = client.post(
        f"/api/v1/payments/{order_id}/verify",
        headers=headers,
        json={"status": "success", "paytm_txn_id": "PTM_TEST_999"},
    )
    assert verify_resp.status_code == 200
    verified = verify_resp.json()
    assert verified["status"] == "success"
    # ₹1000 unlocks 10 slabs, capped at 5 coupons/day * ₹20 = ₹100.00
    assert verified["cashback_inr"] == "100.00"
    assert verified["paytm_txn_id"] == "PTM_TEST_999"

    # Second verify call must not double-credit coupons
    verify_again = client.post(
        f"/api/v1/payments/{order_id}/verify",
        headers=headers,
        json={"status": "success"},
    )
    assert verify_again.status_code == 200

    # 4. Wallet summary reflects 5x ₹20 = ₹100.00 credit
    wallet_resp = client.get("/api/v1/wallet/me", headers=headers)
    assert wallet_resp.status_code == 200
    wallet = wallet_resp.json()
    assert wallet["available_balance_inr"] == "100.00"
    assert wallet["total_earned_inr"] == "100.00"
    assert wallet["active_coupons_count"] == 5
    assert len(wallet["recent_ledger"]) == 5

    # List payments returns both transactions
    list_resp = client.get("/api/v1/payments", headers=headers)
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 2


def test_emvco_qr_and_wallet_add_money(client: TestClient) -> None:
    token = _register_and_login(client, "walletuser@insuresave.com")
    headers = {"Authorization": f"Bearer {token}"}

    # EMVCo / BharatQR TLV payload (tag 26 -> subtag 01 VPA, tag 59 name, tag 54 amount)
    sub = "0010A000000524" + "0113shop@paytm.in"
    tag26 = f"26{len(sub):02d}{sub}"
    tag54 = "5406150.00"
    tag59 = "5910Local Shop"
    emvco_qr = f"000201{tag26}{tag54}{tag59}"

    qr_resp = client.post(
        "/api/v1/payments/parse-qr",
        headers=headers,
        json={"raw_qr": emvco_qr},
    )
    assert qr_resp.status_code == 200
    assert qr_resp.json()["payee_vpa"] == "shop@paytm.in"
    assert qr_resp.json()["payee_name"] == "Local Shop"
    assert qr_resp.json()["amount"] == "150.00"

    # Add money to wallet
    topup_resp = client.post(
        "/api/v1/wallet/add-money",
        headers=headers,
        json={
            "amount": "500.00",
            "payment_method": "paytm",
            "note": "Monthly gadget savings",
            "device_type": "mobile",
        },
    )
    assert topup_resp.status_code == 201
    topup = topup_resp.json()
    assert topup["added_amount_inr"] == "500.00"
    assert topup["wallet"]["available_balance_inr"] == "500.00"
    assert topup["paytm_deeplink"].startswith("paytmmp://pay?")
    assert len(topup["wallet"]["recent_ledger"]) == 1


def test_every_100_paytm_milestone_and_coupon_redeem(client: TestClient) -> None:
    token = _register_and_login(client, "milestone@insuresave.com")
    headers = {"Authorization": f"Bearer {token}"}

    # Payment 1: ₹60 (below ₹100 -> 0 coupons, 60/100 milestone progress)
    p1 = client.post(
        "/api/v1/payments/initiate",
        headers=headers,
        json={
            "payee_vpa": "chai@paytm",
            "payee_name": "Chai Corner",
            "amount": "60.00",
            "device_type": "mobile",
        },
    ).json()["transaction"]["order_id"]
    v1 = client.post(f"/api/v1/payments/{p1}/verify", headers=headers, json={"status": "success"})
    assert v1.status_code == 200
    assert v1.json()["cashback_inr"] == "0.00"

    coupons_1 = client.get("/api/v1/wallet/coupons", headers=headers).json()
    assert coupons_1["milestone_progress_inr"] == "60.00"
    assert coupons_1["next_coupon_remaining_inr"] == "40.00"
    assert coupons_1["active_coupons_count"] == 0
    assert len(coupons_1["rules"]) == 10

    # Payment 2: ₹50 (cumulative ₹110 -> unlocks 1x ₹20 coupon, ₹10 carries forward)
    p2 = client.post(
        "/api/v1/payments/initiate",
        headers=headers,
        json={
            "payee_vpa": "snacks@paytm",
            "payee_name": "Snacks Hub",
            "amount": "50.00",
            "device_type": "desktop",
        },
    ).json()["transaction"]["order_id"]
    v2 = client.post(f"/api/v1/payments/{p2}/verify", headers=headers, json={"status": "success"})
    assert v2.status_code == 200
    assert v2.json()["cashback_inr"] == "20.00"

    coupons_2 = client.get("/api/v1/wallet/coupons", headers=headers).json()
    assert coupons_2["milestone_progress_inr"] == "10.00"
    assert coupons_2["next_coupon_remaining_inr"] == "90.00"
    assert coupons_2["active_coupons_count"] == 1
    coupon_id = coupons_2["coupons"][0]["id"]
    assert coupons_2["coupons"][0]["coupon_code"].startswith("INS20-")

    # Redeem the ₹20 Insurance Coupon
    redeem = client.post(f"/api/v1/wallet/coupons/{coupon_id}/redeem", headers=headers)
    assert redeem.status_code == 200
    assert redeem.json()["status"] == "redeemed"

    wallet_after = client.get("/api/v1/wallet/me", headers=headers).json()
    assert wallet_after["available_balance_inr"] == "0.00"
    assert wallet_after["total_redeemed_inr"] == "20.00"
