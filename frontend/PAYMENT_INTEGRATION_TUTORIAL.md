# Туториал: интеграция реальных платежей Stripe + PayPal в OYUM.AI

> **Бэкенд:** FastAPI (Python)  
> **Фронтенд:** React (Vite)  
> **База:** Supabase (Postgres + Auth)

---

## 1. Как это работает (архитектура)

```
Пользователь нажимает Subscribe
        ↓
Открывается PaymentModal (уже сделано)
        ↓
Нажимает «Card» или «PayPal»
        ↓
Frontend делает POST → /api/checkout/stripe  (или /paypal)
        ↓
Backend создаёт Checkout Session / Order
        ↓
Backend возвращает реальный URL (stripe.com / paypal.com)
        ↓
Frontend делает window.location.href = url
        ↓
Пользователь оплачивает на сайте платёжной системы
        ↓
Платёжная система шлёт Webhook → /api/webhooks/stripe (или /paypal)
        ↓
Backend по Webhook'у пишет в Supabase: plan, credits, subscription_end_at
```

**Главное правило:** никогда не доверяйте фронтенду на тему «пользователь заплатил».  
Подтверждение оплаты происходит **только** через Webhook, который приходит от самой платёжной системы.

---

## 2. Stripe Checkout

### 2.1 Регистрация и ключи

1. Идёте на [dashboard.stripe.com](https://dashboard.stripe.com) → создаёте аккаунт.
2. **Developers → API keys** — копируете:
   - `Publishable key` (начинается с `pk_test_` или `pk_live_`)
   - `Secret key` (начинается с `sk_test_` или `sk_live_`)
3. **Developers → Webhooks** → **Add endpoint**:
   - Endpoint URL: `https://your-domain.com/api/webhooks/stripe`
   - Events: `checkout.session.completed`
   - Копируете `Signing secret` (начинается с `whsec_`)

### 2.2 Установка SDK

В `backend/requirements.txt` добавьте:

```text
stripe>=9.0.0
```

```bash
pip install -r backend/requirements.txt
```

### 2.3 Создаём Checkout Session (backend)

Добавьте в `backend/payment_router.py` (или новый файл `backend/stripe_router.py` и подключите в `main.py`):

```python
import os
import stripe
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

stripe.api_key = os.getenv("STRIPE_SECRET_KEY")
STRIPE_WEBHOOK_SECRET = os.getenv("STRIPE_WEBHOOK_SECRET")

router = APIRouter(prefix="/api/checkout", tags=["checkout"])

# Цены за план (в центрах!)
PRICE_MAP = {
    "premium":  {"monthly": 700,  "yearly": 5800},   # $7.00 / $58.00
    "ultimate": {"monthly": 1200, "yearly": 10000},  # $12.00 / $100.00
}

class StripeCheckoutRequest(BaseModel):
    plan_id: str      # "premium" | "ultimate"
    billing: str      # "monthly" | "yearly"
    user_id: str
    email: str

@router.post("/stripe")
async def create_stripe_session(req: StripeCheckoutRequest):
    amount = PRICE_MAP.get(req.plan_id, {}).get(req.billing)
    if not amount:
        raise HTTPException(400, "Invalid plan or billing cycle")

    try:
        session = stripe.checkout.Session.create(
            payment_method_types=["card"],
            line_items=[{
                "price_data": {
                    "currency": "usd",
                    "product_data": {
                        "name": f"OYUM.AI {req.plan_id.capitalize()} — {req.billing}",
                    },
                    "unit_amount": amount,  # в центах
                },
                "quantity": 1,
            }],
            mode="payment",  # или "subscription" если настроены Prices в Stripe
            success_url="https://your-domain.com/pricing?success=1",
            cancel_url="https://your-domain.com/pricing?canceled=1",
            metadata={
                "user_id": req.user_id,
                "plan_id": req.plan_id,
                "billing": req.billing,
            },
            customer_email=req.email,
        )
        return {"url": session.url}
    except Exception as e:
        raise HTTPException(500, str(e))
```

> **Важно:** `unit_amount` в Stripe передаётся в **центах** (700 = $7.00).  
> Если хотите рекуррентные подписки — замените `mode="payment"` на `mode="subscription"` и используйте `price_id` из Stripe Dashboard.

### 2.4 Webhook Stripe (backend)

```python
@router.post("/webhooks/stripe")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")

    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, STRIPE_WEBHOOK_SECRET
        )
    except ValueError:
        raise HTTPException(400, "Invalid payload")
    except stripe.error.SignatureVerificationError:
        raise HTTPException(400, "Invalid signature")

    if event["type"] == "checkout.session.completed":
        session = event["data"]["object"]
        metadata = session.get("metadata", {})
        user_id = metadata.get("user_id")
        plan_id = metadata.get("plan_id")
        billing = metadata.get("billing")

        if user_id and plan_id:
            # Пишем в Supabase
            from datetime import datetime, timedelta
            import supabase
            sb = supabase.create_client(os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_KEY"))

            end_at = datetime.utcnow() + timedelta(days=30)
            sb.table("profiles").update({
                "plan": plan_id,
                "credits": 125 if plan_id == "premium" else 250,
                "subscription_end_at": end_at.isoformat(),
                "billing_cycle": billing,
            }).eq("id", user_id).execute()

            sb.table("transactions").insert({
                "user_id": user_id,
                "plan": plan_id,
                "amount": PRICE_MAP[plan_id][billing] / 100,
                "billing_cycle": billing,
                "status": "success",
                "transaction_id": session["payment_intent"] or session["id"],
                "provider": "stripe",
            }).execute()

    return {"status": "ok"}
```

### 2.5 Обновление frontend (PaymentModal)

Сейчас `PaymentModal` делает `window.location.href` на статический URL. Замените кнопку «Card» на динамический запрос:

```jsx
// PaymentModal.jsx
const handleCard = async () => {
    const res = await fetch('/api/checkout/stripe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            plan_id: plan.id,
            billing,
            user_id: 'ТУТ_USER_ID_ИЗ_SUPABASE', // передайте через props
            email: 'user@example.com',
        }),
    });
    if (!res.ok) {
        alert('Failed to create checkout session');
        return;
    }
    const data = await res.json();
    window.location.href = data.url;
};
```

---

## 3. PayPal Checkout

### 3.1 Регистрация и ключи

1. Идёте на [developer.paypal.com](https://developer.paypal.com) → Dashboard.
2. Создаёте приложение (Sandbox для тестов, Live для продакшена).
3. Копируете **Client ID** и **Secret**.
4. **Webhooks** → добавьте endpoint: `https://your-domain.com/api/webhooks/paypal`
   - Event: `CHECKOUT.ORDER.APPROVED`

### 3.2 Установка SDK

Для PayPal проще использовать `requests` (REST API v2) вместо SDK:

```text
requests>=2.31.0
```

### 3.3 Создаём Order (backend)

```python
import requests
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

PAYPAL_CLIENT_ID = os.getenv("PAYPAL_CLIENT_ID")
PAYPAL_SECRET = os.getenv("PAYPAL_SECRET")
PAYPAL_BASE = "https://api-m.sandbox.paypal.com"  # для продакшена: https://api-m.paypal.com

class PayPalCheckoutRequest(BaseModel):
    plan_id: str
    billing: str
    user_id: str

def get_paypal_token():
    res = requests.post(
        f"{PAYPAL_BASE}/v1/oauth2/token",
        auth=(PAYPAL_CLIENT_ID, PAYPAL_SECRET),
        headers={"Accept": "application/json", "Accept-Language": "en_US"},
        data={"grant_type": "client_credentials"},
    )
    res.raise_for_status()
    return res.json()["access_token"]

@router.post("/paypal")
async def create_paypal_order(req: PayPalCheckoutRequest):
    amount = PRICE_MAP.get(req.plan_id, {}).get(req.billing)
    if not amount:
        raise HTTPException(400, "Invalid plan")

    token = get_paypal_token()
    res = requests.post(
        f"{PAYPAL_BASE}/v2/checkout/orders",
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
        },
        json={
            "intent": "CAPTURE",
            "purchase_units": [{
                "amount": {
                    "currency_code": "USD",
                    "value": f"{amount / 100:.2f}",
                },
                "custom_id": f"{req.user_id}:{req.plan_id}:{req.billing}",
            }],
            "application_context": {
                "return_url": "https://your-domain.com/pricing?paypal=success",
                "cancel_url": "https://your-domain.com/pricing?paypal=cancel",
            },
        },
    )
    res.raise_for_status()
    data = res.json()
    # Ищем approve URL
    for link in data["links"]:
        if link["rel"] == "approve":
            return {"url": link["href"]}
    raise HTTPException(500, "PayPal approve URL not found")
```

### 3.4 Webhook PayPal (backend)

```python
@router.post("/webhooks/paypal")
async def paypal_webhook(request: Request):
    body = await request.json()
    event_type = body.get("event_type")

    if event_type == "CHECKOUT.ORDER.APPROVED":
        order = body["resource"]
        custom = order["purchase_units"][0].get("custom_id", "")
        # custom_id = "user_id:plan_id:billing"
        parts = custom.split(":")
        if len(parts) == 3:
            user_id, plan_id, billing = parts
            # Capture the order
            token = get_paypal_token()
            capture_url = next(
                (l["href"] for l in order["links"] if l["rel"] == "capture"),
                None
            )
            if capture_url:
                requests.post(
                    capture_url,
                    headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
                )
            # Пишем в Supabase (аналогично Stripe webhook)
            # ...

    return {"status": "ok"}
```

### 3.5 Обновление frontend (PaymentModal)

```jsx
const handlePayPal = async () => {
    const res = await fetch('/api/checkout/paypal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            plan_id: plan.id,
            billing,
            user_id: 'ТУТ_USER_ID_ИЗ_SUPABASE',
        }),
    });
    if (!res.ok) {
        alert('Failed to create PayPal order');
        return;
    }
    const data = await res.json();
    window.location.href = data.url;
};
```

---

## 4. Передача user_id / email в PaymentModal

Сейчас `PaymentModal` не знает про авторизацию. Нужно передать `session` через пропсы:

**PricingPage.jsx:**
```jsx
export default function PricingPage({ onNavigate, onGoBack, session }) {
    // ...
    <PaymentModal
        open={modalOpen}
        plan={modalPlan}
        billing={billing}
        onClose={() => setModalOpen(false)}
        session={session}
    />
}
```

**App.jsx:**
```jsx
if (page === 'pricing')
    return <PricingPage onNavigate={navigate} onGoBack={goBack} session={session} />;
```

**PaymentModal.jsx:**
```jsx
export default function PaymentModal({ open, plan, billing, onClose, session }) {
    const userId = session?.user?.id;
    const email = session?.user?.email;

    const handlePayPal = async () => {
        const res = await fetch('/api/checkout/paypal', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                plan_id: plan.id,
                billing,
                user_id: userId,
            }),
        });
        const data = await res.json();
        if (data.url) window.location.href = data.url;
    };

    const handleCard = async () => {
        const res = await fetch('/api/checkout/stripe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                plan_id: plan.id,
                billing,
                user_id: userId,
                email,
            }),
        });
        const data = await res.json();
        if (data.url) window.location.href = data.url;
    };
    // ...
}
```

---

## 5. Environment variables (.env)

Создайте `backend/.env` (не коммитьте в Git!):

```bash
# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# PayPal
PAYPAL_CLIENT_ID=AY...
PAYPAL_SECRET=EG...

# Supabase (если webhook обращается к БД)
SUPABASE_URL=https://....supabase.co
SUPABASE_KEY=eyJ...
```

Загрузка в FastAPI:

```python
from dotenv import load_dotenv
load_dotenv()
```

Добавьте `python-dotenv` в `requirements.txt`:

```text
python-dotenv>=1.0.0
```

---

## 6. Чек-лист запуска

- [ ] Зарегистрироваться в Stripe и PayPal, получить тестовые ключи
- [ ] Добавить `stripe` и `requests` в `requirements.txt`, установить
- [ ] Создать `.env` с ключами
- [ ] Добавить роуты `/api/checkout/stripe` и `/api/checkout/paypal` в бэкенд
- [ ] Подключить Webhooks (Stripe + PayPal) на публичный URL
- [ ] Обновить `PaymentModal` на динамические `fetch` + редирект
- [ ] Передать `session` в `PricingPage` и дальше в `PaymentModal`
- [ ] Протестировать в Sandbox:  
  - Stripe: карта `4242 4242 4242 4242` — всегда успешно  
  - PayPal: Sandbox-аккаунт покупателя в [Developer Dashboard](https://developer.paypal.com)
- [ ] Переключить Stripe и PayPal на Live ключи
- [ ] Обновить `success_url` / `cancel_url` на продакшен-домен

---

## 7. Важные замечания

1. **Цены в Stripe — в центах.** $7.00 = 700.  
2. **PayPal передаёт `value` как строку с двумя знаками после запятой.** `7.00`, не `7`.  
3. **Webhooks должны быть публично доступны.** Для локальной разработки используйте [ngrok](https://ngrok.com) или [stripe-cli](https://stripe.com/docs/stripe-cli) / [paypal-webhook-simulator](https://developer.paypal.com/tools/webhook-simulator/).  
4. **Никогда не подтверждайте оплату на фронтенде.** Только Webhook.  
5. **Для рекуррентных подписок** используйте Stripe `mode="subscription"` + PayPal `BA_TOKEN` (billing agreements). Этот туториал описывает одноразовые платежи.
