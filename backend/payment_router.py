"""
Mock payment router for OYUM.AI.

Simulates a Stripe-like payment processing API without real transactions.
To migrate to real Stripe: replace TEST_CARDS lookup with stripe.PaymentIntents.create(),
replace card validation with stripe.createPaymentMethod() on the frontend,
and handle Supabase updates via webhook instead of the frontend.
"""

import asyncio
import uuid
import re
from datetime import date
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel


# ─── Pydantic schemas ─────────────────────────────────────────────────────────

class PaymentRequest(BaseModel):
    user_id        : str
    plan           : str            # 'premium' | 'ultimate'
    billing_cycle  : str            # 'monthly' | 'yearly'
    card_number    : str            # digits only or with spaces, stripped before use
    expiry         : str            # 'MM/YY'
    cvv            : str
    cardholder_name: str
    amount         : float


class PaymentResponse(BaseModel):
    success        : bool
    transaction_id : Optional[str] = None
    error_code     : Optional[str] = None
    error_message  : Optional[str] = None


# ─── Test card lookup ─────────────────────────────────────────────────────────
# Mirrors Stripe's test card numbers:
# https://stripe.com/docs/testing#cards

TEST_CARDS: dict[str, tuple[str, Optional[str], Optional[str]]] = {
    "4242424242424242": ("success",  None,                 None),
    "4000000000000002": ("declined", "card_declined",      "Your card was declined."),
    "4000000000000069": ("declined", "card_expired",       "Your card has expired."),
    "4000000000000995": ("declined", "insufficient_funds", "Your card has insufficient funds."),
    "4000000000009995": ("declined", "insufficient_funds", "Your card has insufficient funds."),
    # PayPal sandbox token — always succeeds (no card data in PayPal flow)
    "PAYPAL_SANDBOX":   ("success",  None,                 None),
}


# ─── Card validation helpers ──────────────────────────────────────────────────

def luhn_check(number: str) -> bool:
    """Standard Luhn algorithm check."""
    digits = [int(d) for d in reversed(number)]
    total = sum(
        d if i % 2 == 0 else (d * 2 - 9 if d * 2 > 9 else d * 2)
        for i, d in enumerate(digits)
    )
    return total % 10 == 0


def validate_card(raw_number: str) -> tuple[bool, Optional[str], Optional[str]]:
    """
    Returns (is_success, error_code, error_message).
    Priority: test card lookup (including PayPal sandbox token) → Luhn check → reject.
    """
    number = raw_number.strip()

    # Check test cards FIRST (before stripping — PAYPAL_SANDBOX is not digits)
    if number in TEST_CARDS:
        outcome, code, msg = TEST_CARDS[number]
        return outcome == "success", code, msg

    number = number.replace(" ", "").replace("-", "")

    if not number.isdigit() or len(number) != 16:
        return False, "invalid_card", "Card number must be 16 digits."

    # Also check normalised form (spaces stripped)
    if number in TEST_CARDS:
        outcome, code, msg = TEST_CARDS[number]
        return outcome == "success", code, msg

    if luhn_check(number):
        return True, None, None

    return False, "invalid_card", "Your card number is invalid."


def validate_expiry(expiry: str) -> tuple[bool, Optional[str]]:
    """Returns (is_valid, error_message)."""
    match = re.fullmatch(r"(\d{2})/(\d{2})", expiry.strip())
    if not match:
        return False, "Expiry must be in MM/YY format."

    month = int(match.group(1))
    year  = int(match.group(2)) + 2000

    if month < 1 or month > 12:
        return False, "Invalid expiry month."

    today    = date.today()
    exp_date = date(year, month, 1)

    if exp_date < date(today.year, today.month, 1):
        return False, "Your card has expired."

    return True, None


# ─── Router ───────────────────────────────────────────────────────────────────

router = APIRouter(prefix="/api/payment", tags=["payment"])


@router.post("/process", response_model=PaymentResponse)
async def process_payment(req: PaymentRequest) -> PaymentResponse:
    """
    Mock payment processing endpoint.

    Validates card number (test card lookup + Luhn) and expiry date,
    simulates a 1.2-second processing delay, then returns success or
    failure. Does NOT write to the database — the frontend handles
    Supabase updates after receiving a success response.
    """
    # Validate plan
    if req.plan not in ("premium", "ultimate"):
        return PaymentResponse(
            success=False,
            error_code="invalid_plan",
            error_message="Unknown subscription plan.",
        )

    # PayPal path — no card or expiry validation needed
    is_paypal = req.card_number.strip() == "PAYPAL_SANDBOX"

    if not is_paypal:
        # Validate card number
        card_ok, card_err_code, card_err_msg = validate_card(req.card_number)
        if not card_ok:
            await asyncio.sleep(1.2)
            return PaymentResponse(
                success=False,
                error_code=card_err_code,
                error_message=card_err_msg,
            )

        # Validate expiry
        exp_ok, exp_err = validate_expiry(req.expiry)
        if not exp_ok:
            await asyncio.sleep(1.2)
            return PaymentResponse(
                success=False,
                error_code="card_expired",
                error_message=exp_err,
            )

        # Validate CVV (basic length check only — mirrors mock Stripe behavior)
        cvv = req.cvv.strip()
        if not cvv.isdigit() or len(cvv) not in (3, 4):
            await asyncio.sleep(1.2)
            return PaymentResponse(
                success=False,
                error_code="invalid_cvv",
                error_message="Invalid security code.",
            )

    # Simulate network + processing delay
    await asyncio.sleep(1.2)

    # Generate mock transaction ID (format mirrors Stripe: "py_" + hex)
    tx_id = f"mock_tx_{uuid.uuid4().hex[:16].upper()}"

    return PaymentResponse(success=True, transaction_id=tx_id)
