import { useEffect } from 'react';
import './PaymentModal.scss';

const IconClose = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18"/>
        <line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
);

const IconCard = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="5" width="20" height="14" rx="2"/>
        <line x1="2" y1="10" x2="22" y2="10"/>
    </svg>
);

export default function PaymentModal({ open, plan, billing, onClose, paypalUrl, stripeUrl }) {
    useEffect(() => {
        if (!open) return;
        const handler = (e) => { if (e.key === 'Escape') onClose?.(); };
        window.addEventListener('keydown', handler);
        document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', handler);
            document.body.style.overflow = '';
        };
    }, [open, onClose]);

    if (!open || !plan) return null;

    const planColor =
        plan.tone === 'premium' ? '#62d893' :
        plan.tone === 'ultimate' ? '#e06060' :
        '#eeeeee';

    const isYearly = billing === 'yearly';
    const amount = isYearly ? plan.yearlyPrice : plan.monthlyPrice;
    const amountLabel = `$${amount.toFixed(2)}`;
    const periodLabel = isYearly ? 'per year' : 'per month';

    const handlePayPal = () => {
        window.location.href = paypalUrl || 'https://www.paypal.com/pay?atomic-event-state';
    };

    const handleCard = () => {
        window.location.href = stripeUrl || 'https://checkout.stripe.com/c/pay';
    };

    return (
        <div className="pm-backdrop" onClick={onClose}>
            <div className="pm-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
                <div className="pm-header">
                    <h3 className="pm-title">Select Payment Method</h3>
                    <button className="pm-close" onClick={onClose} aria-label="Close">
                        <IconClose />
                    </button>
                </div>

                <div className="pm-body">
                    <div className="pm-plan-name" style={{ color: planColor }}>
                        {plan.name.toUpperCase()}
                    </div>
                    <div className="pm-price">
                        <span className="pm-price__amount">{amountLabel}</span>
                        <span className="pm-price__currency">USD</span>
                        <span className="pm-price__period">{periodLabel}</span>
                    </div>
                    <p className="pm-vat">Includes VAT of $0.00.</p>
                    <p className="pm-recommend">
                        We recommend card payments for Business customers to receive tax invoices.
                    </p>
                </div>

                <div className="pm-actions">
                    <button className="pm-btn pm-btn--paypal" type="button" onClick={handlePayPal}>
                        PayPal
                    </button>
                    <button className="pm-btn pm-btn--card" type="button" onClick={handleCard}>
                        <IconCard /> Card
                    </button>
                </div>
            </div>
        </div>
    );
}
