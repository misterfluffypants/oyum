import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { supabase } from '../supabaseClient';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import './HomePage.scss';

gsap.registerPlugin(ScrollTrigger);

// image imports
import heroBg    from '../assets/hero-bg.png';
import ornament1 from '../assets/ornament-1.png';
import ornament2 from '../assets/ornament-2.png';
import ornament3 from '../assets/ornament-3.png';
import ornament4 from '../assets/ornament-4.png';
import ornament5 from '../assets/ornament-5.png';
import ornament6 from '../assets/ornament-6.png';
import ornament7 from '../assets/ornament-7.png';

// bigger = slower
const SIZES  = [260, 230, 180, 200, 310, 210, 240, 275];
const _sMin  = Math.min(...SIZES);
const _sMax  = Math.max(...SIZES);
const SPEEDS = SIZES.map((s) => 2.5 + ((s - _sMin) / (_sMax - _sMin)) * 6.0);

const FEATURES = [
  {
    title: 'Generate patterns without limits',
    body:  'Describe a Shyrdak ornament in plain text and OYUM.AI turns your words into a symmetrical pattern. Swap models, adjust prompts, and explore new directions in seconds. Every result saves automatically to your personal library.',
    img:   ornament1,
  },
  {
    title: 'Control symmetry with precision',
    body:  'Choose your mode: mirror, rotational, diagonal, or central. Every generated pattern follows the geometric rules of authentic Kyrgyz felt-craft, so your output looks deliberate rather than accidental.',
    img:   ornament2,
  },
  {
    title: 'Refine without starting over',
    body:  'Adjust a prompt, switch a symmetry mode, or change the model. OYUM.AI keeps your full generation history — you iterate from a finished result instead of rebuilding from scratch each time.',
    img:   ornament3,
  },
  {
    title: 'Export at any scale',
    body:  'Download patterns at full print resolution for fabric, ceramics, packaging, or digital use. Every file leaves OYUM.AI production-ready — from an A4 print sheet to a seamless repeating tile.',
    img:   ornament4,
  },
];

const TABS = ['Designers', 'Crafters', 'Educators', 'Marketers', 'Sellers', 'Developers'];

const TAB_DESCRIPTIONS = {
  Designers:  'Build ornaments for branding, packaging, and textiles directly in your browser. Describe the style, pick a symmetry mode, and get a production file without manual tracing.',
  Crafters:   'Sketch a pattern idea in words and see it as a Shyrdak geometry in seconds. Print directly on felt, fabric, or ceramics.',
  Educators:  'Run classroom projects where every student generates their own ornament collection in one session. No software to install, no design skills required.',
  Marketers:  'Source unique Shyrdak visuals for campaigns, social posts, and brand materials without a dedicated designer or stock library.',
  Sellers:    'Generate a distinct ornament for every product listing and order. Scale your catalog without scaling your team.',
  Developers: 'Integrate OYUM.AI into your own products via the REST API. Pass a prompt, get a pattern image — plain JSON in and out.',
};

const TUTORIALS = [
  'Getting Started With OYUM.AI',
  'How to Write Shyrdak Prompts',
  'Symmetry Modes Explained',
  'Exporting Patterns for Print',
  'Building a Pattern Library',
  'Connecting via the API',
];

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function HomePage({ onNavigate, isLoggedIn = false, preloadedImages }) {
  const [srcs, setSrcs] = useState(() => [
    ornament1, ornament2, ornament3, ornament4,
    ornament5, ornament6, ornament7, ornament7,  // hero slots 0-7
    ornament7,                                    // feature slot 8
  ]);

  const [gridItems, setGridItems] = useState([]);

  useEffect(() => {
    if (preloadedImages === null) return; // still loading

    if (preloadedImages.length > 0) {
      const pool = shuffle([...preloadedImages]);
      setSrcs((prev) => {
        const next = [...prev];
        pool.slice(0, 9).forEach((row, i) => { next[i] = row.image_data; });
        return next;
      });
      setGridItems(pool.slice(0, 9));
      return;
    }

    // preloadedImages = [] (RLS blocked or empty DB) — fallback fetch
    supabase
      .from('generations')
      .select('id, image_data')
      .eq('is_private', false)
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data }) => {
        if (!data?.length) return;
        const pool = shuffle([...data]);
        setSrcs((prev) => {
          const next = [...prev];
          pool.slice(0, 9).forEach((row, i) => { next[i] = row.image_data; });
          return next;
        });
        setGridItems(pool.slice(0, 9));
      });
  }, [preloadedImages]);

  const [activeTab, setActiveTab] = useState('Designers');

  const navRef      = useRef(null);
  const wrapperRef  = useRef(null);
  const heroBgRef  = useRef(null);
  const scRefs     = useRef([]);
  const btnRefs    = useRef([]);
  const setScRef   = (el, i) => { scRefs.current[i] = el; };

  // store vectors per ornament in ref
  const vectorsRef    = useRef([]);
  const repeatsRef    = useRef([]);
  const phaseBFiredRef  = useRef(false);
  const sparkTweensRef  = useRef([]);
  const sparkTlsRef     = useRef([]);   // one active timeline per ornament index

  // measure ornament positions
  const measure = () => {
    const wrapper = wrapperRef.current;
    const items   = scRefs.current.filter(Boolean);
    if (!wrapper || items.length === 0) return;

    const wRect = wrapper.getBoundingClientRect();
    const cx    = wRect.width  / 2;
    const cy    = wRect.height / 2;

    vectorsRef.current = items.map((el) => {
      const r    = el.getBoundingClientRect();
      const elCx = r.left - wRect.left + r.width  / 2;
      const elCy = r.top  - wRect.top  + r.height / 2;
      return {
        x: cx - elCx,  // vector to center
        y: cy - elCy,
      };
    });

    // repeat count based on speed
    const baseRepeats = 3;
    const maxSpeed = Math.max(...SPEEDS);
    repeatsRef.current = SPEEDS.map((s) => baseRepeats * (maxSpeed / s));
  };

  useEffect(() => {
    phaseBFiredRef.current = false;
    sparkTweensRef.current = [];

    gsap.ticker.lagSmoothing(0);

    // nav glass on scroll
    ScrollTrigger.create({
      start      : 'top -1',
      onEnter    : () => navRef.current?.classList.add('scrolled'),
      onLeaveBack: () => navRef.current?.classList.remove('scrolled'),
    });

    const wrapper = wrapperRef.current;
    const items   = scRefs.current.filter(Boolean);

    // step 1: measure positions before any transform
    const wRect = wrapper.getBoundingClientRect();
    const cx    = wRect.width  / 2;
    const cy    = wRect.height / 2;

    const flyVectors = items.map((el) => {
      const r    = el.getBoundingClientRect();
      const elCx = r.left - wRect.left + r.width  / 2;
      const elCy = r.top  - wRect.top  + r.height / 2;
      return { x: cx - elCx, y: cy - elCy };
    });

    // recursive spark animation - seamless loop via GSAP timeline (indexed by ornament)
    const runSpark = (el, fv, speed, i) => {
      if (!phaseBFiredRef.current) return;
      const tl = gsap.timeline({ onComplete: () => runSpark(el, fv, speed, i) });
      tl.set(el, { x: fv.x, y: fv.y, scale: 0.15, opacity: 0 });
      tl.to(el, { x: 0, y: 0, scale: 1, opacity: 1, ease: 'power2.out', duration: speed * 0.55 });
      tl.to(el, { x: -fv.x * 2.2, y: -fv.y * 2.2, scale: 0.3, opacity: 0, ease: 'power2.in', duration: speed * 0.45 });
      sparkTlsRef.current[i] = tl;   // overwrite with the new active timeline
    };

    const stopSparks = (fade = false) => {
      phaseBFiredRef.current = false;
      sparkTweensRef.current.forEach((t) => t.kill());   // kill delayedCalls
      sparkTweensRef.current = [];
      sparkTlsRef.current.forEach((tl) => tl?.kill());   // kill active timelines
      sparkTlsRef.current = [];
      items.forEach((el) => {
        gsap.killTweensOf(el);
        if (fade) gsap.to(el,  { opacity: 0, duration: 0.5, ease: 'power1.in' });
        else      gsap.set(el, { opacity: 0, x: 0, y: 0, scale: 1 });
      });
    };

    // step 2: pinned timeline
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger      : wrapper,
        pin          : true,
        anticipatePin: 1,
        start        : 'top top',
        end          : '+=280%',
        scrub        : 1.8,
        onUpdate: (self) => {
          const PHASE_A_END = 5;
          const TL_TOTAL    = PHASE_A_END + Math.max(...SPEEDS);
          const threshold   = PHASE_A_END / TL_TOTAL;

          if (self.progress >= threshold) {
            if (!phaseBFiredRef.current) {
              phaseBFiredRef.current = true;
              items.forEach((el, i) => {
                const dc = gsap.delayedCall(i * 0.5, () => runSpark(el, flyVectors[i], SPEEDS[i], i));
                sparkTweensRef.current.push(dc);
              });
            }
          } else if (phaseBFiredRef.current) {
            stopSparks(false);
          }
        },
        onLeave    : () => stopSparks(true),
        onEnterBack: () => { /* handled by onUpdate */ },
      },
    });

    // phase a: bg animation
    tl.to(heroBgRef.current, {
      scale   : 1.38,
      rotation: 7,
      opacity : 0,
      ease    : 'power1.inOut',
      duration: 5,
    }, 0);

    tl.to({}, { duration: Math.max(...SPEEDS) }, 5);

    return () => {
      ScrollTrigger.getAll().forEach((t) => t.kill());
      sparkTweensRef.current.forEach((t) => t.kill());
      sparkTlsRef.current.forEach((tl) => tl?.kill());
      items.forEach((el) => gsap.killTweensOf(el));
      sparkTweensRef.current = [];
      sparkTlsRef.current = [];
    };
  }, []);

  // sweep-fill hover for all homepage buttons
  useEffect(() => {
    const buttons = btnRefs.current.filter(Boolean);

    const cleanups = buttons.map((btn) => {
      const fill = btn.querySelector('.btn__bg');
      gsap.set(fill, { scaleY: 0, transformOrigin: 'bottom center' });

      const onEnter = () => {
        gsap.to(fill, {
          scaleY   : 1,
          duration : 0.4,
          ease     : 'power2.out',
          overwrite: 'auto',
        });
      };

      const onLeave = () => {
        gsap.to(fill, {
          scaleY   : 0,
          duration : 0.3,
          ease     : 'power2.in',
          overwrite: 'auto',
        });
      };

      btn.addEventListener('mouseenter', onEnter);
      btn.addEventListener('mouseleave', onLeave);
      return () => {
        btn.removeEventListener('mouseenter', onEnter);
        btn.removeEventListener('mouseleave', onLeave);
        gsap.killTweensOf(fill);
      };
    });

    return () => cleanups.forEach((fn) => fn());
  }, []);

  return (
      <div className="home-page">
        <PublicHeader
            ref={navRef}
            onNavigate={onNavigate}
            activePage="home"
            isLoggedIn={isLoggedIn}
        />

        <section className="hero-scatter" ref={wrapperRef}>
          <img
              className="hs-bg"
              ref={heroBgRef}
              src={heroBg}
              alt=""
              aria-hidden="true"
          />

          {/* ornaments */}
          <img ref={(el) => setScRef(el, 0)} className="sc sc--1" src={srcs[0]} alt="" />
          <img ref={(el) => setScRef(el, 1)} className="sc sc--2" src={srcs[1]} alt="" />
          <img ref={(el) => setScRef(el, 2)} className="sc sc--3" src={srcs[2]} alt="" />
          <img ref={(el) => setScRef(el, 3)} className="sc sc--4" src={srcs[3]} alt="" />
          <img ref={(el) => setScRef(el, 4)} className="sc sc--5" src={srcs[4]} alt="" />
          <img ref={(el) => setScRef(el, 5)} className="sc sc--6" src={srcs[5]} alt="" />
          <img ref={(el) => setScRef(el, 6)} className="sc sc--7" src={srcs[6]} alt="" />
          <img ref={(el) => setScRef(el, 7)} className="sc sc--8" src={srcs[7]} alt="" />

          <div className="hs-center">
            <h1>
              <span>The pattern-first</span><br />
              <span>Generative AI platform for Shyrdak</span>
            </h1>
            <div className="hs-btn-group">
              <button ref={(el) => { btnRefs.current[0] = el; }} className="btn-outline" onClick={() => window.open('/#explore', '_blank')}>
                <span className="btn__bg" aria-hidden="true" />
                <span className="btn__label">START NOW</span>
              </button>
              <button ref={(el) => { btnRefs.current[1] = el; }} className="btn-outline btn-outline--ghost" onClick={() => onNavigate('tutorial')}>
                <span className="btn__bg" aria-hidden="true" />
                <span className="btn__label">Tutorial</span>
              </button>
            </div>
          </div>
        </section>

        {FEATURES.map(({ title, body, img }, i) => (
          <section key={title} className={`feature${i % 2 === 1 ? ' feature--reverse' : ''}`}>
            <div className="feature__text">
              <h2>{title}</h2>
              <p>{body}</p>
            </div>
            <div className="feature__image">
              <img src={img} alt={title} />
            </div>
          </section>
        ))}

        <section className="feature">
          <div className="feature__text">
            <h2>
              <span>CREATE AUTHENTIC KYRGYZ</span><br />
              <span>PATTERNS WITH AI</span>
            </h2>
            <p>Generate traditional Kyrgyz ornaments and patterns powered by our custom AI model trained on authentic Shyrdak designs.</p>
            <button ref={(el) => { btnRefs.current[2] = el; }} className="btn-outline" onClick={() => window.open('/#explore', '_blank')}>
              <span className="btn__bg" aria-hidden="true" />
              <span className="btn__label">Start generating</span>
            </button>
          </div>
          <div className="feature__image">
            <img src={srcs[8]} alt="Authentic Kyrgyz pattern" />
          </div>
        </section>

        <section className="audience-section">
          <div className="audience-section__header">
            <h2 className="audience-section__headline">
              BUILT FOR
              <span className="audience-section__icon" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 393 440" fill="currentColor" style={{ height: '0.85em', width: 'auto' }}>
                  <path d="M261.647 301.517C192.447 368.317 238.147 421.017 269.647 439.017H127.148L157.648 390.516C176.448 318.916 118.815 301.35 87.6484 301.517C50.8484 326.717 78.9799 363.35 97.6457 378.516C94.4434 417.716 53.3114 410.516 33.1457 402.016C-14.8543 344.416 0.478991 287.016 14.1457 265.516C66.1457 196.716 134.146 227.516 161.646 251.516L180.646 241.516C187.847 187.916 128.313 161.849 97.6457 155.516C98.8457 111.916 153.479 110.016 180.646 114.516C162.246 27.7156 191.313 2.34896 208.146 0.515625C254.146 26.1156 246.979 91.1822 237.646 120.515C308.046 94.1155 327.313 140.849 328.146 167.515C238.946 169.115 230.646 211.849 237.646 233.016C385.246 198.616 399.813 306.016 388.646 364.017C309.446 448.817 293.313 399.35 295.146 364.017C345.946 307.617 293.98 298.85 261.647 301.517Z" />
                </svg>
              </span>
              MAKERS
            </h2>
          </div>
          <div className="audience-section__tabs">
            {TABS.map((tab) => (
              <button
                key={tab}
                className={`audience-section__tab${activeTab === tab ? ' audience-section__tab--active' : ''}`}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            ))}
          </div>
          <p className="audience-section__desc">{TAB_DESCRIPTIONS[activeTab]}</p>
          <div className="audience-section__grid">
            {gridItems.map((item) => (
              <div key={item.id} className="audience-section__card">
                <img src={item.image_data} alt="" aria-hidden="true" />
              </div>
            ))}
          </div>
        </section>

        <section className="tutorials-section">
          <h2>Get started with OYUM.AI</h2>
          <p>New to OYUM.AI? Start with these short guides.</p>
          <div className="tutorials-section__grid">
            {TUTORIALS.map((title, i) => (
              <div key={title} className="tutorials-section__card" onClick={() => onNavigate('tutorial')}>
                <span className="tutorials-section__num">{String(i + 1).padStart(2, '0')}</span>
                <span className="tutorials-section__title">{title}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="cta">
          <h2>Built for artisans, designers, and cultural preservationists</h2>
          <p>Authentic Kyrgyz ornament generation, built on open‑source AI and centuries of design heritage.</p>
          <button ref={(el) => { btnRefs.current[3] = el; }} className="btn-pill" onClick={() => window.open('/#explore', '_blank')}>
            <span className="btn__bg" aria-hidden="true" />
            <span className="btn__label">Start generating</span>
          </button>
        </section>

        <PublicFooter />
      </div>
  );
}
