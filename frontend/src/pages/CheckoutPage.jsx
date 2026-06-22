import { useState } from 'react';
import { supabase } from '../supabaseClient';
import { plans, PLANS_MAP } from '../constants/plans';
import Button from '../components/Button';
import './CheckoutPage.scss';

const API_BASE = import.meta.env.VITE_API_URL || '';

// ─── Inline icons ─────────────────────────────────────────────────────────────

const IconBack = () => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
         stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="15 18 9 12 15 6"/>
    </svg>
);

const IconCheck = () => (
    <svg className="co-success-icon" viewBox="0 0 52 52" fill="none">
        <circle cx="26" cy="26" r="25" stroke="currentColor" strokeWidth="2"/>
        <polyline points="14.1,27.2 21.1,34.2 38.1,17.2" stroke="currentColor" strokeWidth="3"
                  strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
);

const IconToken = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
         stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="12" cy="12" r="10"/>
        <path d="M12 6v12M8 9h5a3 3 0 0 1 0 6H8"/>
    </svg>
);

const IconVisa = () => (
    <svg width="34" height="22" viewBox="0 0 34 22" fill="none">
        <rect width="34" height="22" rx="4" fill="#1a1a7e" opacity=".5"/>
        <text x="4" y="16" fontFamily="Arial,sans-serif" fontSize="11" fontWeight="bold"
              fill="#fff" letterSpacing="0.5">VISA</text>
    </svg>
);

/** PayPal wordmark — simplified inline SVG */
const LogoPayPal = ({ size = 80 }) => (
    <svg width={size} height={size * 0.25} viewBox="0 0 124 33" fill="none">
        <path d="M9.5 27.3 12.7 7h7.5c3.6 0 6.1 1.8 5.8 5.6-.3 4-3.3 6.5-7.5 6.5H15l-1.1 8.2H9.5z"
              fill="#009cde"/>
        <path d="M16.3 15.5h3.4c2.2 0 3.5-1.1 3.7-2.9.1-1.5-.9-2.5-2.7-2.5H17l-.7 5.4z"
              fill="#012169"/>
        <path d="M27 27.3 30.2 7h7.5c3.6 0 6.1 1.8 5.8 5.6-.3 4-3.3 6.5-7.5 6.5h-3.5l-1.1 8.2H27z"
              fill="#009cde"/>
        <path d="M33.8 15.5h3.4c2.2 0 3.5-1.1 3.7-2.9.1-1.5-.9-2.5-2.7-2.5h-3.7l-.7 5.4z"
              fill="#012169"/>
        <path d="M44.3 27.3l2.2-14.4h4.2l-.3 2.1c1-1.6 2.5-2.4 4.3-2.4.5 0 .9 0 1.3.1l-.7 4.2c-.5-.1-1-.2-1.5-.2-2.3 0-3.6 1.5-4 4.2l-.9 6.4h-4.6z"
              fill="#003087"/>
        <path d="M55 20.2c.3-4.2 3.5-7.6 8-7.6 3.8 0 6.3 2.5 5.9 6.4l-.1.9H59.7c.1 1.7 1.2 2.6 3 2.6 1.3 0 2.3-.5 3-1.4l3 2.1c-1.4 1.8-3.6 2.8-6.3 2.8-4.6 0-7.7-3-7.4-7.2 0-.2.1-.4.1-.6zm4.9-1.5h4.8c-.1-1.4-1-2.2-2.3-2.2-1.4 0-2.2.8-2.5 2.2z"
              fill="#003087"/>
        <path d="M70.3 23.6l2.5-2.9c1.1 1.1 2.6 1.8 4 1.8 1.1 0 1.7-.4 1.7-1 0-.5-.4-.8-1.9-1.2-3-.7-5-1.9-5-4.4 0-2.8 2.4-4.8 6-4.8 2.2 0 4.3.8 5.7 2.1l-2.4 2.8c-1-.9-2.3-1.4-3.4-1.4-1 0-1.5.4-1.5.9 0 .5.5.8 2.1 1.2 3 .7 4.9 2 4.9 4.4 0 3-2.4 4.9-6.2 4.9-2.5 0-4.8-.9-6.5-2.4z"
              fill="#003087"/>
        <path d="M86.5 22.7l1.3-8.9h-2l.5-3.5h2l.7-4.5h4.6l-.7 4.5h3l-.5 3.5h-3l-1 6.9c-.1.8.3 1.1 1 1.1.7 0 1.3-.2 1.8-.5l.3 3.5c-.9.5-2 .8-3.4.8-2.8 0-4.8-1.3-4.6-4z"
              fill="#003087"/>
        <path d="M96.7 27.3l3.2-20.3h4.6l-1.3 8c1-1.1 2.5-1.8 4.2-1.8 3.3 0 5.2 2.4 4.8 6-.4 3.9-3 7.2-7 7.2-1.8 0-3.2-.8-3.9-2l-.3 1.7h-4.3v.2zm5.8-4.7c1.8 0 3.2-1.5 3.4-3.5.2-1.7-.7-2.8-2.3-2.8-1.8 0-3.1 1.4-3.4 3.4-.2 1.8.7 2.9 2.3 2.9z"
              fill="#003087"/>
        <path d="M112.3 7.6c0-1.5 1.2-2.6 2.7-2.6s2.6 1.1 2.6 2.6-1.2 2.6-2.6 2.6-2.7-1.2-2.7-2.6zm.4 3.7h4.6l-2.2 14.4h-4.6l2.2-14.4v-.4l.4.4-.4-.4z"
              fill="#003087"/>
    </svg>
);

/** Stripe "S" mark */
const LogoStripe = () => (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="6" fill="#635BFF"/>
        <path d="M15 12.6c0-.9.7-1.3 1.9-1.3 1.7 0 3.8.5 5.5 1.4V8.4c-1.8-.7-3.7-1.1-5.5-1.1C13 7.3 10 9 10 13c0 5.9 8.1 5 8.1 7.5 0 1-.9 1.4-2.1 1.4-1.9 0-4.3-.8-6.1-1.9v4.3c2 .9 4 1.4 6.1 1.4 4 0 6.8-2 6.8-6-.1-6.4-8.1-5.3-7.8-8.1z"
              fill="#fff"/>
    </svg>
);

// ─── Card formatting helpers ──────────────────────────────────────────────────

function formatCardNumber(value) {
    const digits = value.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(.{4})/g, '$1 ').trim();
}

function formatExpiry(value) {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) return digits.slice(0, 2) + '/' + digits.slice(2);
    return digits;
}

// ─── Step index mapping ───────────────────────────────────────────────────────

const STEP_INDEX = {
    'order-review'  : 0,
    'payment-method': 1,
    'payment-form'  : 2,
    'paypal-mock'   : 2,
};
const NAV_STEPS = ['order-review', 'payment-method', 'payment-form'];

// ─── Component ────────────────────────────────────────────────────────────────

/**
 * CheckoutPage — multi-step mock payment flow.
 *
 * Steps: order-review → payment-method → (payment-form | paypal-mock) → processing → success | failure
 *
 * Props:
 *   onNavigate(target, data?) — project navigation function
 *   onGoBack()                — go to previous page
 *   session                   — Supabase auth session
 *   selectedPlan              — { planId: 'premium'|'ultimate', billing: 'monthly'|'yearly' }
 */
export default function CheckoutPage({ onNavigate, onGoBack, session, selectedPlan }) {
    // ── Step state ────────────────────────────────────────────────────────────
    const [step, setStep] = useState('order-review');
    // 'order-review' | 'payment-method' | 'payment-form' | 'paypal-mock'
    // | 'processing' | 'success' | 'failure'

    // ── Payment provider selection ────────────────────────────────────────────
    const [paymentProvider, setPaymentProvider] = useState(null); // 'stripe' | 'paypal'

    // ── Billing toggle (can change on order-review step) ──────────────────────
    const [billing, setBilling] = useState(selectedPlan?.billing ?? 'monthly');

    // ── Payment form fields (Stripe path) ─────────────────────────────────────
    const [cardholderName, setCardholderName] = useState('');
    const [cardNumber,     setCardNumber]     = useState('');
    const [expiry,         setExpiry]         = useState('');
    const [cvv,            setCvv]            = useState('');
    const [formError,      setFormError]      = useState('');

    // ── Result state ──────────────────────────────────────────────────────────
    const [transactionId,  setTransactionId]  = useState('');
    const [failureMessage, setFailureMessage] = useState('');

    // ── Derived values (not stored in state) ──────────────────────────────────
    const planData    = PLANS_MAP[selectedPlan?.planId] ?? PLANS_MAP.premium;
    const planDetails = plans.find(p => p.id === planData.id) ?? plans[1];
    const amount      = billing === 'yearly' ? planData.yearlyPrice : planData.monthlyPrice;
    const amountLabel = billing === 'yearly'
        ? `$${planData.yearlyPrice}/year`
        : `$${planData.monthlyPrice}/month`;

    // ── Header visibility ─────────────────────────────────────────────────────
    const showBack     = NAV_STEPS.includes(step);
    const showStepDots = NAV_STEPS.includes(step);
    const currentDot   = STEP_INDEX[step] ?? 0;

    // ── Back button logic ─────────────────────────────────────────────────────
    function handleBack() {
        if (step === 'payment-method') { setStep('order-review'); return; }
        if (step === 'payment-form')   { setStep('payment-method'); return; }
        if (step === 'paypal-mock')    { setStep('payment-method'); return; }
        onGoBack();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // handlePaymentSuccess — runs AFTER backend confirms success
    // Writes to Supabase: profiles, transactions, auth user_metadata, localStorage
    // ─────────────────────────────────────────────────────────────────────────
    async function handlePaymentSuccess(txId) {
        const userId = session.user.id;
        const endAt  = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // +30 days

        // 1. Update profiles row
        await supabase
            .from('profiles')
            .update({
                plan               : planData.id,
                credits            : planData.credits,
                subscription_end_at: endAt.toISOString(),
                billing_cycle      : billing,
            })
            .eq('id', userId);

        // 2. Update auth user_metadata so isPremium checks work immediately
        await supabase.auth.updateUser({
            data: { plan: planData.id },
        });

        // 3. Insert transaction record
        await supabase.from('transactions').insert({
            user_id       : userId,
            plan          : planData.id,
            amount,
            billing_cycle : billing,
            status        : 'success',
            transaction_id: txId,
        });

        // 4. Update local credits cache
        localStorage.setItem('oyum_credits', String(planData.credits));

        setTransactionId(txId);
        setStep('success');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // handleSubmitPayment — Stripe card form submit
    // ─────────────────────────────────────────────────────────────────────────
    async function handleSubmitPayment(e) {
        e.preventDefault();
        setFormError('');

        const rawCard = cardNumber.replace(/\s/g, '');
        if (rawCard.length !== 16) { setFormError('Enter a valid 16-digit card number.'); return; }
        if (!expiry.match(/^\d{2}\/\d{2}$/)) { setFormError('Enter expiry as MM/YY (e.g. 12/26).'); return; }
        if (!cvv.match(/^\d{3,4}$/)) { setFormError('CVV must be 3 or 4 digits.'); return; }
        if (!cardholderName.trim()) { setFormError('Enter the cardholder name.'); return; }

        setStep('processing');

        try {
            const res = await fetch(`${API_BASE}/api/payment/process`, {
                method : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body   : JSON.stringify({
                    user_id        : session?.user?.id ?? '',
                    plan           : planData.id,
                    billing_cycle  : billing,
                    card_number    : rawCard,
                    expiry,
                    cvv,
                    cardholder_name: cardholderName.trim(),
                    amount,
                }),
            });
            if (!res.ok) throw new Error(`Server error ${res.status}`);
            const data = await res.json();
            if (data.success) { await handlePaymentSuccess(data.transaction_id); }
            else { setFailureMessage(data.error_message ?? 'Payment could not be processed.'); setStep('failure'); }
        } catch {
            setFailureMessage('Network error. Please check your connection and try again.');
            setStep('failure');
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // handlePaypalPayment — PayPal mock authorize
    // ─────────────────────────────────────────────────────────────────────────
    async function handlePaypalPayment() {
        setStep('processing');
        try {
            const res = await fetch(`${API_BASE}/api/payment/process`, {
                method : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body   : JSON.stringify({
                    user_id        : session?.user?.id ?? '',
                    plan           : planData.id,
                    billing_cycle  : billing,
                    card_number    : 'PAYPAL_SANDBOX',
                    expiry         : '12/99',
                    cvv            : '000',
                    cardholder_name: session?.user?.user_metadata?.username ?? 'PayPal User',
                    amount,
                }),
            });
            if (!res.ok) throw new Error(`Server error ${res.status}`);
            const data = await res.json();
            if (data.success) { await handlePaymentSuccess(data.transaction_id); }
            else { setFailureMessage(data.error_message ?? 'PayPal payment could not be processed.'); setStep('failure'); }
        } catch {
            setFailureMessage('Network error. Please check your connection and try again.');
            setStep('failure');
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Step components
    // ─────────────────────────────────────────────────────────────────────────

    function OrderReviewStep() {
        return (
            <div className="co-step co-step--review">
                <h2>Order Review</h2>

                {/* Plan card */}
                <div className="co-plan-card">
                    <div className="co-plan-card__header">
                        <span className="co-plan-card__name">{planDetails.name}</span>
                        {planDetails.badge && (
                            <span className="co-plan-card__badge">{planDetails.badge}</span>
                        )}
                    </div>
                    <span className="co-plan-card__sub">{planData.credits} tokens / month</span>
                    <ul className="co-plan-card__features">
                        {planDetails.features.map(f => <li key={f}>{f}</li>)}
                    </ul>
                </div>

                {/* Billing toggle */}
                <div className="co-billing-toggle" role="group" aria-label="Billing period">
                    <button
                        type="button"
                        className={billing === 'monthly' ? 'is-active' : ''}
                        onClick={() => setBilling('monthly')}
                    >
                        Monthly
                    </button>
                    <button
                        type="button"
                        className={billing === 'yearly' ? 'is-active' : ''}
                        onClick={() => setBilling('yearly')}
                    >
                        Yearly
                        <span className="co-billing-toggle__badge">Save 2 months</span>
                    </button>
                </div>

                {/* Price summary */}
                <div className="co-price-row">
                    <span>Total today</span>
                    <div className="co-price-row__right">
                        <strong>{amountLabel}</strong>
                        {billing === 'yearly' && (
                            <small>${(planData.yearlyPrice / 12).toFixed(2)}/mo</small>
                        )}
                    </div>
                </div>

                <Button variant="primary" onClick={() => setStep('payment-method')}>
                    Continue to Payment
                </Button>

                <p className="co-secure-note">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                         stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <rect x="3" y="11" width="18" height="11" rx="2"/>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                    Secure checkout · Cancel anytime
                </p>
            </div>
        );
    }

    function PaymentMethodStep() {
        return (
            <div className="co-step">
                <h2>Choose Payment Method</h2>

                <div className="co-method-grid">
                    {/* ── Stripe tile ───────────────────────────── */}
                    <button
                        type="button"
                        className="co-method-tile co-method-tile--stripe"
                        onClick={() => { setPaymentProvider('stripe'); setStep('payment-form'); }}
                    >
                        <div className="co-method-tile__logo"><LogoStripe /></div>
                        <div className="co-method-tile__text">
                            <span className="co-method-tile__label">Credit or Debit Card</span>
                            <span className="co-method-tile__sub">Visa · Mastercard · Amex</span>
                        </div>
                        <span className="co-stripe-badge">Powered by Stripe ⚡</span>
                    </button>

                    {/* ── PayPal tile ───────────────────────────── */}
                    <button
                        type="button"
                        className="co-method-tile co-method-tile--paypal"
                        onClick={() => { setPaymentProvider('paypal'); setStep('paypal-mock'); }}
                    >
                        <div className="co-method-tile__logo co-method-tile__logo--paypal">
                            <LogoPayPal size={96} />
                        </div>
                        <div className="co-method-tile__text">
                            <span className="co-method-tile__label">PayPal</span>
                            <span className="co-method-tile__sub">Fast &amp; secure checkout</span>
                        </div>
                    </button>
                </div>

                <p className="co-secure-note">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                         stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <rect x="3" y="11" width="18" height="11" rx="2"/>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                    256-bit SSL encryption · Cancel anytime
                </p>
            </div>
        );
    }

    function PaymentFormStep() {
        return (
            <form className="co-step co-form" onSubmit={handleSubmitPayment} noValidate>
                <h2>Card Details</h2>

                {/* Cardholder name */}
                <div className="co-field">
                    <label htmlFor="co-name">Cardholder Name</label>
                    <input
                        id="co-name"
                        type="text"
                        autoComplete="cc-name"
                        placeholder="Full name on card"
                        value={cardholderName}
                        onChange={e => setCardholderName(e.target.value)}
                    />
                </div>

                {/* Card number */}
                <div className="co-field">
                    <label htmlFor="co-card">Card Number</label>
                    <div className="co-card-input">
                        <input
                            id="co-card"
                            type="text"
                            inputMode="numeric"
                            autoComplete="cc-number"
                            placeholder="4242 4242 4242 4242"
                            maxLength={19}
                            value={cardNumber}
                            onChange={e => setCardNumber(formatCardNumber(e.target.value))}
                        />
                        <span className="co-card-input__icon"><IconVisa /></span>
                    </div>
                </div>

                {/* Expiry + CVV */}
                <div className="co-field-row">
                    <div className="co-field">
                        <label htmlFor="co-expiry">Expiry Date</label>
                        <input
                            id="co-expiry"
                            type="text"
                            inputMode="numeric"
                            autoComplete="cc-exp"
                            placeholder="MM/YY"
                            maxLength={5}
                            value={expiry}
                            onChange={e => setExpiry(formatExpiry(e.target.value))}
                        />
                    </div>
                    <div className="co-field">
                        <label htmlFor="co-cvv">Security Code</label>
                        <input
                            id="co-cvv"
                            type="text"
                            inputMode="numeric"
                            autoComplete="cc-csc"
                            placeholder="CVV"
                            maxLength={4}
                            value={cvv}
                            onChange={e => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        />
                    </div>
                </div>

                {/* Error */}
                {formError && <p className="co-error">{formError}</p>}

                {/* Test card hint */}
                <div className="co-test-hint">
                    <strong>Demo mode</strong> — use test cards:<br />
                    <code>4242 4242 4242 4242</code> → success&ensp;
                    <code>4000 0000 0000 0002</code> → declined&ensp;
                    <code>4000 0000 0000 9995</code> → insufficient funds
                </div>

                <Button variant="primary" type="submit">
                    Pay {amountLabel} with Stripe
                </Button>

                <div className="co-summary-line">
                    <span>{planDetails.name} · {billing === 'yearly' ? 'Yearly' : 'Monthly'}</span>
                    <strong>{amountLabel}</strong>
                </div>
            </form>
        );
    }

    function PaypalMockStep() {
        return (
            <div className="co-step co-step--center" style={{ gap: 0 }}>
                <div className="co-paypal-panel">
                    {/* Blue header */}
                    <div className="co-paypal-panel__header">
                        <LogoPayPal size={100} />
                    </div>

                    {/* Body */}
                    <div className="co-paypal-panel__body">
                        <p className="co-paypal-panel__paying-to">
                            You're paying <strong>OYUM.AI</strong>
                        </p>

                        <div className="co-paypal-panel__amount">
                            {amountLabel}
                        </div>

                        <p className="co-paypal-panel__plan">
                            {planDetails.name} plan · {billing === 'yearly' ? 'Yearly billing' : 'Monthly billing'}
                        </p>

                        <button
                            type="button"
                            className="co-paypal-btn"
                            onClick={handlePaypalPayment}
                        >
                            Authorize Payment
                        </button>

                        <button
                            type="button"
                            className="co-link-btn"
                            onClick={() => setStep('payment-method')}
                        >
                            Cancel and return
                        </button>

                        <p className="co-paypal-panel__footer">
                            This is a demo. No real PayPal account required.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    function ProcessingStep() {
        return (
            <div className="co-step co-step--center">
                <div className="co-spinner" aria-label="Processing…" />
                <h2>Processing…</h2>
                <p>Please do not close this window.</p>
            </div>
        );
    }

    function SuccessStep() {
        return (
            <div className="co-step co-step--center">
                <IconCheck />
                <h2>Payment Successful!</h2>

                {paymentProvider && (
                    <span className={`co-provider-badge co-provider-badge--${paymentProvider}`}>
                        via {paymentProvider === 'paypal' ? 'PayPal' : 'Stripe'}
                    </span>
                )}

                <p>
                    You are now on the&nbsp;
                    <strong style={{ color: '#eeeeee' }}>{planDetails.name}</strong> plan.
                </p>
                <p className="co-tx-id">Transaction: {transactionId}</p>

                <div className="co-success-credits">
                    <IconToken />
                    <span>{planData.credits} credits added to your account</span>
                </div>

                <Button variant="success" onClick={() => onNavigate('create')}>
                    Start Creating
                </Button>

                <button
                    type="button"
                    className="co-link-btn"
                    onClick={() => onNavigate('settings')}
                >
                    View billing history
                </button>
            </div>
        );
    }

    function FailureStep() {
        return (
            <div className="co-step co-step--center">
                <div className="co-fail-icon" aria-hidden="true">✕</div>
                <h2>Payment Failed</h2>
                <p>{failureMessage}</p>

                <Button
                    variant="primary"
                    onClick={() => {
                        setFormError('');
                        setStep('payment-method');
                    }}
                >
                    Try Again
                </Button>

                <button type="button" className="co-link-btn" onClick={onGoBack}>
                    Cancel
                </button>
            </div>
        );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Render
    // ─────────────────────────────────────────────────────────────────────────
    return (
        <div className="checkout-page">

            {/* Header */}
            <header className="co-header">
                {showBack && (
                    <button
                        className="co-header__back"
                        type="button"
                        onClick={handleBack}
                        aria-label="Go back"
                    >
                        <IconBack />
                    </button>
                )}

                <span className="co-header__logo">OYUM.AI</span>

                {showStepDots && (
                    <>
                        <div className="co-stepper" aria-label="Step indicator">
                            {NAV_STEPS.map((stepKey, i) => (
                                <div key={stepKey} style={{ display: 'contents' }}>
                                    <span className={`co-stepper__item ${
                                        i < currentDot ? 'is-done' :
                                        i === currentDot ? 'is-active' : ''
                                    }`}>
                                        {stepKey === 'order-review' && 'Order Review'}
                                        {stepKey === 'payment-method' && 'Payment'}
                                        {stepKey === 'payment-form' && 'Card Details'}
                                    </span>
                                    {i < NAV_STEPS.length - 1 && <span className="co-stepper__line" />}
                                </div>
                            ))}
                        </div>
                        <div className="co-stepper-mobile" aria-label="Step indicator">
                            <span className="co-stepper-mobile__num">{currentDot + 1}</span> / {NAV_STEPS.length} {' '}
                            {currentDot === 0 && 'Order Review'}
                            {currentDot === 1 && 'Payment'}
                            {currentDot === 2 && 'Card Details'}
                        </div>
                    </>
                )}
            </header>

            {/* Body */}
            <main className="co-body">
                {step === 'order-review'   && <OrderReviewStep />}
                {step === 'payment-method' && <PaymentMethodStep />}
                {step === 'payment-form'   && <PaymentFormStep />}
                {step === 'paypal-mock'    && <PaypalMockStep />}
                {step === 'processing'     && <ProcessingStep />}
                {step === 'success'        && <SuccessStep />}
                {step === 'failure'        && <FailureStep />}
            </main>

        </div>
    );
}
