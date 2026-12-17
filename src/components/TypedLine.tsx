import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const PROMPT_STATEMENT = 'Meet the agent that Looks, Reasons, and Acts.';

export function TypedLine() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const exitWrapRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [charCount, setCharCount] = useState<number>(PROMPT_STATEMENT.length);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion) {
      setCharCount(PROMPT_STATEMENT.length);
      return;
    }

    setCharCount(0);
    const state = { chars: 0 };
    let lastCount = 0;

    const ctx = gsap.context(() => {
      if (frameRef.current) {
        gsap.from(frameRef.current, {
          y: 24,
          opacity: 0,
          duration: 0.7,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: section,
            start: 'top 80%',
            toggleActions: 'play none none reverse',
          },
        });

        if (exitWrapRef.current) {
          gsap.fromTo(
            exitWrapRef.current,
            { opacity: 1, y: 0 },
            {
              opacity: 0,
              y: -24,
              ease: 'power1.inOut',
              immediateRender: false,
              scrollTrigger: {
                trigger: section,
                start: 'bottom 50%',
                end: 'bottom 14%',
                scrub: true,
              },
            }
          );
        }
      }

      gsap.to(state, {
        chars: PROMPT_STATEMENT.length,
        duration: 1.4,
        ease: 'none',
        onUpdate: () => {
          const next = Math.round(state.chars);
          if (next !== lastCount) {
            lastCount = next;
            setCharCount(next);
          }
        },
        scrollTrigger: {
          trigger: section,
          start: 'top 72%',
          toggleActions: 'play none none reset',
        },
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="w-full py-20 md:py-28 bg-transparent text-text flex items-center justify-center px-6 md:px-12"
    >
      {/* Thin minimal IDE command-bar frame */}
      <div ref={exitWrapRef} className="w-full max-w-prompt">
        <div
          ref={frameRef}
          className="w-full rounded-[6px] border border-hairline bg-surface-deep/80 px-6 py-4 md:px-8 md:py-5 flex items-center justify-start"
        >
          <p
            aria-label={`> ${PROMPT_STATEMENT}`}
            className="font-mono text-[15px] md:text-[18px] leading-relaxed tracking-[-0.01em] text-text-primary"
          >
            <span className="text-accent-cyan mr-2">&gt;</span>
            <span>{PROMPT_STATEMENT.slice(0, charCount)}</span>
            <span
              className="cyan-cursor inline-block w-[9px] h-[1.1em] bg-accent-cyan ml-1.5 align-middle"
              aria-hidden="true"
            />
          </p>
        </div>
      </div>
    </section>
  );
}
