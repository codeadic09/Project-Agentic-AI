import { Fragment, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(ScrollTrigger, CustomEase);

const LINE_1_WORDS = ['Machines', 'are', 'learning', 'to', 'see.'] as const;

const LINE_2_WORDS = [
  { text: 'Ideas', accent: false },
  { text: 'are', accent: false },
  { text: 'becoming', accent: false },
  { text: 'reality.', accent: true },
] as const;

const LINE_3_WORDS = [
  { text: 'Welcome', accent: false },
  { text: 'to', accent: false },
  { text: 'the', accent: false },
  { text: 'Agentic', accent: true },
  { text: 'World.', accent: true },
] as const;

export function Hero() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const heroBlockRef = useRef<HTMLDivElement | null>(null);
  const heroParallaxRef = useRef<HTMLDivElement | null>(null);

  const line1EyebrowRef = useRef<HTMLSpanElement | null>(null);
  const line1HeadlineRef = useRef<HTMLHeadingElement | null>(null);

  const line2EyebrowRef = useRef<HTMLSpanElement | null>(null);
  const line2HeadlineRef = useRef<HTMLHeadingElement | null>(null);

  const line3WrapRef = useRef<HTMLDivElement | null>(null);
  const line3EyebrowRef = useRef<HTMLSpanElement | null>(null);
  const activePathRef = useRef<SVGPathElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    CustomEase.create('cinemaReveal', 'M0,0 C0.16,1 0.3,1 1,1');

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      let cleanupPointer: (() => void) | null = null;
      let isHeroParallaxActive = true;

      const ctx = gsap.context(() => {
        const rootStyles = getComputedStyle(document.documentElement);
        const textToken =
          rootStyles.getPropertyValue('--color-text').trim() ||
          'rgb(var(--rgb-text))';
        const accentToken =
          rootStyles.getPropertyValue('--color-accent').trim() ||
          'rgb(var(--rgb-accent))';
        const accentRgb = rootStyles.getPropertyValue('--rgb-accent').trim();
        const secondaryRgb = rootStyles
          .getPropertyValue('--rgb-secondary')
          .trim();
        const noGlow = `0 0 0px rgb(${accentRgb} / 0)`;
        const activeBloom = `0 0 26px rgb(${accentRgb} / 0.52), 0 0 12px rgb(${secondaryRgb} / 0.34)`;

        const getGhostY = () => {
          const h = section.clientHeight;
          const initialTop = Math.round(h * 0.5 - 9);
          const targetTop = Math.max(56, Math.round(h * 0.12));
          return targetTop - initialTop;
        };
        const getExitY = () => getGhostY() - 56;

        // ===================================================================
        // 1. Cinematic Opening Entrance Sequence on Page Load (Heading Only)
        // ===================================================================
        gsap.set('[data-hero-line-inner]', {
          yPercent: 112,
          opacity: 0,
          scale: 1.03,
          transformOrigin: 'left bottom',
        });

        gsap.to('[data-hero-line-inner]', {
          yPercent: 0,
          opacity: 1,
          scale: 1,
          duration: 1.15,
          stagger: 0.14,
          delay: 0.12,
          ease: 'cinemaReveal',
        });

        // Subtle foreground pointer parallax while near top of page
        if (
          window.matchMedia('(pointer: fine)').matches &&
          heroParallaxRef.current
        ) {
          const hx = gsap.quickTo(heroParallaxRef.current, 'x', {
            duration: 0.85,
            ease: 'power3.out',
          });
          const hy = gsap.quickTo(heroParallaxRef.current, 'y', {
            duration: 0.85,
            ease: 'power3.out',
          });

          const onPointerMove = (e: PointerEvent) => {
            if (!isHeroParallaxActive) return;
            const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
            const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;
            hx(nx * 10);
            hy(ny * 7);
          };

          window.addEventListener('pointermove', onPointerMove, {
            passive: true,
          });
          cleanupPointer = () => {
            window.removeEventListener('pointermove', onPointerMove);
          };
        }

        // ===================================================================
        // 2. Initial State for Stages 01, 02, 03 (overlapping in same pinned frame)
        // ===================================================================
        gsap.set(line1EyebrowRef.current, { opacity: 0, y: 12 });
        gsap.set('[data-l1-word]', { opacity: 0, y: 18 });
        gsap.set(line1HeadlineRef.current, {
          y: 0,
          scale: 1,
          opacity: 1,
          transformOrigin: 'left top',
        });

        gsap.set(line2EyebrowRef.current, { opacity: 0, y: 12 });
        gsap.set('[data-l2-word]', { opacity: 0, y: 18 });
        gsap.set('[data-l2-accent]', { color: textToken, textShadow: noGlow });
        gsap.set(line2HeadlineRef.current, {
          y: 0,
          scale: 1,
          opacity: 1,
          transformOrigin: 'left top',
        });

        gsap.set(line3EyebrowRef.current, { opacity: 0, y: 12 });
        gsap.set('[data-l3-word]', { opacity: 0, y: 18 });
        gsap.set('[data-l3-accent]', { color: textToken, textShadow: noGlow });
        gsap.set('[data-l3-diagram]', { opacity: 0, y: 16 });
        gsap.set('[data-decision-node]', {
          scale: 0,
          opacity: 0,
          transformOrigin: 'center center',
        });

        const activePath = activePathRef.current;
        if (activePath) {
          const length = activePath.getTotalLength();
          gsap.set(activePath, {
            strokeDasharray: length,
            strokeDashoffset: length,
          });
        }

        // ===================================================================
        // 3. Single Unified Scroll Timeline:
        //    Hero -> (immediate overlap, zero blank screen!) -> 01 -> 02 -> 03
        // ===================================================================
        const pinTl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: () => `+=${Math.round(window.innerHeight * 2.15)}`,
            pin: true,
            scrub: true,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              isHeroParallaxActive = self.progress < 0.18;
            },
          },
        });

        // Hero glides upward & dissolves immediately on first scroll
        pinTl.fromTo(
          heroBlockRef.current,
          { opacity: 1, y: 0, scale: 1 },
          {
            opacity: 0,
            y: -46,
            scale: 0.985,
            duration: 0.34,
            ease: 'power2.inOut',
            immediateRender: false,
          },
          0
        );

        // STAGE 1 ("01 — INTELLIGENCE") enters right at 0.22 (overlapping Hero exit -> ZERO blank gap!)
        const t1Start = 0.22;
        pinTl
          .to(
            line1EyebrowRef.current,
            { opacity: 1, y: 0, duration: 0.14, ease: 'power2.out' },
            t1Start
          )
          .to(
            '[data-l1-word]',
            {
              opacity: 1,
              y: 0,
              duration: 0.2,
              stagger: 0.055,
              ease: 'power2.out',
            },
            t1Start + 0.04
          );

        // Hold Line 1 briefly, then slide up & dim into faint ghost slot
        const t1Slide = 0.72;
        pinTl
          .to(
            line1EyebrowRef.current,
            { opacity: 0, y: -10, duration: 0.18, ease: 'power2.inOut' },
            t1Slide
          )
          .to(
            line1HeadlineRef.current,
            {
              y: getGhostY,
              scale: 0.5,
              opacity: 0.22,
              duration: 0.42,
              ease: 'power2.inOut',
            },
            t1Slide
          );

        // STAGE 2 ("02 — GENERATIVE AI") enters while Line 1 settles at top
        const t2Start = 1.02;
        pinTl
          .to(
            line2EyebrowRef.current,
            { opacity: 1, y: 0, duration: 0.14, ease: 'power2.out' },
            t2Start
          )
          .to(
            '[data-l2-word]',
            {
              opacity: 1,
              y: 0,
              duration: 0.2,
              stagger: 0.06,
              ease: 'power2.out',
            },
            t2Start + 0.04
          )
          .to(
            '[data-l2-accent]',
            {
              color: accentToken,
              textShadow: activeBloom,
              duration: 0.22,
              ease: 'power2.out',
            },
            t2Start + 0.22
          );

        // Hold Line 2 briefly, then:
        // - Faint Line 1 slides up & disappears
        // - Line 2 slides up into faint top ghost slot
        const t2Slide = 1.54;
        pinTl
          .to(
            line1HeadlineRef.current,
            {
              y: getExitY,
              opacity: 0,
              duration: 0.32,
              ease: 'power2.in',
            },
            t2Slide
          )
          .to(
            line2EyebrowRef.current,
            { opacity: 0, y: -10, duration: 0.18, ease: 'power2.inOut' },
            t2Slide
          )
          .to(
            '[data-l2-accent]',
            {
              color: textToken,
              textShadow: noGlow,
              duration: 0.3,
              ease: 'power2.inOut',
            },
            t2Slide
          )
          .to(
            line2HeadlineRef.current,
            {
              y: getGhostY,
              scale: 0.5,
              opacity: 0.22,
              duration: 0.42,
              ease: 'power2.inOut',
            },
            t2Slide + 0.04
          );

        // STAGE 3 ("03 — THE AGENTIC ERA") + Decision Diagram enter
        const t3Start = 1.88;
        pinTl
          .to(
            line3EyebrowRef.current,
            { opacity: 1, y: 0, duration: 0.14, ease: 'power2.out' },
            t3Start
          )
          .to(
            '[data-l3-word]',
            {
              opacity: 1,
              y: 0,
              duration: 0.2,
              stagger: 0.055,
              ease: 'power2.out',
            },
            t3Start + 0.04
          )
          .to(
            '[data-l3-accent]',
            {
              color: accentToken,
              textShadow: activeBloom,
              duration: 0.24,
              ease: 'power2.out',
            },
            t3Start + 0.2
          )
          .to(
            '[data-l3-diagram]',
            {
              opacity: 1,
              y: 0,
              duration: 0.28,
              ease: 'power2.out',
            },
            t3Start + 0.16
          );

        if (activePath) {
          pinTl.to(
            activePath,
            {
              strokeDashoffset: 0,
              duration: 0.42,
              ease: 'power2.inOut',
            },
            t3Start + 0.2
          );
        }

        pinTl
          .to(
            '[data-decision-node]',
            {
              scale: 1,
              opacity: 1,
              duration: 0.18,
              stagger: 0.06,
              ease: 'back.out(1.7)',
            },
            t3Start + 0.24
          )
          // Brief crisp hold before smoothly unpinning into TypedLine
          .to({}, { duration: 0.22 });
      }, section);

      return () => {
        cleanupPointer?.();
        ctx.revert();
      };
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="relative w-full min-h-screen motion-safe:h-screen bg-transparent text-text flex flex-col justify-center py-20 motion-safe:py-0"
    >
      {/* Anchor marker for #shift compatibility */}
      <span id="shift" className="sr-only" aria-hidden="true" />

      <div className="relative z-10 w-full h-full flex flex-col justify-center gap-20 motion-safe:block">
        {/* ================================================================= */}
        {/* STAGE 0: CINEMATIC OPENING HERO (HEADING ONLY)                    */}
        {/* ================================================================= */}
        <div
          ref={heroBlockRef}
          className="motion-safe:absolute motion-safe:inset-0 flex items-end px-gutter-xl md:px-gutter-2xl pb-20 sm:pb-24 lg:pb-28"
        >
          <div ref={heroParallaxRef} className="w-full max-w-stage mx-auto">
            <h1
              aria-label="Not just AI with eyes anymore. But AI with a plan!"
              className="font-display hero-cinema-title text-hero-cinema text-text hero-headline-shadow max-w-[20ch]"
            >
              <span className="block overflow-hidden pb-1.5 -mb-1.5">
                <span data-hero-line-inner className="block">
                  Not just AI
                </span>
              </span>
              <span className="block overflow-hidden pb-2 -mb-2">
                <span data-hero-line-inner className="block">
                  with{' '}
                  <span className="hero-lens-bloom inline-block">eyes</span>{' '}
                  anymore.
                </span>
              </span>
              <span className="block overflow-hidden pb-2.5 -mb-2.5">
                <span data-hero-line-inner className="block">
                  But AI with a{' '}
                  <span className="hero-lens-bloom inline-block">plan!</span>
                </span>
              </span>
            </h1>
          </div>
        </div>

        {/* ================================================================= */}
        {/* STAGE 1: 01 — INTELLIGENCE                                        */}
        {/* ================================================================= */}
        <div className="motion-safe:absolute motion-safe:inset-0 motion-safe:flex motion-safe:items-center pointer-events-none">
          <div className="w-full max-w-stage mx-auto px-gutter-xl md:px-gutter-2xl flex flex-col items-start gap-4">
            <span
              ref={line1EyebrowRef}
              className="font-mono text-eyebrow uppercase text-muted"
            >
              01 — INTELLIGENCE
            </span>
            <h2
              ref={line1HeadlineRef}
              aria-label="Machines are learning to see."
              className="font-display font-semibold text-text text-intro-line md:whitespace-nowrap origin-top-left"
            >
              {LINE_1_WORDS.map((word, idx) => (
                <Fragment key={word}>
                  <span
                    data-l1-word
                    aria-hidden="true"
                    className="inline-block"
                  >
                    {word}
                  </span>
                  {idx < LINE_1_WORDS.length - 1 ? ' ' : null}
                </Fragment>
              ))}
            </h2>
          </div>
        </div>

        {/* ================================================================= */}
        {/* STAGE 2: 02 — GENERATIVE AI                                       */}
        {/* ================================================================= */}
        <div className="motion-safe:absolute motion-safe:inset-0 motion-safe:flex motion-safe:items-center pointer-events-none">
          <div className="w-full max-w-stage mx-auto px-gutter-xl md:px-gutter-2xl flex flex-col items-start gap-4">
            <span
              ref={line2EyebrowRef}
              className="font-mono text-eyebrow uppercase text-muted"
            >
              02 — GENERATIVE AI
            </span>
            <h2
              ref={line2HeadlineRef}
              aria-label="Ideas are becoming reality."
              className="font-display font-semibold text-text text-intro-line md:whitespace-nowrap origin-top-left"
            >
              {LINE_2_WORDS.map((item, idx) => (
                <Fragment key={item.text}>
                  <span
                    data-l2-word
                    data-l2-accent={item.accent ? 'true' : undefined}
                    aria-hidden="true"
                    className={`inline-block ${
                      item.accent ? 'motion-reduce:follow-glow-text' : ''
                    }`}
                  >
                    {item.text}
                  </span>
                  {idx < LINE_2_WORDS.length - 1 ? ' ' : null}
                </Fragment>
              ))}
            </h2>
          </div>
        </div>

        {/* ================================================================= */}
        {/* STAGE 3: 03 — THE AGENTIC ERA + Decision Diagram                  */}
        {/* ================================================================= */}
        <div
          ref={line3WrapRef}
          className="motion-safe:absolute motion-safe:inset-0 motion-safe:flex motion-safe:items-center pointer-events-none"
        >
          <div className="w-full max-w-stage mx-auto px-gutter-xl md:px-gutter-2xl grid grid-cols-1 lg:grid-cols-12 items-center gap-8">
            <div className="lg:col-span-7 flex flex-col items-start gap-4">
              <span
                ref={line3EyebrowRef}
                className="font-mono text-eyebrow uppercase text-muted"
              >
                03 — THE AGENTIC ERA
              </span>
              <h2
                aria-label="Welcome to the Agentic World."
                className="font-display font-semibold text-text text-intro-decide"
              >
                {LINE_3_WORDS.map((item, idx) => (
                  <Fragment key={`${item.text}-${idx}`}>
                    <span
                      data-l3-word
                      data-l3-accent={item.accent ? 'true' : undefined}
                      aria-hidden="true"
                      className={`inline-block ${
                        item.accent ? 'motion-reduce:cyan-glow-text' : ''
                      }`}
                    >
                      {item.text}
                    </span>
                    {idx < LINE_3_WORDS.length - 1 ? ' ' : null}
                  </Fragment>
                ))}
              </h2>
            </div>

            <div
              data-l3-diagram
              className="lg:col-span-5 flex items-center justify-start lg:justify-end"
            >
              <svg
                viewBox="0 0 460 280"
                className="w-full max-w-[460px] h-auto overflow-visible"
                aria-label="Minimal decision path node and branch diagram"
              >
                <defs>
                  <filter
                    id="dotGlow"
                    x="-100%"
                    y="-100%"
                    width="300%"
                    height="300%"
                  >
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                <g
                  fill="none"
                  stroke="var(--color-line)"
                  strokeWidth="1.15"
                >
                  <path d="M 16 140 C 80 140, 100 62, 176 62 L 296 62" />
                  <path d="M 16 140 C 80 140, 100 218, 176 218 L 280 218" />
                  <path d="M 176 62 C 225 62, 240 28, 300 28" />
                  <path d="M 220 140 C 275 140, 290 190, 356 190" />
                </g>

                <g
                  fill="none"
                  stroke="var(--color-secondary)"
                  strokeOpacity="0.88"
                  strokeWidth="1.4"
                >
                  <path
                    ref={activePathRef}
                    d="M 16 140 L 140 140 C 195 140, 210 108, 275 108 L 418 108"
                  />
                </g>

                <g fill="var(--color-muted)" fillOpacity="0.55">
                  <circle cx="176" cy="62" r="2.5" />
                  <circle cx="296" cy="62" r="2.5" />
                  <circle cx="300" cy="28" r="2" />
                  <circle cx="176" cy="218" r="2.5" />
                  <circle cx="280" cy="218" r="2.5" />
                  <circle cx="356" cy="190" r="2.5" />
                </g>

                <g filter="url(#dotGlow)" className="node-pulse">
                  <circle
                    data-decision-node
                    cx="16"
                    cy="140"
                    r="4"
                    fill="var(--color-secondary)"
                  />
                  <circle
                    data-decision-node
                    cx="140"
                    cy="140"
                    r="3.5"
                    fill="var(--color-secondary)"
                  />
                  <circle
                    data-decision-node
                    cx="275"
                    cy="108"
                    r="3.5"
                    fill="var(--color-secondary)"
                  />
                  <circle
                    data-decision-node
                    cx="418"
                    cy="108"
                    r="4.5"
                    fill="var(--color-accent)"
                  />
                </g>

                <g
                  className="font-mono"
                  fontSize="10"
                  letterSpacing="1.5"
                  fill="var(--color-muted)"
                  fillOpacity="0.7"
                >
                  <text x="312" y="65">
                    BRANCH_A
                  </text>
                  <text x="294" y="221">
                    BRANCH_C
                  </text>
                </g>
                <text
                  data-decision-node
                  x="372"
                  y="92"
                  className="font-mono"
                  fontSize="10"
                  letterSpacing="1.8"
                  fill="var(--color-accent)"
                >
                  EXECUTE
                </text>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
