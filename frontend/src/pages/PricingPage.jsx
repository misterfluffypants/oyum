import { useState } from 'react';
import { plans } from '../constants/plans';
import PaymentModal from '../components/PaymentModal';
import './PricingPage.scss';

const IconBack = () => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="15 18 9 12 15 6"/>
    </svg>
);

export default function PricingPage({ onNavigate, onGoBack }) {
    const [billing, setBilling] = useState('monthly');
    const [modalOpen, setModalOpen] = useState(false);
    const [modalPlan, setModalPlan] = useState(null);

    return (
        <div className="pricing-page">

            {/* back */}
            <button className="pricing-back" type="button" onClick={onGoBack} aria-label="Go back">
                <IconBack />
            </button>

            {/* title */}
            <h1 className="pricing-title">UNLOCK THE POWER OF<br />OYUM.AI</h1>

            {/* billing toggle */}
            <div className="pricing-toggle" role="group" aria-label="Billing period">
                {['yearly', 'monthly'].map((key) => (
                    <button
                        key={key}
                        type="button"
                        className={`pricing-toggle__btn ${billing === key ? 'is-active' : ''}`}
                        onClick={() => setBilling(key)}
                        aria-pressed={billing === key}
                    >
                        Pay {key.charAt(0).toUpperCase() + key.slice(1)}
                    </button>
                ))}
            </div>

            {/* cards */}
            <div className="pricing-grid">
                {plans.map((plan) => (
                    <div key={plan.name} className={`pricing-card pricing-card--${plan.tone}`}>
                        {plan.badge && (
                            <div className="pricing-card__badge">{plan.badge}</div>
                        )}

                        <h2 className="pricing-card__name">{plan.name}</h2>

                        <div className="pricing-card__price">
                            <span className="pricing-card__amount">
                                {plan.id === 'free'
                                    ? '$0'
                                    : billing === 'yearly'
                                        ? `$${(plan.yearlyPrice / 12).toFixed(2)}`
                                        : `$${plan.monthlyPrice}`}
                            </span>
                            <span className="pricing-card__period">
                                /mo{billing === 'yearly' && plan.id !== 'free' ? ', billed yearly' : ''}
                            </span>
                        </div>

                        {plan.tone !== 'neutral' && (
                            <button
                                className="pricing-card__btn"
                                type="button"
                                onClick={() => { setModalPlan(plan); setModalOpen(true); }}
                            >
                                Subscribe
                            </button>
                        )}

                        {plan.features && (
                            <ul className="pricing-card__features">
                                {plan.features.map((f) => (
                                    <li key={f}>{f}</li>
                                ))}
                            </ul>
                        )}
                    </div>
                ))}
            </div>

            <PaymentModal
                open={modalOpen}
                plan={modalPlan}
                billing={billing}
                onClose={() => setModalOpen(false)}
            />
        </div>
    );
}
