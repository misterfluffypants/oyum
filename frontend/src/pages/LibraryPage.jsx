import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { supabase } from '../supabaseClient';
import ConfirmModal from '../components/ConfirmModal';
import './LibraryPage.scss';

const HISTORY_KEY = 'oyum_generation_history';

const SearchIcon   = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>;
const ChevronIcon  = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="6 9 12 15 18 9"/></svg>;
const DiamondIcon  = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5"/></svg>;
const DownloadIcon = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="8 17 12 21 16 17"/><line x1="12" y1="3" x2="12" y2="21"/></svg>;
const TrashIcon    = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>;
const LockIcon     = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>;
const GridIcon     = () => <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>;
const CloseIcon    = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
const CopyIcon     = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>;
const IterateIcon  = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>;

export default function LibraryPage({ onNavigate, session, allImages, loading, setAllImages }) {
    const [selectMode,      setSelectMode]      = useState(false);
    const [selected,        setSelected]        = useState(new Set());
    const [zoom,            setZoom]            = useState(3);
    const [search,          setSearch]          = useState('');
    const [modelFilter,      setModelFilter]      = useState(null);
    const [modelOpen,        setModelOpen]        = useState(false);
    const [showRemoveModal,  setShowRemoveModal]  = useState(false);
    const [pendingDeleteItem, setPendingDeleteItem] = useState(null);
    const [viewerItem,       setViewerItem]       = useState(null);
    const [profilePlan,      setProfilePlan]      = useState(null);

    const modelRef = useRef(null);

    useEffect(() => {
        const handler = (e) => {
            if (modelRef.current && !modelRef.current.contains(e.target)) setModelOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    useEffect(() => {
        if (!session?.user?.id) return;
        supabase
            .from('profiles')
            .select('plan')
            .eq('id', session.user.id)
            .single()
            .then(({ data }) => { if (data?.plan) setProfilePlan(data.plan); });
    }, [session?.user?.id]);

    const isPremium = ['premium', 'ultimate'].includes(
        profilePlan ?? session?.user?.user_metadata?.plan
    );

    const displayName = session?.user?.user_metadata?.full_name
        || session?.user?.user_metadata?.name
        || session?.user?.email?.split('@')[0]
        || 'You';

    const modelOptions = useMemo(() => {
        const set = new Set(allImages.map((img) => img.model).filter(Boolean));
        return [...set];
    }, [allImages]);

    const filtered = useMemo(() => {
        let result = allImages;
        if (search.trim())  result = result.filter((img) => img.prompt?.toLowerCase().includes(search.toLowerCase()));
        if (modelFilter)    result = result.filter((img) => img.model === modelFilter);
        return result;
    }, [allImages, search, modelFilter]);

    const toggleSelect = () => { setSelectMode((v) => !v); setSelected(new Set()); };
    const toggleCard   = (id) => {
        if (!selectMode) return;
        setSelected((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
    };

    const handleDownload = useCallback(() => {
        allImages.filter((img) => selected.has(img.id)).forEach((img) => {
            const a = document.createElement('a');
            a.href     = img.src;
            a.download = `oyum-pattern-${img.id}.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        });
    }, [allImages, selected]);

    const doRemove = useCallback(async () => {
        const ids = [...selected];
        const next = allImages.filter((img) => !selected.has(img.id));

        if (session?.user?.id) {
            await supabase.from('generations').delete().in('id', ids);
        }
        try {
            const raw = localStorage.getItem(HISTORY_KEY);
            const history = raw ? JSON.parse(raw) : [];
            const pruned  = history.filter((item) => !selected.has(item.id));
            localStorage.setItem(HISTORY_KEY, JSON.stringify(pruned));
        } catch {}

        setAllImages(next);
        setSelected(new Set());
        setShowRemoveModal(false);
        if (next.length === 0) setSelectMode(false);
    }, [allImages, selected, session]);

    // single-item delete used from the fullscreen viewer
    const doRemoveItem = useCallback(async (item) => {
        setAllImages((prev) => prev.filter((img) => img.id !== item.id));
        if (session?.user?.id) {
            await supabase.from('generations').delete().eq('id', item.id);
        }
        try {
            const raw = localStorage.getItem(HISTORY_KEY);
            const history = raw ? JSON.parse(raw) : [];
            localStorage.setItem(HISTORY_KEY, JSON.stringify(history.filter((h) => h.id !== item.id)));
        } catch {}
    }, [session]);

    useEffect(() => {
        document.body.style.overflow = viewerItem ? 'hidden' : '';
        return () => { document.body.style.overflow = ''; };
    }, [viewerItem]);

    const cols = Math.max(2, Math.min(5, zoom));

    // loading
    if (loading) {
        return (
            <div className="library-page">
                <div className="lib-title-row"><h1>Library</h1></div>
                <div className="lib-empty">
                    <p style={{ color: 'rgba(207,207,207,0.45)', fontFamily: 'var(--font-main)' }}>Loading…</p>
                </div>
            </div>
        );
    }

    // main render
    return (
        <div className="library-page">
            <div className="lib-title-row"><h1>Library</h1></div>

            {/* toolbar */}
            <div className="lib-toolbar">
                <div className="lib-toolbar__left">
                    <label className="lib-search">
                        <SearchIcon />
                        <input
                            type="search"
                            placeholder="Search gallery"
                            aria-label="Search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </label>
                    <button className="lib-btn lib-btn--ghost" type="button">Search</button>
                    <div ref={modelRef} className="lib-model-dd">
                        <button
                            className={`lib-btn lib-btn--purple${modelFilter ? ' lib-btn--active-filter' : ''}`}
                            type="button"
                            onClick={() => setModelOpen((v) => !v)}
                        >
                            {modelFilter ?? 'All models'} <ChevronIcon />
                        </button>
                        {modelOpen && (
                            <div className="lib-model-dd__menu">
                                <button
                                    className={`lib-model-dd__item${!modelFilter ? ' is-active' : ''}`}
                                    type="button"
                                    onClick={() => { setModelFilter(null); setModelOpen(false); }}
                                >
                                    All models
                                </button>
                                {modelOptions.map((m) => (
                                    <button
                                        key={m}
                                        className={`lib-model-dd__item${modelFilter === m ? ' is-active' : ''}`}
                                        type="button"
                                        onClick={() => { setModelFilter(m); setModelOpen(false); }}
                                    >
                                        {m}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="lib-toolbar__right">
                    <label className={`lib-select-toggle ${selectMode ? 'is-active' : ''}`}>
                        <span className="lib-select-toggle__box">
                            {selectMode && <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><polyline points="1.5,6 4.5,9 10.5,3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                        </span>
                        <input type="checkbox" checked={selectMode} onChange={toggleSelect} aria-label="Select mode" />
                        Select
                    </label>
                    <div className="lib-zoom">
                        <span>−</span>
                        <input type="range" min="2" max="5" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" />
                        <span>+</span>
                    </div>
                </div>
            </div>

            {/* action bar */}
            <div className={`lib-action-bar ${selectMode ? 'is-visible' : ''}`}>
                <span className="lib-action-bar__count">
                    {selected.size === 0 ? 'No images selected' : `${selected.size} selected`}
                </span>
                <div className="lib-action-bar__btns">
                    {!isPremium && (
                        <button className="lib-action lib-action--green" type="button" onClick={() => onNavigate('pricing')}>
                            <DiamondIcon /> <span className="lib-action__label">Upgrade</span>
                        </button>
                    )}
                    <button
                        className="lib-action lib-action--ghost"
                        type="button"
                        onClick={handleDownload}
                        disabled={!isPremium || selected.size === 0}
                        title={!isPremium ? 'Upgrade to Premium to download' : undefined}
                    >
                        {!isPremium && <LockIcon />} <DownloadIcon /> <span className="lib-action__label">Download</span>
                    </button>
                    <button
                        className="lib-action lib-action--red"
                        type="button"
                        onClick={() => setShowRemoveModal(true)}
                        disabled={!isPremium || selected.size === 0}
                        title={!isPremium ? 'Upgrade to Premium to remove' : undefined}
                    >
                        {!isPremium && <LockIcon />} <TrashIcon /> <span className="lib-action__label">Remove</span>
                    </button>
                    <button className="lib-action lib-action--ghost" type="button" onClick={toggleSelect}>
                        <CloseIcon /> <span className="lib-action__label">Exit select</span>
                    </button>
                </div>
            </div>

            {/* grid or empty */}
            {filtered.length === 0 ? (
                <div className="lib-empty">
                    {allImages.length === 0 ? (
                        <>
                            <div className="lib-empty__icon"><GridIcon /></div>
                            <h2>Your gallery is empty</h2>
                            <p>Generate some patterns to get started!</p>
                        </>
                    ) : (
                        <>
                            <h2>No results found</h2>
                            <p>No patterns match the selected filter{search.trim() ? ` and "${search}"` : ''}.</p>
                        </>
                    )}
                </div>
            ) : (
                <div className="lib-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
                    {filtered.map((item) => {
                        const isSelected = selected.has(item.id);
                        return (
                            <div
                                key={item.id}
                                className={`lib-card ${selectMode ? 'lib-card--selectable' : ''} ${isSelected ? 'lib-card--selected' : ''}`}
                                onClick={() => selectMode ? toggleCard(item.id) : setViewerItem(item)}
                            >
                                <img src={item.src} alt={item.prompt} />
                                {selectMode && (
                                    <div className="lib-card__select-btn">
                                        {isSelected
                                            ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><polyline points="4 12 9 17 20 6" stroke="white" strokeWidth="2.5" strokeLinecap="round"/></svg>
                                            : <span>+</span>
                                        }
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {viewerItem && (
                <div className="lib-viewer">
                    {/* left: thumbnails */}
                    <div className="lib-viewer__thumbs">
                        {allImages.map((item) => (
                            <div
                                key={item.id}
                                className={`lib-viewer__thumb ${viewerItem.id === item.id ? 'is-active' : ''}`}
                                onClick={() => setViewerItem(item)}
                            >
                                <img src={item.src} alt="" />
                            </div>
                        ))}
                    </div>

                    {/* center: main image */}
                    <div
                        className="lib-viewer__center"
                        onClick={(e) => { if (e.target === e.currentTarget) setViewerItem(null); }}
                    >
                        <button className="lib-viewer__close-btn" onClick={() => setViewerItem(null)} aria-label="Close">
                            <CloseIcon />
                        </button>
                        <img src={viewerItem.src} alt={viewerItem.prompt} />
                    </div>

                    {/* right: info panel */}
                    <div className="lib-viewer__panel">
                        <div className="lib-viewer__meta">
                            {viewerItem.date && <span className="lib-viewer__date">{viewerItem.date}</span>}
                            <span className="lib-viewer__user">{displayName}</span>
                        </div>

                        <div className="lib-viewer__prompt-block">
                            <div className="lib-viewer__prompt-header">
                                <span className="lib-viewer__section-label">Prompt</span>
                                <div className="lib-viewer__prompt-actions">
                                    <button title="Copy prompt" onClick={() => navigator.clipboard.writeText(viewerItem.prompt)}>
                                        <CopyIcon />
                                    </button>
                                    <button
                                        className="lib-viewer__iterate"
                                        onClick={() => { setViewerItem(null); onNavigate('create', { prompt: viewerItem.prompt }); }}
                                    >
                                        <IterateIcon /> Iterate
                                    </button>
                                </div>
                            </div>
                            <p className="lib-viewer__prompt-text">{viewerItem.prompt}</p>
                        </div>

                        <div className="lib-viewer__tags-row">
                            {(viewerItem.tags ?? []).map((t) => (
                                <span key={t} className="lib-viewer__tag">{t}</span>
                            ))}
                            {viewerItem.res && <span className="lib-viewer__res">{viewerItem.res}</span>}
                        </div>

                        <div className="lib-viewer__bottom-actions">
                            <a
                                href={viewerItem.src}
                                download="oyum-pattern.png"
                                className="lib-viewer__action-btn"
                                title="Download"
                            >
                                <DownloadIcon />
                            </a>
                            {isPremium && (
                                <button
                                    className="lib-viewer__action-btn lib-viewer__action-btn--danger"
                                    title="Remove"
                                    onClick={() => setPendingDeleteItem(viewerItem)}
                                >
                                    <TrashIcon />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <ConfirmModal
                open={showRemoveModal}
                title="Remove Images"
                message={`Remove ${selected.size} items from your library. This cannot be undone.`}
                confirmLabel="Remove"
                confirmDanger
                onConfirm={doRemove}
                onCancel={() => setShowRemoveModal(false)}
            />

            <ConfirmModal
                open={pendingDeleteItem !== null}
                title="Remove Image"
                message="Remove this generation? This cannot be undone."
                confirmLabel="Remove"
                confirmDanger
                onConfirm={() => { doRemoveItem(pendingDeleteItem); setViewerItem(null); setPendingDeleteItem(null); }}
                onCancel={() => setPendingDeleteItem(null)}
            />
        </div>
    );
}
