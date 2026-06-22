import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import ConfirmModal from '../components/ConfirmModal';
import Button from '../components/Button';
import './SettingsPage.scss';
import { IconToken, IconGem, IconTrash } from '../assets/icons/SharedIcons';
import { PLANS_MAP } from '../constants/plans';

const CREDITS_KEY = 'oyum_credits';

const IconBack = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="15 18 9 12 15 6"/>
    </svg>
);
const IconWarning = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
        <line x1="12" y1="9" x2="12" y2="13"/>
        <line x1="12" y1="17" x2="12.01" y2="17"/>
    </svg>
);
const IconProfile = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="12" cy="8" r="4"/>
        <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
    </svg>
);
const IconCard = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <rect x="2" y="5" width="20" height="14" rx="3"/>
        <line x1="2" y1="10" x2="22" y2="10"/>
    </svg>
);

const TABS = [
    { id: 'profile', label: 'Your profile',             icon: <IconProfile /> },
    { id: 'billing', label: 'Subscription and Billing', icon: <IconCard />    },
];

export default function SettingsPage({ onNavigate, onGoBack, session }) {
    const [activeTab,        setActiveTab]        = useState('profile');
    const [showDeleteModal,  setShowDeleteModal]  = useState(false);
    const [credits,          setCredits]          = useState(() => Number(localStorage.getItem(CREDITS_KEY) ?? 25));
    const [profile,          setProfile]          = useState(null);
    const [transactions,     setTransactions]     = useState([]);
    const [txLoading,        setTxLoading]        = useState(false);
    const [showCancelModal,  setShowCancelModal]  = useState(false);
    const [cancelling,       setCancelling]       = useState(false);

    const userEmail    = session?.user?.email ?? '';
    const userUsername = session?.user?.user_metadata?.username ?? userEmail.split('@')[0] ?? '';

    // sync credits from supabase
    useEffect(() => {
        if (!session?.user?.id) return;
        supabase
            .from('profiles')
            .select('credits')
            .eq('id', session.user.id)
            .single()
            .then(({ data }) => {
                const newCredits = data?.credits ?? 25;
                setCredits(newCredits);
                localStorage.setItem(CREDITS_KEY, String(newCredits));
            });
    }, [session?.user?.id]);

    // Load full profile + transaction history when billing tab is active
    useEffect(() => {
        if (!session?.user?.id || activeTab !== 'billing') return;
        setTxLoading(true);

        Promise.all([
            supabase
                .from('profiles')
                .select('plan, credits, subscription_end_at, billing_cycle')
                .eq('id', session.user.id)
                .single(),
            supabase
                .from('transactions')
                .select('*')
                .eq('user_id', session.user.id)
                .order('created_at', { ascending: false })
                .limit(20),
        ]).then(([profileRes, txRes]) => {
            if (profileRes.data) setProfile(profileRes.data);
            if (txRes.data)      setTransactions(txRes.data);
            setTxLoading(false);
        });
    }, [session?.user?.id, activeTab]);

    const handleCancelSubscription = async () => {
        setCancelling(true);
        const userId = session.user.id;

        await supabase
            .from('profiles')
            .update({ plan: 'free', subscription_end_at: null, billing_cycle: null, credits: 25 })
            .eq('id', userId);

        await supabase.auth.updateUser({ data: { plan: 'free' } });

        await supabase.from('transactions').insert({
            user_id       : userId,
            plan          : profile.plan,
            amount        : 0,
            billing_cycle : profile.billing_cycle ?? 'monthly',
            status        : 'cancelled',
            transaction_id: `cancel_${Date.now()}`,
        });

        localStorage.setItem(CREDITS_KEY, '25');
        setCredits(25);
        setProfile(p => ({ ...p, plan: 'free', subscription_end_at: null, billing_cycle: null, credits: 25 }));
        setTransactions(prev => [{
            id            : `local_${Date.now()}`,
            plan          : profile.plan,
            amount        : 0,
            billing_cycle : profile.billing_cycle ?? 'monthly',
            status        : 'cancelled',
            transaction_id: `cancel_${Date.now()}`,
            created_at    : new Date().toISOString(),
        }, ...prev]);

        setCancelling(false);
        setShowCancelModal(false);
    };

    const handleDeleteAccount = async () => {
        await supabase.auth.signOut();
        onNavigate('home');
    };

    return (
        <div className="settings-page">

            {/* header */}
            <header className="sp-header">
                <div className="sp-header__left">
                    <button className="sp-header__back" type="button" onClick={onGoBack} aria-label="Go back">
                        <IconBack />
                    </button>
                    <span className="sp-header__logo">OYUM.AI</span>
                </div>
                <h1 className="sp-header__title">Settings</h1>
                <div className="sp-header__right">
                    <div className="sp-header__tokens"><IconToken size={15} /><span>{credits}</span></div>
                    <button className="sp-header__upgrade" type="button" onClick={() => onNavigate('pricing')}>
                        <IconGem size={14} /> Upgrade
                    </button>
                </div>
            </header>

            {/* body */}
            <div className="settings-body">

                <aside className="settings-menu" role="tablist" aria-label="Settings tabs">
                    <p className="settings-menu__heading">Settings</p>
                    {TABS.map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={activeTab === tab.id}
                            className={`settings-menu__item ${activeTab === tab.id ? 'is-active' : ''}`}
                            onClick={() => setActiveTab(tab.id)}
                        >
                            {tab.icon}
                            {tab.label}
                        </button>
                    ))}
                </aside>

                <div className="settings-content" role="tabpanel" aria-live="polite" key={activeTab}>
                    {activeTab === 'profile' && (
                        <>
                            <h2 className="settings-content__title">Your profile</h2>

                            <div className="settings-profile-card">
                                <div className="sp-field">
                                    <label htmlFor="sp-email">Email</label>
                                    <input id="sp-email" type="email" placeholder="name@host.com" defaultValue={userEmail} readOnly />
                                </div>
                                <div className="sp-field">
                                    <label htmlFor="sp-username">Username</label>
                                    <div className="sp-username-wrap">
                                        <span className="sp-username-wrap__at">@</span>
                                        <input id="sp-username" type="text" placeholder="name" defaultValue={userUsername} readOnly />
                                    </div>
                                </div>
                            </div>

                            <div className="settings-danger">
                                <h3><IconWarning /> Delete Account</h3>
                                <p>This action is irreversible. All your data and generations will be permanently deleted.</p>
                                <button className="settings-danger__btn" type="button" onClick={() => setShowDeleteModal(true)}>
                                    <IconTrash size={16} /> Delete Account
                                </button>
                            </div>
                        </>
                    )}

                    {activeTab === 'billing' && (() => {
                        const currentPlanId = profile?.plan ?? 'free';
                        const planData      = PLANS_MAP[currentPlanId] ?? PLANS_MAP.free;
                        const totalCredits  = planData.credits;
                        const pct           = Math.min(100, (credits / totalCredits) * 100);

                        return (
                            <>
                                <h2 className="settings-content__title">Subscription and Billing</h2>

                                {/* ── A: Current plan card ─────────────────── */}
                                <div className="sp-billing-plan">
                                    <div className="sp-billing-plan__info">
                                        <span className={`sp-plan-badge sp-plan-badge--${currentPlanId}`}>
                                            {currentPlanId}
                                        </span>
                                        {profile?.subscription_end_at && (
                                            <p>
                                                Renews {new Date(profile.subscription_end_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                {profile.billing_cycle && ` · ${profile.billing_cycle}`}
                                            </p>
                                        )}
                                        <p>
                                            {planData.monthlyPrice > 0
                                                ? `$${planData.monthlyPrice}/month`
                                                : 'Free forever'}
                                        </p>
                                    </div>

                                    {currentPlanId !== 'free'
                                        ? (
                                            <button
                                                type="button"
                                                className="sp-billing-plan__cancel"
                                                onClick={() => setShowCancelModal(true)}
                                            >
                                                Cancel Subscription
                                            </button>
                                        ) : (
                                            <Button variant="primary" onClick={() => onNavigate('pricing')}>
                                                Upgrade Plan
                                            </Button>
                                        )
                                    }
                                </div>

                                {/* ── B: Credits progress bar ──────────────── */}
                                <div className="sp-credits-bar">
                                    <div className="sp-credits-bar__labels">
                                        <span>Credits</span>
                                        <span>{credits} / {totalCredits}</span>
                                    </div>
                                    <div className="sp-credits-bar__track">
                                        <div className={`sp-credits-bar__fill ${pct > 50 ? 'is-high' : pct > 20 ? 'is-medium' : 'is-low'}`} style={{ width: `${pct}%` }} />
                                    </div>
                                </div>

                                {/* ── C: Transaction history ───────────────── */}
                                <div className="sp-tx-table">
                                    <h3>Transaction History</h3>

                                    {txLoading && (
                                        <p className="sp-tx-table__empty">Loading…</p>
                                    )}

                                    {!txLoading && transactions.length === 0 && (
                                        <p className="sp-tx-table__empty">No transactions yet.</p>
                                    )}

                                    {!txLoading && transactions.length > 0 && (
                                        <>
                                            <div className="sp-tx-table__wrap">
                                                <table>
                                                    <thead>
                                                        <tr>
                                                            <th>Date</th>
                                                            <th>Plan</th>
                                                            <th>Amount</th>
                                                            <th>Cycle</th>
                                                            <th>Status</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {transactions.map(tx => (
                                                            <tr key={tx.id}>
                                                                <td>{new Date(tx.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                                                                <td className="sp-tx-capitalize">{tx.plan}</td>
                                                                <td>{tx.amount > 0 ? `$${Number(tx.amount).toFixed(2)}` : '—'}</td>
                                                                <td className="sp-tx-capitalize">{tx.billing_cycle}</td>
                                                                <td>
                                                                    <span className={`sp-status-badge sp-status-badge--${tx.status}`}>
                                                                        {tx.status}
                                                                    </span>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                            <div className="sp-tx-cards">
                                                {transactions.map(tx => (
                                                    <div className="sp-tx-card" key={tx.id}>
                                                        <div className="sp-tx-card__row">
                                                            <span className="sp-tx-card__label">Date</span>
                                                            <span className="sp-tx-card__value">{new Date(tx.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                                                        </div>
                                                        <div className="sp-tx-card__row">
                                                            <span className="sp-tx-card__label">Plan</span>
                                                            <span className="sp-tx-card__value sp-tx-capitalize">{tx.plan}</span>
                                                        </div>
                                                        <div className="sp-tx-card__row">
                                                            <span className="sp-tx-card__label">Amount</span>
                                                            <span className="sp-tx-card__value">{tx.amount > 0 ? `$${Number(tx.amount).toFixed(2)}` : '—'}</span>
                                                        </div>
                                                        <div className="sp-tx-card__row">
                                                            <span className="sp-tx-card__label">Cycle</span>
                                                            <span className="sp-tx-card__value sp-tx-capitalize">{tx.billing_cycle}</span>
                                                        </div>
                                                        <div className="sp-tx-card__row">
                                                            <span className="sp-tx-card__label">Status</span>
                                                            <span className={`sp-status-badge sp-status-badge--${tx.status}`}>
                                                                {tx.status}
                                                            </span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </>
                        );
                    })()}
                </div>
            </div>

            <ConfirmModal
                open={showDeleteModal}
                title="Delete Account"
                message="Are you sure you want to delete your account? This action cannot be undone."
                confirmLabel="Delete"
                confirmDanger
                onConfirm={handleDeleteAccount}
                onCancel={() => setShowDeleteModal(false)}
            />

            <ConfirmModal
                open={showCancelModal}
                title="Cancel Subscription"
                message={`Cancel your ${profile?.plan ?? ''} plan? You'll be moved to the Free plan immediately and lose access to premium features.`}
                confirmLabel={cancelling ? 'Cancelling…' : 'Cancel Subscription'}
                confirmDanger
                onConfirm={handleCancelSubscription}
                onCancel={() => setShowCancelModal(false)}
            />
        </div>
    );
}
