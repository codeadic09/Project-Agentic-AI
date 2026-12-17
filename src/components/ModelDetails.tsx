import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function ModelDetails() {
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.from('[data-specs-reveal]', {
        y: 22,
        opacity: 0,
        duration: 0.75,
        stagger: 0.1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 78%',
          toggleActions: 'play none none reverse',
        },
      });

      gsap.fromTo(
        '[data-specs-stage]',
        { opacity: 1, y: 0 },
        {
          opacity: 0,
          y: -26,
          ease: 'power1.inOut',
          immediateRender: false,
          scrollTrigger: {
            trigger: section,
            start: 'bottom 52%',
            end: 'bottom 12%',
            scrub: true,
          },
        }
      );
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="specifications"
      ref={sectionRef}
      className="relative w-full py-28 md:py-40 bg-transparent text-text flex items-center px-gutter-xl md:px-gutter-2xl"
    >
      <div
        data-specs-stage
        className="w-full max-w-stage mx-auto flex flex-col gap-10"
      >
        {/* Header */}
        <div className="flex flex-col items-start gap-3">
          <span
            data-specs-reveal
            className="font-mono text-eyebrow uppercase text-secondary"
          >
            07 / SPECIFICATIONS
          </span>
          <h2
            data-specs-reveal
            className="font-display font-semibold text-text-primary text-section-title"
          >
            Under the hood
          </h2>
        </div>

        {/* To be published soon */}
        <div
          data-specs-reveal
          className="relative rounded-[8px] border border-hairline bg-surface-deep/85 backdrop-blur-md p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6 overflow-hidden"
        >
          <div className="flex flex-col gap-3 max-w-xl">
            <div className="inline-flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-accent shadow-[0_0_10px_rgb(var(--rgb-accent)/0.75)]" />
              <span className="font-mono text-[11px] tracking-[0.2em] uppercase text-secondary">
                TO BE PUBLISHED SOON
              </span>
            </div>
            <h3 className="font-display font-semibold text-[22px] sm:text-[26px] text-text-primary">
              To be published soon.
            </h3>
            <p className="font-body text-[15px] leading-relaxed text-text-secondary">
              Model specifications, architecture details, and benchmarks will be
              shared here soon.
            </p>
          </div>

          <div className="shrink-0 self-start md:self-center">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-hairline bg-void-bg/80 font-mono text-[11px] tracking-[0.18em] uppercase text-text-muted">
              STATUS // PENDING RELEASE
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
