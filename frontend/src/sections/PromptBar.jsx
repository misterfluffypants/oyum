import { useState, useEffect, useRef } from 'react';
import './PromptBar.scss';

const IconImage = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2"/>
        <circle cx="8.5" cy="8.5" r="1.5"/>
        <polyline points="21 15 16 10 5 21"/>
    </svg>
);

const IconChevron = () => (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <polyline points="6 9 12 15 18 9"/>
    </svg>
);

const IconSparkle = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z"/>
    </svg>
);

const IconLock = () => (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2"/>
        <path d="M7 11V7a5 5 0 0110 0v4"/>
    </svg>
);

const Spinner = () => (
    <svg className="pb-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <path d="M21 12a9 9 0 11-6.219-8.56"/>
    </svg>
);

export default function PromptBar({
    prompt,
    onPromptChange,
    onGenerate,
    isGenerating,
    isTranslating,
    settings,
    onSettingChange,
    availableModels = ['OTM-1'],
    isPremium = false,
    credits = 0,
}) {
    const [modelOpen, setModelOpen] = useState(false);
    const modelRef = useRef(null);
    const textareaRef = useRef(null);

    useEffect(() => {
        const handler = (e) => {
            if (modelRef.current && !modelRef.current.contains(e.target)) {
                setModelOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            onGenerate();
        }
    };

    const handleInput = (e) => {
        const el = e.target;
        el.style.height = 'auto';
        el.style.height = `${el.scrollHeight}px`;
    };

    const handleDimensionClick = () => {
        if (!isPremium) return;
        onSettingChange('dimension', settings.dimension === '1:1' ? '2:3' : '1:1');
    };

    const busy = isGenerating || isTranslating;
    const canGenerate = prompt.trim() && !busy && credits > 0;

    return (
        <div className="prompt-bar">
            <textarea
                ref={textareaRef}
                className="prompt-bar__input"
                placeholder="Type a prompt..."
                value={prompt}
                onChange={(e) => onPromptChange(e.target.value)}
                onKeyDown={handleKeyDown}
                onInput={handleInput}
                disabled={busy}
            />

            <div className="prompt-bar__footer">
                {/* Image mode badge */}
                <div className="prompt-bar__modes">
                    <span className="prompt-bar__mode-btn">
                        <IconImage /> Image
                    </span>
                </div>

                {/* Right-side controls */}
                <div className="prompt-bar__controls">

                    {/* Dimension chip */}
                    <button
                        type="button"
                        className={`prompt-chip ${!isPremium ? 'prompt-chip--locked' : ''}`}
                        onClick={handleDimensionClick}
                        title={!isPremium ? 'Upgrade to change dimensions' : 'Toggle dimension'}
                    >
                        {!isPremium && <IconLock />}
                        {settings.dimension}
                    </button>

                    {/* Style chip – static */}
                    <div className="prompt-chip prompt-chip--static">
                        {settings.style}
                    </div>

                    {/* Model chip with dropdown */}
                    <div
                        ref={modelRef}
                        className={`prompt-chip prompt-chip--model ${modelOpen ? 'is-open' : ''}`}
                        onClick={() => setModelOpen((v) => !v)}
                    >
                        <span>{settings.model}</span>
                        <IconChevron />

                        {modelOpen && (
                            <div className="prompt-chip__dropdown">
                                {availableModels.map((m) => (
                                    <button
                                        key={m}
                                        type="button"
                                        className={settings.model === m ? 'is-active' : ''}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onSettingChange('model', m);
                                            setModelOpen(false);
                                        }}
                                    >
                                        {m}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Sparkle / enhance (stub) */}
                    <button type="button" className="prompt-bar__enhance" aria-label="Enhance prompt">
                        <IconSparkle />
                    </button>

                    {/* Generate */}
                    <button
                        type="button"
                        className="prompt-bar__generate"
                        onClick={onGenerate}
                        disabled={!canGenerate}
                    >
                        {isTranslating
                            ? <><Spinner /> Translating…</>
                            : isGenerating
                                ? <><Spinner /> Generating…</>
                                : 'Generate'
                        }
                    </button>
                </div>
            </div>
        </div>
    );
}
