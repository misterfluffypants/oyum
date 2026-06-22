import { useState, useEffect, useRef } from 'react';
import './AppShell.scss';

// icons
const IconHome = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
        <polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
);
const IconLibrary = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
        <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>
    </svg>
);
const IconSettings = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3"/>
        <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>
    </svg>
);
const IconLogOut = () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
        <polyline points="16 17 21 12 16 7"/>
        <line x1="21" y1="12" x2="9" y2="12"/>
    </svg>
);
const IconCreate = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2"/>
        <circle cx="8.5" cy="8.5" r="1.5"/>
        <polyline points="21 15 16 10 5 21"/>
    </svg>
);

import oyumSymbol from '../../assets/favicon.svg';

const NAV_ITEMS = [
    { id: 'explore', label: 'Home',    Icon: IconHome    },
    { id: 'library', label: 'Library', Icon: IconLibrary },
    { id: 'create',  label: 'Create',  Icon: IconCreate  },
];

export default function AppShell({ activePage, onNavigate, onSignOut, isLoggedIn, userEmail, children }) {
    const [menuOpen, setMenuOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const profileMenuRef = useRef(null);
    const avatarBtnRef = useRef(null);
    const initial = userEmail?.[0]?.toUpperCase() || '?';

    useEffect(() => {
        if (menuOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => { document.body.style.overflow = ''; };
    }, [menuOpen]);

    useEffect(() => {
        const handle = (e) => {
            const inMenu = profileMenuRef.current?.contains(e.target);
            const inBtn  = avatarBtnRef.current?.contains(e.target);
            if (!inMenu && !inBtn) {
                setProfileOpen(false);
            }
        };
        if (profileOpen) {
            document.addEventListener('mousedown', handle);
        }
        return () => document.removeEventListener('mousedown', handle);
    }, [profileOpen]);

    const doSignOut = async () => {
        setMenuOpen(false);
        setProfileOpen(false);
        await onSignOut?.();
    };

    const goTo = (id) => {
        setMenuOpen(false);
        setProfileOpen(false);
        onNavigate(id);
    };

    return (
        <div className="app-shell">
            <aside className="sidebar">

                {/* brand */}
                <div className="sidebar__brand" onClick={() => goTo('home')} style={{ cursor: 'pointer' }}>
                    <div className="sidebar__mark">
                        {oyumSymbol
                            ? <img src={oyumSymbol} alt="OYUM.AI" />
                            : <span className="sidebar__mark-letter">O</span>
                        }
                    </div>
                    <span className="sidebar__logo-text">OYUM.AI</span>
                </div>

                {/* nav */}
                <nav className={`sidebar__nav${menuOpen ? ' is-open' : ''}`}>
                    {NAV_ITEMS.map(({ id, label, Icon }) => (
                        <button
                            key={id}
                            type="button"
                            className={`sidebar__item ${activePage === id ? 'is-active' : ''}`}
                            onClick={() => goTo(id)}
                        >
                            <span className="sidebar__item-icon"><Icon /></span>
                            <span className="sidebar__item-label">{label}</span>
                        </button>
                    ))}
                    {isLoggedIn && (
                        <div className="sidebar__mobile-section">
                            <button
                                type="button"
                                className={`sidebar__item ${activePage === 'settings' ? 'is-active' : ''}`}
                                onClick={() => goTo('settings')}
                            >
                                <span className="sidebar__item-icon"><IconSettings /></span>
                                <span className="sidebar__item-label">Settings</span>
                            </button>
                            <button
                                type="button"
                                className="sidebar__item sidebar__item--logout"
                                onClick={doSignOut}
                            >
                                <span className="sidebar__item-icon"><IconLogOut /></span>
                                <span className="sidebar__item-label">Log out</span>
                            </button>
                        </div>
                    )}
                </nav>

                {/* settings — desktop only */}
                {isLoggedIn && (
                    <div className="sidebar__section">
                        <button
                            type="button"
                            className={`sidebar__item ${activePage === 'settings' ? 'is-active' : ''}`}
                            onClick={() => goTo('settings')}
                        >
                            <span className="sidebar__item-icon"><IconSettings /></span>
                            <span className="sidebar__item-label">Settings</span>
                        </button>
                    </div>
                )}

                {/* spacer */}
                <div className="sidebar__spacer" />

                {/* bottom */}
                {isLoggedIn ? (
                    <div className="sidebar__avatar-wrap">
                        <button
                            type="button"
                            ref={avatarBtnRef}
                            className="sidebar__avatar"
                            onClick={() => {
                                if (window.innerWidth <= 860) {
                                    setMenuOpen((v) => !v);
                                } else {
                                    setProfileOpen((v) => !v);
                                }
                            }}
                            aria-label="Account menu"
                            aria-expanded={profileOpen || menuOpen}
                        >
                            {initial}
                        </button>
                        {profileOpen && (
                            <div className="avatar-menu" ref={profileMenuRef}>
                                <div className="avatar-menu__email">{userEmail}</div>
                                <div className="avatar-menu__divider" />
                                <button
                                    type="button"
                                    className="avatar-menu__item"
                                    onClick={() => { setProfileOpen(false); onNavigate('settings'); }}
                                >
                                    <span style={{ display: 'flex', alignItems: 'center', width: 18, height: 18 }}>
                                        <IconSettings />
                                    </span>
                                    Settings
                                </button>
                                <button
                                    type="button"
                                    className="avatar-menu__item avatar-menu__item--danger"
                                    onClick={() => { setProfileOpen(false); doSignOut(); }}
                                >
                                    <span style={{ display: 'flex', alignItems: 'center', width: 18, height: 18 }}>
                                        <IconLogOut />
                                    </span>
                                    Log out
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="sidebar__auth">
                        <button className="sidebar__auth-btn"           onClick={() => goTo('auth-gate')}>Sign up</button>
                        <button className="sidebar__auth-btn is-filled" onClick={() => goTo('auth-gate')}>Sign in</button>
                    </div>
                )}

            </aside>

            <main className="app-main">{children}</main>
        </div>
    );
}
