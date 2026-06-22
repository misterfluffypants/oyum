import { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabaseClient';
import CreationSettingsPanel from '../sections/CreationSettingsPanel';
import './CreationPage.scss';
import { IconToken, IconGem, IconTrash } from '../assets/icons/SharedIcons';
import { IconUpload } from '../assets/icons/IconUpload';
import ConfirmModal from '../components/ConfirmModal';

const API_BASE = import.meta.env.VITE_API_URL || '';

const SYMMETRY_MAP     = { '1:1': 'grid', '2:3': 'bilateral' };
const DIMENSION_LABEL  = { '1:1': '1024×1024', '2:3': '1024×1536' };
const SETTINGS_KEY     = 'oyum_creation_settings';
const CREDITS_KEY      = 'oyum_credits';
const DEFAULT_CREDITS  = 25;
const VALID_STYLES     = ['Shyrdak'];
const DEFAULT_SETTINGS = { model: '1-OTM', style: 'Shyrdak', dimension: '1:1', genCount: 1, privateMode: false };

const CYRILLIC_RE = /[Ѐ-ӿ]/;

async function translateToEnglish(text) {
    try {
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=autodetect|en`;
        const res  = await fetch(url);
        const data = await res.json();
        if (data.responseStatus === 200 && data.responseData?.translatedText) {
            return data.responseData.translatedText;
        }
    } catch {}
    return text;
}

// icons
const IconClose    = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
const IconTop      = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><polyline points="18 15 12 9 6 15"/></svg>;
const IconDownload = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="8 17 12 21 16 17"/><line x1="12" y1="3" x2="12" y2="21"/></svg>;
const IconCopy     = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>;
const IconShare    = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>;
const IconIterate  = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>;
const Spinner      = () => (
    <svg className="spin-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <path d="M21 12a9 9 0 11-6.219-8.56"/>
    </svg>
);

// credits helpers

function readLocalCredits() {
    return Number(localStorage.getItem(CREDITS_KEY) ?? DEFAULT_CREDITS);
}

function writeLocalCredits(n) {
    localStorage.setItem(CREDITS_KEY, String(n));
}

async function fetchProfile(userId) {
    const { data } = await supabase
        .from('profiles')
        .select('credits, plan')
        .eq('id', userId)
        .single();
    return data ?? null;
}

async function decrementProfileCredits(userId, current) {
    const next = Math.max(0, current - 1);
    await supabase
        .from('profiles')
        .update({ credits: next })
        .eq('id', userId);
    return next;
}

export default function CreationPage({ onNavigate, onGoBack, initialPrompt = '', session, history, setHistory, onImageSaved }) {

    // validate style in case localstorage is stale
    const [settings, setSettings] = useState(() => {
        try {
            const saved = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
            if (!VALID_STYLES.includes(saved.style)) saved.style = 'Shyrdak';
            return saved;
        }
        catch { return DEFAULT_SETTINGS; }
    });

    const updateSetting = (key, val) =>
        setSettings((prev) => {
            const next = { ...prev, [key]: val };
            try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch {}
            return next;
        });

    // prompt
    const [prompt, setPrompt] = useState(initialPrompt);
    useEffect(() => { if (initialPrompt) setPrompt(initialPrompt); }, [initialPrompt]);

    // init credits from localstorage, sync from supabase if logged in
    const [credits, setCredits] = useState(readLocalCredits);
    const [profilePlan, setProfilePlan] = useState(null);

    useEffect(() => {
        if (!session?.user?.id) {
            writeLocalCredits(DEFAULT_CREDITS);
            setCredits(DEFAULT_CREDITS);
            setProfilePlan(null);
            return;
        }
        fetchProfile(session.user.id).then((profile) => {
            const newCredits = profile?.credits ?? DEFAULT_CREDITS;
            setCredits(newCredits);
            writeLocalCredits(newCredits);
            setProfilePlan(profile?.plan ?? null);
        });
    }, [session?.user?.id]);

    // selected image for viewer
    const [selectedItem, setSelectedItem] = useState(null);
    const [pendingDelete, setPendingDelete] = useState(null);

    // fetch available models
    const [availableModels, setAvailableModels] = useState([]);
    useEffect(() => {
        fetch(`${API_BASE}/models`)
            .then((r) => r.ok ? r.json() : null)
            .then((d) => { if (d?.models?.length) setAvailableModels(d.models); })
            .catch(() => {});
    }, []);

    const isPremium = ['premium', 'ultimate'].includes(
        profilePlan ?? session?.user?.user_metadata?.plan
    );

    useEffect(() => {
        if (!isPremium) {
            if (settings.privateMode)         updateSetting('privateMode', false);
            if (settings.dimension === '2:3') updateSetting('dimension', '1:1');
            if (settings.genCount === 2)      updateSetting('genCount', 1);
            if (availableModels.length && settings.model !== availableModels[0]) updateSetting('model', availableModels[0]);
        }
    }, [isPremium]);

    useEffect(() => {
        if (availableModels.length && !availableModels.includes(settings.model)) {
            updateSetting('model', availableModels[0]);
        }
    }, [availableModels]);

    // ui state
    const [generating,       setGenerating]       = useState(false);
    const [translating,      setTranslating]       = useState(false);
    const [translatedHint,   setTranslatedHint]   = useState('');
    const [genError,         setGenError]         = useState('');
    const [showNotice,       setShowNotice]       = useState(true);
    const [isPromptExpanded, setIsPromptExpanded] = useState(false);
    const textareaRef = useRef(null);

    // history is managed in App.jsx (cached across navigation)

    const pushHistory = (item) => {
        setHistory((prev) => [{ ...item, res: item.resolution }, ...prev]);
    };

    const removeItem = async (item) => {
        setHistory((prev) => prev.filter((h) => h.id !== item.id));
        setSelectedItem((prev) => (prev?.id === item.id ? null : prev));
        if (session?.user?.id) {
            await supabase.from('generations').delete().eq('id', item.id).eq('user_id', session.user.id);
        }
    };

    // close viewer on esc
    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') setSelectedItem(null); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // lock scroll when viewer is open
    useEffect(() => {
        document.body.style.overflow = selectedItem ? 'hidden' : '';
        return () => { document.body.style.overflow = ''; };
    }, [selectedItem]);

    const workspaceRef = useRef(null);

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current._singleLineH = textareaRef.current.scrollHeight;
        }
    }, []);

    const handlePromptInput = (e) => {
        const el = e.target;
        el.style.height = 'auto';
        const h = el.scrollHeight;
        el.style.height = `${h}px`;
        setIsPromptExpanded(h > (el._singleLineH ?? h));
    };

    // generate
    const handleGenerate = async (e) => {
        e?.preventDefault();
        const trimmed = prompt.trim();
        if (!trimmed || generating || translating) return;

        const count = isPremium ? settings.genCount : 1;

        if (credits < count) {
            setGenError('Not enough credits for this number of generations.');
            return;
        }

        setGenError('');
        setTranslatedHint('');

        let finalPrompt = trimmed;
        if (CYRILLIC_RE.test(trimmed)) {
            setTranslating(true);
            finalPrompt = await translateToEnglish(trimmed);
            setTranslating(false);
            if (finalPrompt !== trimmed) {
                setTranslatedHint(finalPrompt);
            }
        }

        setGenerating(true);

        let currentCredits = credits;

        try {
            for (let i = 0; i < count; i++) {
                const response = await fetch(`${API_BASE}/generate`, {
                    method : 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body   : JSON.stringify({
                        prompt: finalPrompt,
                        model : settings.model,
                    }),
                });

                if (!response.ok) {
                    let detail = `Server error ${response.status}`;
                    try { const j = await response.json(); detail = j.detail || detail; } catch {}
                    throw new Error(detail);
                }

                const data = await response.json();

                if (data.status === 'success' && data.image_url) {
                    const item = {
                        id        : Date.now() + i,
                        src       : data.image_url,
                        prompt    : trimmed,
                        tags      : [settings.style, settings.model, settings.privateMode ? 'Private' : 'Public'],
                        resolution: DIMENSION_LABEL[settings.dimension] ?? '1024×1024',
                        date      : new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
                        timestamp : Date.now() + i,
                    };
                    pushHistory(item);

                    if (session?.user?.id) {
                        const next = await decrementProfileCredits(session.user.id, currentCredits);
                        currentCredits = next;
                        setCredits(next);
                        writeLocalCredits(next);
                    } else {
                        currentCredits = Math.max(0, currentCredits - 1);
                        setCredits(currentCredits);
                        writeLocalCredits(currentCredits);
                    }

                    if (session?.user?.id) {
                        supabase.from('generations').insert({
                            user_id   : session.user.id,
                            prompt    : item.prompt,
                            tags      : item.tags,
                            resolution: item.resolution,
                            image_data: data.image_url,
                            is_private: settings.privateMode,
                        }).select('id').single().then(({ data: saved, error }) => {
                            if (error) { console.error('Supabase save failed:', error); return; }
                            if (saved?.id) {
                                const tempId = item.id;
                                setHistory((prev) => prev.map((h) => h.id === tempId ? { ...h, id: saved.id } : h));
                            }
                            onImageSaved?.();
                        });
                    } else {
                        onImageSaved?.();
                    }
                } else {
                    throw new Error('Unexpected response from server.');
                }
            }

            setPrompt('');
            setTranslatedHint('');

        } catch (err) {
            let msg = err.message;
            if (err instanceof TypeError && err.message === 'Failed to fetch') {
                msg = 'Cannot reach the backend. Make sure it is running: uvicorn main:app --reload';
            }
            setGenError(msg.replace(/\n/g, ' '));
        } finally {
            setGenerating(false);
            setTranslating(false);
        }
    };

    // group by date
    const grouped = history.reduce((acc, item) => {
        const key = item.date ?? 'Today';
        (acc[key] = acc[key] || []).push(item);
        return acc;
    }, {});

    // display name
    const displayName = session?.user?.user_metadata?.full_name
        || session?.user?.user_metadata?.name
        || session?.user?.email?.split('@')[0]
        || 'You';

    return (
        <div className="creation-page">

            {/* header */}
            <header className="cp-header">
                <div className="cp-header__left">
                    <button className="cp-header__back" type="button" onClick={onGoBack} aria-label="Back">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><polyline points="15 18 9 12 15 6"/></svg>
                    </button>
                    <span className="cp-header__logo">OYUM.AI</span>
                </div>

                <h1 className="cp-header__title">AI Creation</h1>

                <div className="cp-header__right">
                    <div className="cp-header__tokens"><IconToken /><span>{credits}</span></div>
                    <button className="cp-header__upgrade" type="button" onClick={() => onNavigate('pricing')}>
                        <IconGem /> Upgrade
                    </button>
                </div>
            </header>

            {/* body */}
            <div className="creation-body">

                <CreationSettingsPanel
                    settings={settings}
                    onChange={updateSetting}
                    availableModels={availableModels}
                    isPremium={isPremium}
                />

                <div className="creation-workspace" ref={workspaceRef}>

                    {/* prompt */}
                    <div className="cp-prompt-wrap">
                        <form className={`cp-prompt${isPromptExpanded ? ' is-expanded' : ''}`} onSubmit={handleGenerate}>
                            <div className="cp-prompt__top">
                                <button type="button" className="cp-prompt__icon" aria-label="Upload image">
                                    <IconUpload />
                                </button>
                                <textarea
                                    ref={textareaRef}
                                    rows={1}
                                    placeholder="Type a prompt..."
                                    value={prompt}
                                    onChange={(e) => { setPrompt(e.target.value); setTranslatedHint(''); }}
                                    onInput={handlePromptInput}
                                    aria-label="Type a prompt..."
                                    disabled={generating || translating}
                                />
                            </div>
                            <div className="cp-prompt__bottom">
                                <button
                                    type="submit"
                                    className="cp-prompt__generate"
                                    disabled={generating || translating || !prompt.trim()}
                                >
                                    {translating
                                        ? <><Spinner /> Translating…</>
                                        : generating
                                            ? <><Spinner /> Generating…</>
                                            : 'Generate'
                                    }
                                </button>
                            </div>
                        </form>
                        {translatedHint && (
                            <p className="cp-translated-hint">→ &quot;{translatedHint}&quot;</p>
                        )}
                    </div>

                    {/* error */}
                    {genError && (
                        <div className="cp-error">
                            <span className="cp-error__icon">⚠</span>
                            <span>{genError}</span>
                        </div>
                    )}

                    {/* notice */}
                    {showNotice && !isPremium && (
                        <div className="cp-notice">
                            <span className="cp-notice__text">Free plan — Upgrade for more tokens &amp; private generations.</span>
                            <button type="button" className="cp-notice__upgrade" onClick={() => onNavigate('pricing')}>
                                <IconGem /> Upgrade
                            </button>
                            <button type="button" className="cp-notice__close" aria-label="Dismiss" onClick={() => setShowNotice(false)}>
                                <IconClose />
                            </button>
                        </div>
                    )}

                    {/* generating */}
                    {generating && (
                        <div className="cp-generating">
                            <Spinner />
                            <span>Generating… this may take a minute while the model loads.</span>
                        </div>
                    )}

                    {/* history */}
                    {Object.keys(grouped).length > 0 && (
                        <div className="gen-history">
                            {Object.entries(grouped).map(([date, items]) => (
                                <div key={date} className="gen-history__group">
                                    <h2 className="gen-history__date">{date}</h2>
                                    {items.map((item) => (
                                        <div
                                            key={item.id}
                                            className="gen-card"
                                            onClick={() => setSelectedItem(item)}
                                            style={{ cursor: 'pointer' }}
                                        >
                                            <div className="gen-card__img">
                                                <img src={item.src} alt={item.prompt} />
                                            </div>
                                            <div className="gen-card__info">
                                                <p className="gen-card__prompt">{item.prompt}</p>
                                                <div className="gen-card__tags">
                                                    {item.tags.map((t) => <span key={t} className="gen-card__tag">{t}</span>)}
                                                </div>
                                                <span className="gen-card__res">{item.resolution}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ))}

                            <button type="button" className="gen-history__backtop" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                                <IconTop /> Back to top
                            </button>

                            <p className="gen-history__end">
                                That&apos;s a wrap! Time to generate more magic.
                            </p>
                        </div>
                    )}

                    {/* empty */}
                    {!generating && Object.keys(grouped).length === 0 && (
                        <div className="cp-empty">
                            <p>Your generations will appear here.</p>
                            <p>Type a prompt and click Generate.</p>
                        </div>
                    )}

                </div>
            </div>

            {/* image viewer */}
            {selectedItem && (
                <div
                    className="img-viewer"
                    onClick={(e) => { if (e.target === e.currentTarget) setSelectedItem(null); }}
                >
                    {/* thumbnails */}
                    <div className="img-viewer__thumbs">
                        {history.map((item) => (
                            <div
                                key={item.id}
                                className={`img-viewer__thumb ${selectedItem.id === item.id ? 'is-active' : ''}`}
                                onClick={() => setSelectedItem(item)}
                            >
                                <img src={item.src} alt="" />
                            </div>
                        ))}
                    </div>

                    {/* main image */}
                    <div className="img-viewer__center">
                        <button
                            className="img-viewer__close-btn"
                            onClick={() => setSelectedItem(null)}
                            aria-label="Close"
                        >
                            <IconClose />
                        </button>
                        <img src={selectedItem.src} alt={selectedItem.prompt} />
                    </div>

                    {/* info panel */}
                    <div className="img-viewer__panel">
                        <div className="img-viewer__meta">
                            <span className="img-viewer__date">{selectedItem.date}</span>
                            <span className="img-viewer__user">{displayName}</span>
                        </div>

                        <div className="img-viewer__prompt-block">
                            <div className="img-viewer__prompt-header">
                                <span className="img-viewer__section-label">Prompt</span>
                                <div className="img-viewer__prompt-actions">
                                    <button
                                        title="Copy prompt"
                                        onClick={() => navigator.clipboard.writeText(selectedItem.prompt)}
                                    >
                                        <IconCopy />
                                    </button>
                                    <button
                                        className="img-viewer__iterate"
                                        onClick={() => { setPrompt(selectedItem.prompt); setSelectedItem(null); }}
                                    >
                                        <IconIterate /> Iterate
                                    </button>
                                </div>
                            </div>
                            <p className="img-viewer__prompt-text">{selectedItem.prompt}</p>
                        </div>

                        <div className="img-viewer__tags-row">
                            {selectedItem.tags.map((t) => (
                                <span key={t} className="img-viewer__tag">{t}</span>
                            ))}
                            <span className="img-viewer__res">{selectedItem.resolution}</span>
                        </div>

                        <div className="img-viewer__bottom-actions">
                            <a
                                href={selectedItem.src}
                                download="oyum-pattern.png"
                                className="img-viewer__action-btn"
                                title="Download"
                            >
                                <IconDownload />
                            </a>
                            <button
                                className="img-viewer__action-btn"
                                title="Share (copy link)"
                                onClick={() => navigator.clipboard.writeText(selectedItem.src)}
                            >
                                <IconShare />
                            </button>
                            {isPremium && (
                                <button
                                    className="img-viewer__action-btn img-viewer__action-btn--danger"
                                    title="Remove"
                                    onClick={() => setPendingDelete(selectedItem)}
                                >
                                    <IconTrash />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

        <ConfirmModal
            open={pendingDelete !== null}
            title="Remove Image"
            message="Remove this generation? This cannot be undone."
            confirmLabel="Remove"
            confirmDanger
            onConfirm={() => { removeItem(pendingDelete); setPendingDelete(null); }}
            onCancel={() => setPendingDelete(null)}
        />

        </div>
    );
}
