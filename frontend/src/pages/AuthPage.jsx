import { useState, useRef } from 'react';
import { supabase } from '../supabaseClient';
import './AuthPage.scss';

import authBg from '../assets/auth-pattern-background.png';
import { IconX, IconGitHub, IconLinkedIn, IconInstagram } from '../assets/icons/SocialIcons';

const STEP = { EMAIL: 'email', LOGIN: 'login', REGISTER: 'register' };

// social icons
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

export default function AuthPage({ onNavigate }) {
    const [step,      setStep]      = useState(STEP.EMAIL);
    const [email,     setEmail]     = useState('');
    const [password,  setPassword]  = useState('');
    const [password2, setPassword2] = useState('');
    const [loading,   setLoading]   = useState(false);
    const [error,     setError]     = useState('');

    // temp password for email check
    const tempPwRef = useRef('');

    const goBack = () => {
        if (step === STEP.EMAIL) { onNavigate('auth-gate'); return; }
        setStep(STEP.EMAIL);
        setPassword('');
        setPassword2('');
        setError('');
    };

    // step 1: check if user exists
    const handleEmailContinue = async (e) => {
        e.preventDefault();
        const trimmed = email.trim();
        if (!trimmed) return;
        setLoading(true);
        setError('');

        try {
            // existing user → identities = [], new user → identities has data
            const tempPw = `_oyum_${Math.random().toString(36).slice(2)}_${Date.now()}`;
            tempPwRef.current = tempPw;

            const { data, error: signUpErr } = await supabase.auth.signUp({
                email   : trimmed,
                password: tempPw,
            });

            if (signUpErr) {
                // some configs error on duplicate email
                const msg = signUpErr.message?.toLowerCase() ?? '';
                if (
                    msg.includes('already registered') ||
                    msg.includes('already exists') ||
                    msg.includes('user already')
                ) {
                    setStep(STEP.LOGIN);
                } else {
                    setError(signUpErr.message);
                }
                return;
            }

            // empty identities = user already exists
            if (!data?.user || data.user.identities?.length === 0) {
                setStep(STEP.LOGIN);
            } else {
                // new user, go to register
                setStep(STEP.REGISTER);
            }
        } catch {
            setError('Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    // step 2a: sign in
    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const { error: err } = await supabase.auth.signInWithPassword({
            email   : email.trim(),
            password,
        });

        if (err) {
            setError(
                err.message?.includes('Invalid login credentials')
                    ? 'Wrong password. Please try again.'
                    : err.message,
            );
        } else {
            onNavigate('explore');
        }
        setLoading(false);
    };

    // step 2b: register
    const handleRegister = async (e) => {
        e.preventDefault();
        if (password !== password2) { setError("Passwords don't match."); return; }
        if (password.length < 6)    { setError('Password must be at least 6 characters.'); return; }
        setLoading(true);
        setError('');

        try {
            // sign in with temp password from step 1
            const { error: signInErr } = await supabase.auth.signInWithPassword({
                email   : email.trim(),
                password: tempPwRef.current,
            });

            if (signInErr) {
                // fallback: direct signup
                const { error: signUpErr } = await supabase.auth.signUp({
                    email   : email.trim(),
                    password,
                });
                if (signUpErr) { setError(signUpErr.message); return; }
            } else {
                // update to user's real password
                const { error: updateErr } = await supabase.auth.updateUser({ password });
                if (updateErr) { setError(updateErr.message); return; }
            }

            onNavigate('explore');
        } catch {
            setError('Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">

            {/* left panel */}
            <div className="auth-panel">

                <button className="auth-back" type="button" onClick={goBack} aria-label="Go back">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6"/>
                    </svg>
                </button>

                <div className="auth-brand">
                    <span className="auth-brand__logo">OYUM.AI</span>
                    <span className="auth-brand__sig">by <em>Nurzhigit</em></span>
                </div>

                {/* email step */}
                {step === STEP.EMAIL && (
                    <form className="auth-form" onSubmit={handleEmailContinue} noValidate>
                        <div className="auth-info-banner">
              <span className="auth-info-banner__icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="8.5" strokeWidth="2.5"/><line x1="12" y1="12" x2="12" y2="16"/>
                </svg>
              </span>
                            <div>
                                <p className="auth-info-banner__title">Continue with Email</p>
                                <p className="auth-info-banner__desc">Create an account or log in via email.</p>
                            </div>
                        </div>

                        <div className="auth-field">
                            <label htmlFor="auth-email">Email</label>
                            <input
                                id="auth-email"
                                type="email"
                                placeholder="name@host.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="email"
                                required
                            />
                        </div>

                        {error && <p className="auth-error">{error}</p>}

                        <button className="auth-submit" type="submit" disabled={loading}>
                            {loading ? 'Checking…' : 'Continue'}
                        </button>
                        <a className="auth-help" href="#help">Need Help?</a>
                    </form>
                )}

                {/* login step */}
                {step === STEP.LOGIN && (
                    <form className="auth-form" onSubmit={handleLogin} noValidate>
                        <div className="auth-field">
                            <label>Email</label>
                            <div className="auth-email-display">{email}</div>
                        </div>

                        <div className="auth-field">
                            <label htmlFor="auth-pw">Enter Password</label>
                            <input
                                id="auth-pw"
                                type="password"
                                placeholder="Password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="current-password"
                                required
                            />
                        </div>

                        {error && <p className="auth-error">{error}</p>}

                        <button className="auth-submit" type="submit" disabled={loading}>
                            {loading ? 'Signing in…' : 'Continue'}
                        </button>
                        <a className="auth-help" href="#help">Need Help?</a>
                    </form>
                )}

                {/* register step */}
                {step === STEP.REGISTER && (
                    <form className="auth-form" onSubmit={handleRegister} noValidate>
                        <div className="auth-field">
                            <label>Create Account</label>
                            <div className="auth-email-display">{email}</div>
                        </div>

                        <div className="auth-field">
                            <label htmlFor="auth-pw1">Create Password</label>
                            <input
                                id="auth-pw1"
                                type="password"
                                placeholder="Password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="new-password"
                                required
                            />
                        </div>

                        <div className="auth-field">
                            <label htmlFor="auth-pw2">Enter Password Again</label>
                            <input
                                id="auth-pw2"
                                type="password"
                                placeholder="Password"
                                value={password2}
                                onChange={(e) => setPassword2(e.target.value)}
                                autoComplete="new-password"
                                required
                            />
                        </div>

                        {error && <p className="auth-error">{error}</p>}

                        <button className="auth-submit" type="submit" disabled={loading}>
                            {loading ? 'Creating account…' : 'Continue'}
                        </button>
                        <a className="auth-help" href="#help">Need Help?</a>
                    </form>
                )}

                <SocialIcons />
            </div>

            {/* right panel */}
            <div
                className="auth-visual"
                aria-hidden="true"
                style={authBg ? { backgroundImage: `url(${authBg})` } : undefined}
            />
        </div>
    );
}
