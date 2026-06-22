import { forwardRef, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import './PublicHeader.scss';

const MENU_ITEMS = [
    { id: 'home', label: 'Home' },
    { id: 'contact', label: 'Contact' },
    { id: 'news', label: 'News' },
];

const PublicHeader = forwardRef(function PublicHeader(
    { onNavigate, activePage, isLoggedIn = false },
    externalRef,
) {
    const ownRef    = useRef(null);
    const loginRef  = useRef(null);
    const [menuOpen, setMenuOpen] = useState(false);

    useEffect(() => {
        if (menuOpen) {
            document.body.style.overflow = 'hidden';
            window.__lenis?.stop();
        } else {
            document.body.style.overflow = '';
            window.__lenis?.start();
        }
        return () => { 
            document.body.style.overflow = ''; 
            window.__lenis?.start();
        };
    }, [menuOpen]);

    const setRef = (el) => {
        ownRef.current = el;
        if (typeof externalRef === 'function') externalRef(el);
        else if (externalRef) externalRef.current = el;
    };

    useEffect(() => {
        // clear any leftover Lenis transform that breaks position:fixed
        document.body.style.transform = '';
        document.body.style.willChange = '';
        document.documentElement.style.transform = '';

        const el = ownRef.current;
        if (!el) return;
        const onScroll = () => el.classList.toggle('scrolled', window.scrollY > 1);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    useEffect(() => {
        const btn = loginRef.current;
        if (!btn) return;
        const fill = btn.querySelector('.btn__bg');
        gsap.set(fill, { scaleY: 0, transformOrigin: 'bottom center' });

        const onEnter = () => gsap.to(fill, { scaleY: 1, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
        const onLeave = () => gsap.to(fill, { scaleY: 0, duration: 0.3, ease: 'power2.in',  overwrite: 'auto' });

        btn.addEventListener('mouseenter', onEnter);
        btn.addEventListener('mouseleave', onLeave);
        return () => {
            btn.removeEventListener('mouseenter', onEnter);
            btn.removeEventListener('mouseleave', onLeave);
            gsap.killTweensOf(fill);
        };
    }, []);

    const goTo = (target) => {
        setMenuOpen(false);
        onNavigate(target);
    };

    return (
        <nav className="pub-header" ref={setRef}>
            <button
                className="pub-header__logo"
                type="button"
                onClick={() => goTo('home')}
            >
                OYUM.AI
            </button>

            <div className="pub-header__links">
                {MENU_ITEMS.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        className={activePage === item.id ? 'is-active' : ''}
                        onClick={() => goTo(item.id)}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            <div className="pub-header__actions">
                <button
                    className="pub-header__tutorial"
                    type="button"
                    onClick={() => goTo('tutorial')}
                >
                    Tutorial
                </button>
                <button
                    ref={loginRef}
                    className="pub-header__login"
                    type="button"
                    onClick={() => window.open('/#' + (isLoggedIn ? 'explore' : 'auth-gate'), '_blank')}
                >
                    <span className="btn__bg" aria-hidden="true" />
                    <span className="btn__label">Log in</span>
                </button>
            </div>

            <button
                className={`pub-header__burger${menuOpen ? ' is-open' : ''}`}
                type="button"
                aria-label="Open menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
            >
                <span />
                <span />
            </button>

            <div className={`pub-header__mobile-menu${menuOpen ? ' is-open' : ''}`}>
                {MENU_ITEMS.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        className={activePage === item.id ? 'is-active' : ''}
                        onClick={() => goTo(item.id)}
                    >
                        {item.label}
                    </button>
                ))}
                <button type="button" onClick={() => goTo('tutorial')}>Tutorial</button>
                <button type="button" onClick={() => window.open('/' + (isLoggedIn ? 'explore' : 'auth-gate'), '_blank')}>
                    {isLoggedIn ? 'Open app' : 'Log in'}
                </button>
            </div>
        </nav>
    );
});

export default PublicHeader;
