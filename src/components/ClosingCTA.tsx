import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function ClosingCTA() {
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.from('[data-closing-reveal]', {
        y: 28,
        opacity: 0,
        duration: 0.85,
        stagger: 0.14,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 72%',
          toggleActions: 'play none none reverse',
        },
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="early-access"
      ref={sectionRef}
      className="relative w-full py-28 md:py-40 bg-transparent text-text flex flex-col justify-center"
    >
      {/* Centered Closing Headline */}
      <div className="relative z-10 w-full max-w-stage mx-auto px-gutter-xl md:px-gutter-2xl flex flex-col items-center text-center py-10">
        <h2
          data-closing-reveal
          className="font-display font-bold text-text-primary text-display-cta"
        >
          Go Autonomous!
        </h2>
      </div>

      {/* Bottom spacer for vertical balance above Footer */}
      <div className="h-6" aria-hidden="true" />
    </section>
  );
}
