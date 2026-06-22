import { useState, useRef, useCallback } from 'react';
import heroBg from '../assets/hero-bg-explore.png';
import { IconUpload } from '../assets/icons/IconUpload';

export default function ExploreHero({ onNavigate, isLoggedIn }) {
  const [prompt,    setPrompt]    = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const blurTimerRef = useRef(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    if (!isLoggedIn) { onNavigate('auth-gate'); return; }
    onNavigate('create', { prompt });
  };

  const handleFocus = () => {
    clearTimeout(blurTimerRef.current);
    setIsFocused(true);
  };

  const handleBlur = useCallback(() => {
    blurTimerRef.current = setTimeout(() => setIsFocused(false), 180);
  }, []);

  return (
      <section
          className="explore-hero"
          aria-label="Create with OYUM.AI"
          style={{
            backgroundImage: `linear-gradient(rgba(20,20,20,0.35), rgba(20,20,20,0.75)), url(${heroBg})`,
          }}
      >
        <div className="explore-hero__content">
          <h1>YOURS TO CREATE</h1>

          <form
              className={`explore-prompt ${isFocused ? 'is-focused' : ''}`}
              onSubmit={handleSubmit}
          >
            <div className="explore-prompt__input-row">
              <div className="explore-prompt__icon">
                <IconUpload />
              </div>
              <textarea
                  rows={1}
                  placeholder="Type a prompt..."
                  aria-label="Type a prompt..."
                  className="explore-prompt__input"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onInput={(e) => {
                    if (window.matchMedia('(max-width: 480px)').matches) {
                      e.target.style.height = '';
                      return;
                    }
                    e.target.style.height = 'auto';
                    e.target.style.height = `${e.target.scrollHeight}px`;
                  }}
                  onFocus={handleFocus}
                  onBlur={handleBlur}
              />
              <button type="submit" className="explore-prompt__btn explore-prompt__btn--inline" disabled={!prompt.trim()}>
                Generate
              </button>
            </div>

            <div className={`explore-prompt__footer ${isFocused ? 'is-visible' : ''}`}>
              <button
                  type="button"
                  className="explore-prompt__more"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => { setIsFocused(false); onNavigate('create'); }}
              >
                More options →
              </button>
              <button type="submit" className="explore-prompt__btn" disabled={!prompt.trim()}>
                Generate
              </button>
            </div>
          </form>
        </div>
      </section>
  );
}
