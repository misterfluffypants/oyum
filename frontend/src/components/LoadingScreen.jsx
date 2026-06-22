import { useEffect, useRef } from 'react';
import gsap from 'gsap';

const CHARS = ['O', 'Y', 'U', 'M', '.', 'A', 'I'];

const styles = {
  overlay: { position:'fixed', inset:0, zIndex:9999, background:'#141414', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'28px', willChange:'transform' },
  text: { fontFamily:"'Righteous', sans-serif", fontSize:'clamp(3rem, 8vw, 5rem)', color:'#CFCFCF', letterSpacing:'0.12em', lineHeight:1, userSelect:'none' },
  char: { display:'inline-block', willChange:'transform, opacity' },
  lineTrack: { width:'180px', height:'1px', background:'rgba(207,207,207,0.12)', position:'relative', overflow:'hidden', opacity:0 },
  shimmer: { position:'absolute', inset:0, width:'40%', background:'linear-gradient(90deg, transparent 0%, #CFCFCF 50%, transparent 100%)', opacity:0 },
  lineFill: { position:'absolute', inset:0, background:'#CFCFCF', transformOrigin:'left center', transform:'scaleX(0)' },
};

export default function LoadingScreen({ isReady, onComplete, minMs = 1500 }) {
  const overlayRef   = useRef(null);
  const charRefs     = useRef([]);
  const lineTrackRef = useRef(null);
  const shimmerRef   = useRef(null);
  const lineFillRef  = useRef(null);
  const startTime    = useRef(Date.now());
  const exitFired    = useRef(false);
  const timeoutRef   = useRef(null);
  const loopTlRef    = useRef(null);
  const shimmerTlRef = useRef(null);

  useEffect(() => {
    gsap.fromTo(lineTrackRef.current, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power2.out' });

    const shimmerTl = gsap.timeline({ repeat: -1, repeatDelay: 0.3 });
    shimmerTlRef.current = shimmerTl;
    shimmerTl.fromTo(shimmerRef.current,
      { xPercent: -150, opacity: 0.8 },
      { xPercent: 250, opacity: 0.8, duration: 1.4, ease: 'power1.inOut' }
    );

    const loopTl = gsap.timeline({ repeat: -1, repeatDelay: 0.3 });
    loopTlRef.current = loopTl;
    loopTl
      .fromTo(charRefs.current, { opacity: 0, y: 30 }, { opacity: 1, y: 0, stagger: 0.08, duration: 0.5, ease: 'power2.out' })
      .to({}, { duration: 0.3 })
      .to(charRefs.current, { opacity: 0, y: -30, stagger: 0.05, duration: 0.4, ease: 'power2.in' });

    return () => { loopTl.kill(); shimmerTl.kill(); clearTimeout(timeoutRef.current); };
  }, []);

  useEffect(() => {
    if (!isReady || exitFired.current) return;
    const delay = Math.max(0, minMs - (Date.now() - startTime.current));
    timeoutRef.current = setTimeout(() => {
      if (exitFired.current) return;
      exitFired.current = true;
      if (loopTlRef.current)    loopTlRef.current.kill();
      if (shimmerTlRef.current) shimmerTlRef.current.kill();
      gsap.set(charRefs.current, { opacity: 1, y: 0 });
      gsap.set(shimmerRef.current, { opacity: 0 });
      gsap.timeline()
        .to(lineFillRef.current, { scaleX: 1, duration: 0.3, ease: 'power1.inOut' })
        .to(overlayRef.current,  { y: '-100%', duration: 0.6, ease: 'power2.inOut' }, '+=0.1')
        .call(onComplete);
    }, delay);
    return () => clearTimeout(timeoutRef.current);
  }, [isReady, onComplete, minMs]);

  return (
    <div ref={overlayRef} style={styles.overlay}>
      <div style={styles.text} aria-label="OYUM.AI">
        {CHARS.map((ch, i) => (
          <span
            key={i}
            ref={(el) => { charRefs.current[i] = el; }}
            style={styles.char}
          >
            {ch}
          </span>
        ))}
      </div>
      <div ref={lineTrackRef} style={styles.lineTrack}>
        <div ref={shimmerRef}  style={styles.shimmer} />
        <div ref={lineFillRef} style={styles.lineFill} />
      </div>
    </div>
  );
}
