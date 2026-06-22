import { useState, useEffect, useRef } from 'react';
import { Settings } from 'lucide-react';

const CubeIcon    = () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>
        <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
        <line x1="12" y1="22.08" x2="12" y2="12"/>
    </svg>
);
const BrushIcon   = () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9.06 11.9l8.07-8.06a2.85 2.85 0 114.03 4.03l-8.06 8.08"/>
        <path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1 1 2.48 1.02 3.5 1.02 2.2 0 3-1.61 3-3.04a3.002 3.002 0 00-1.5-2.61z"/>
    </svg>
);
const ChevronIcon = () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <polyline points="6 9 12 15 18 9"/>
    </svg>
);

export default function CreationSettingsPanel({ settings, onChange, availableModels = ['shyrdak'], isPremium = false }) {
    const { model, style, dimension, genCount, privateMode } = settings;
    const singleModel = availableModels.length <= 1;
    const modelLocked = !isPremium;
    const styleLocked = !isPremium;
    const singleStyle = true;

    const [modelOpen, setModelOpen] = useState(false);
    const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
    const modelRef = useRef(null);

    useEffect(() => {
        const handler = (e) => {
            if (modelRef.current && !modelRef.current.contains(e.target)) setModelOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    // Lock body scroll when drawer is open
    useEffect(() => {
        if (mobileSettingsOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => { document.body.style.overflow = ''; };
    }, [mobileSettingsOpen]);

    // Swipe-to-close on drawer
    useEffect(() => {
        if (!mobileSettingsOpen) return;
        let startX = 0;
        const handleTouchStart = (e) => { startX = e.touches[0].clientX; };
        const handleTouchEnd = (e) => {
            const endX = e.changedTouches[0].clientX;
            if (startX - endX > 80) setMobileSettingsOpen(false);
        };
        document.addEventListener('touchstart', handleTouchStart, { passive: true });
        document.addEventListener('touchend', handleTouchEnd, { passive: true });
        return () => {
            document.removeEventListener('touchstart', handleTouchStart);
            document.removeEventListener('touchend', handleTouchEnd);
        };
    }, [mobileSettingsOpen]);

    return (
        <aside className={`csp ${mobileSettingsOpen ? 'is-mobile-open' : ''}`}>

            <button
                type="button"
                className="csp__settings-btn"
                aria-label="Open generation settings"
                aria-expanded={mobileSettingsOpen}
                onClick={() => setMobileSettingsOpen((v) => !v)}
            >
                <Settings size={22} strokeWidth={1.8} />
            </button>

            {/* model */}
            <div
                ref={modelRef}
                className={`csp-dropdown ${modelOpen ? 'is-open' : ''} ${modelLocked ? 'is-locked' : ''}`}
                onClick={() => !singleModel && !modelLocked && setModelOpen(v => !v)}
            >
                <div className="csp-dropdown__icon"><CubeIcon /></div>
                <div className="csp-dropdown__text">
                    <span className="csp-dropdown__label">Model</span>
                    <span className="csp-dropdown__value">{model}</span>
                </div>
                <div className="csp-dropdown__arrow"><ChevronIcon /></div>
                {modelOpen && (
                    <div className="csp-dropdown__menu">
                        {availableModels.map((m) => (
                            <button
                                key={m}
                                type="button"
                                className={`csp-dropdown__item ${model === m ? 'is-active' : ''}`}
                                onClick={(e) => { e.stopPropagation(); onChange('model', m); setModelOpen(false); }}
                            >
                                {m}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div className={`csp__drawer-overlay ${mobileSettingsOpen ? 'is-visible' : ''}`} onClick={() => setMobileSettingsOpen(false)} aria-hidden="true" />

            <div className={`csp__drawer ${mobileSettingsOpen ? 'is-open' : ''}`}>
                <div className="csp__drawer-head">
                    <span>Settings</span>
                    <button type="button" onClick={() => setMobileSettingsOpen(false)} aria-label="Close settings">×</button>
                </div>

                {/* style */}
                <div className={`csp-dropdown ${styleLocked ? 'is-locked' : ''}`}>
                    <div className="csp-dropdown__icon"><BrushIcon /></div>
                    <div className="csp-dropdown__text">
                        <span className="csp-dropdown__label">Style</span>
                        <span className="csp-dropdown__value">{style}</span>
                    </div>
                    <div className="csp-dropdown__arrow" style={{ opacity: singleStyle ? 0 : 1 }}><ChevronIcon /></div>
                    <select
                        aria-label="Style"
                        value={style}
                        onChange={(e) => onChange('style', e.target.value)}
                        className="csp-dropdown__select"
                        disabled={singleStyle || styleLocked}
                    >
                        <option value="Shyrdak">Shyrdak</option>
                    </select>
                </div>

                {/* dimensions */}
                <div className="csp-group">
                    <p className="csp-group__label">Image Dimensions</p>
                    <div className="csp-group__tiles">
                        {['1:1', '2:3'].map((d) => {
                            const locked = d === '2:3' && !isPremium;
                            return (
                                <button
                                    key={d}
                                    type="button"
                                    className={`csp-tile ${dimension === d ? 'is-active' : ''} ${locked ? 'is-locked' : ''}`}
                                    onClick={locked ? undefined : () => onChange('dimension', d)}
                                    disabled={locked}
                                >
                                    <span className={`csp-tile__icon csp-tile__icon--${d.replace(':', '-')}`} aria-hidden="true" />
                                    <span>{d}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* gen count */}
                <div className="csp-group">
                    <p className="csp-group__label">Number of generations</p>
                    <div className="csp-group__tiles">
                        {[1, 2].map((n) => {
                            const locked = n === 2 && !isPremium;
                            return (
                                <button
                                    key={n}
                                    type="button"
                                    className={`csp-tile ${genCount === n ? 'is-active' : ''} ${locked ? 'is-locked' : ''}`}
                                    onClick={locked ? undefined : () => onChange('genCount', n)}
                                    disabled={locked}
                                >
                                    <span>{n}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* private mode */}
                <div className={`csp-toggle-row ${!isPremium ? 'is-locked' : ''}`}>
                    <span>Private Mode</span>
                    <button
                        type="button"
                        role="switch"
                        aria-checked={privateMode}
                        className={`csp-toggle ${privateMode ? 'is-on' : ''}`}
                        onClick={() => onChange('privateMode', !privateMode)}
                        disabled={!isPremium}
                    >
                        <span className="csp-toggle__thumb" />
                    </button>
                </div>
            </div>

        </aside>
    );
}
