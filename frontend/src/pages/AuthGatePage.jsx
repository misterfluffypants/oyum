import { useState } from 'react';
import { supabase } from '../supabaseClient';
import { IconGoogle, IconX, IconGitHub, IconLinkedIn, IconInstagram } from '../assets/icons/SocialIcons';
import authBg from '../assets/auth-pattern-background.png';
import './AuthGatePage.scss';

const SocialIcons = () => (
    <div className="auth-social">
        <a href="https://x.com/" aria-label="X / Twitter" target="_blank" rel="noopener noreferrer">
            <IconX size={20} />
        </a>
        <a href="https://github.com/" aria-label="GitHub" target="_blank" rel="noopener noreferrer">
            <IconGitHub size={20} />
        </a>
        <a href="https://www.linkedin.com/" aria-label="LinkedIn" target="_blank" rel="noopener noreferrer">
            <IconLinkedIn size={20} />
        </a>
        <a href="https://www.instagram.com/" aria-label="Instagram" target="_blank" rel="noopener noreferrer">
            <IconInstagram size={20} />
        </a>
    </div>
);

const IconEmail = ({ size = 20 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="4" width="20" height="16" rx="2"/>
        <polyline points="2,4 12,13 22,4"/>
    </svg>
);

export default function AuthGatePage({ onNavigate }) {
    const [loading, setLoading] = useState(false);
    const [error,   setError]   = useState('');

    const handleOAuth = async (provider) => {
        setLoading(true);
        setError('');
        const { error } = await supabase.auth.signInWithOAuth({
            provider,
            options: { redirectTo: window.location.origin },
        });
        if (error) {
            const msg = error.message?.toLowerCase() ?? '';
            setError(
                msg.includes('not enabled') || msg.includes('unsupported provider')
                    ? 'This login method is not available yet. Please use email.'
                    : error.message
            );
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">

            <div className="auth-panel">
                <button className="auth-back" type="button" onClick={() => onNavigate('home')} aria-label="Go back">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6"/>
                    </svg>
                </button>

                <div className="auth-brand">
                    <span className="auth-brand__logo">OYUM.AI</span>
                    <span className="auth-brand__sig">by <em>Nurzhigit</em></span>
                </div>

                <p className="auth-gate__title">Sign up or Login with</p>

                <div className="auth-gate__btns">
                    <button
                        type="button"
                        className="auth-gate__btn"
                        onClick={() => handleOAuth('google')}
                        disabled={loading}
                    >
                        <IconGoogle size={22} />
                        Google
                    </button>
                    <button
                        type="button"
                        className="auth-gate__btn"
                        onClick={() => handleOAuth('twitter')}
                        disabled={loading}
                    >
                        <IconX size={22} />
                        X
                    </button>
                    <button
                        type="button"
                        className="auth-gate__btn"
                        onClick={() => onNavigate('signin')}
                        disabled={loading}
                    >
                        <IconEmail size={22} />
                        Continue with Email
                    </button>
                </div>

                <a className="auth-help" onClick={() => onNavigate('help')} role="button" style={{ cursor: 'pointer' }}>Need help?</a>

                {error && <p className="auth-error">{error}</p>}

                <SocialIcons />
            </div>

            <div
                className="auth-visual"
                aria-hidden="true"
                style={authBg ? { backgroundImage: `url(${authBg})` } : undefined}
            />
        </div>
    );
}
