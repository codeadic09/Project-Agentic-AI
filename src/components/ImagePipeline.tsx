import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  PIPELINE_BOUNDING_BOXES,
  PIPELINE_IMAGE,
  PIPELINE_JSON_TEXT,
  PIPELINE_STAGES,
} from '../data/pipelineDemoData';

gsap.registerPlugin(ScrollTrigger);

function computeStageAndJson(progress: number) {
  const clamped = Math.min(1, Math.max(0, progress));
  const stageCount = PIPELINE_STAGES.length;
  const scaled = clamped * stageCount;
  const activeStageIndex = Math.min(stageCount - 1, Math.floor(scaled));
  const stageLocalProgress = Math.min(1, Math.max(0, scaled - activeStageIndex));

  const prevJson =
    activeStageIndex > 0 ? PIPELINE_STAGES[activeStageIndex - 1].jsonProgress : 0;
  const currJson = PIPELINE_STAGES[activeStageIndex].jsonProgress;
  const jsonFraction = prevJson + (currJson - prevJson) * stageLocalProgress;
  const typedLength = Math.round(jsonFraction * PIPELINE_JSON_TEXT.length);

  return { activeStageIndex, typedLength };
}

/** Lightweight syntax highlighter for partially typed JSON text */
function renderHighlightedJson(typedText: string) {
  const lines = typedText.split('\n');
  return lines.map((line, idx) => {
    const keyMatch = line.match(/^(\s*)"([^"]+)"(:)(.*)$/);
    let content;

    if (keyMatch) {
      const [, indent, key, colon, rest] = keyMatch;
      const trimmedRest = rest.trim();
      const isStringVal = trimmedRest.startsWith('"');
      const isNumberVal = /^\d+(\.\d+)?,?$/.test(trimmedRest);

      content = (
        <>
          {indent}
          <span className="text-text">&quot;{key}&quot;</span>
          <span className="text-muted">{colon}</span>
          {isStringVal ? (
            <span
              className={
                key === 'decision' ||
                (key === 'label' && trimmedRest.includes('anomaly'))
                  ? 'text-accent'
                  : 'text-secondary'
              }
            >
              {rest}
            </span>
          ) : isNumberVal ? (
            <span className="text-secondary">{rest}</span>
          ) : (
            <span className="text-muted">{rest}</span>
          )}
        </>
      );
    } else {
      const stringItemMatch = line.match(/^(\s*)"([^"]+)"(,?)$/);
      if (stringItemMatch) {
        const [, indent, val, comma] = stringItemMatch;
        content = (
          <>
            {indent}
            <span className="text-secondary">&quot;{val}&quot;</span>
            <span className="text-muted">{comma}</span>
          </>
        );
      } else {
        content = <span className="text-muted">{line}</span>;
      }
    }

    return (
      <Fragment key={idx}>
        {content}
        {idx < lines.length - 1 ? '\n' : null}
      </Fragment>
    );
  });
}

export function ImagePipeline() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const boxRectRefs = useRef<Array<SVGRectElement | null>>([]);
  const boxBadgeRefs = useRef<Array<HTMLDivElement | null>>([]);

  const [activeStageIndex, setActiveStageIndex] = useState<number>(0);
  const [typedLength, setTypedLength] = useState<number>(
    Math.round(PIPELINE_STAGES[0].jsonProgress * PIPELINE_JSON_TEXT.length)
  );

  const hasUploadedImage = Boolean(PIPELINE_IMAGE.src);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const reducedMotionQuery = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );

    const boxCount = PIPELINE_BOUNDING_BOXES.length;
    const drawWindowStart = 0.14;
    const drawWindowSpan = 0.68;
    const perBoxSpan = drawWindowSpan / Math.max(1, boxCount);

    let lastStageIdx = -1;
    let lastTypedLen = -1;

    const applyProgress = (rawProgress: number, withExitFade = false) => {
      // Complete all 5 stages by 80% of the pin, hold 80%..90%, then smoothly dissolve 90%..100%
      const clamped = Math.min(1, Math.max(0, rawProgress / 0.8));

      if (stageWrapRef.current) {
        if (withExitFade && rawProgress > 0.9) {
          const exitT = Math.min(1, (rawProgress - 0.9) / 0.1);
          stageWrapRef.current.style.opacity = String(1 - exitT);
          stageWrapRef.current.style.transform = `translate3d(0, ${(-28 * exitT).toFixed(1)}px, 0)`;
        } else {
          stageWrapRef.current.style.opacity = '1';
          stageWrapRef.current.style.transform = 'translate3d(0, 0, 0)';
        }
      }

      // Direct DOM updates for SVG bounding box strokes & badges (skipped entirely when no image is mounted)
      if (hasUploadedImage) {
        for (let i = 0; i < boxCount; i += 1) {
          const start = drawWindowStart + i * perBoxSpan;
          const draw = Math.min(
            1,
            Math.max(0, (clamped - start) / (perBoxSpan * 0.85))
          );

          const rectEl = boxRectRefs.current[i];
          if (rectEl) {
            rectEl.style.opacity = draw > 0.01 ? '1' : '0';
            rectEl.style.strokeDashoffset = String((1 - draw) * 100);
            rectEl.style.fillOpacity = String(draw);
          }

          const badgeEl = boxBadgeRefs.current[i];
          if (badgeEl) {
            const show = draw >= 0.35;
            badgeEl.style.opacity = show ? '1' : '0';
            badgeEl.style.transform = show
              ? 'translate3d(0, -100%, 0)'
              : 'translate3d(-4px, -100%, 0)';
          }
        }
      }

      // Only trigger React state updates when discrete stage index or character count changes
      const next = computeStageAndJson(clamped);
      if (next.activeStageIndex !== lastStageIdx) {
        lastStageIdx = next.activeStageIndex;
        setActiveStageIndex(next.activeStageIndex);
      }
      if (next.typedLength !== lastTypedLen) {
        lastTypedLen = next.typedLength;
        setTypedLength(next.typedLength);
      }
    };

    if (reducedMotionQuery.matches) {
      applyProgress(1);
      return;
    }

    applyProgress(0);

    const mm = gsap.matchMedia();

    mm.add('(min-width: 1024px)', () => {
      const ctx = gsap.context(() => {
        gsap.from('[data-pipeline-header]', {
          y: 20,
          opacity: 0,
          duration: 0.7,
          stagger: 0.08,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: section,
            start: 'top 78%',
            toggleActions: 'play none none reverse',
          },
        });

        ScrollTrigger.create({
          trigger: section,
          start: 'top top',
          end: () => `+=${Math.round(window.innerHeight * 2.4)}`,
          pin: true,
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            applyProgress(self.progress, true);
          },
        });
      }, section);

      return () => ctx.revert();
    });

    mm.add('(max-width: 1023px)', () => {
      const ctx = gsap.context(() => {
        gsap.from('[data-pipeline-header]', {
          y: 18,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: section,
            start: 'top 82%',
            toggleActions: 'play none none reverse',
          },
        });

        ScrollTrigger.create({
          trigger: section,
          start: 'top 72%',
          end: 'bottom 62%',
          scrub: true,
          onUpdate: (self) => {
            applyProgress(self.progress, true);
          },
        });
      }, section);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, [hasUploadedImage]);

  const typedJson = useMemo(
    () => PIPELINE_JSON_TEXT.slice(0, typedLength),
    [typedLength]
  );
  const highlightedJson = useMemo(
    () => renderHighlightedJson(typedJson),
    [typedJson]
  );
  const isTypingComplete = typedLength >= PIPELINE_JSON_TEXT.length;

  return (
    <section
      id="trace"
      ref={sectionRef}
      className="relative w-full lg:h-screen min-h-screen lg:min-h-0 bg-transparent text-text flex items-center py-12 lg:py-6 px-gutter-xl md:px-gutter-2xl"
    >
      <div
        ref={stageWrapRef}
        className="w-full max-w-stage mx-auto flex flex-col gap-6 lg:gap-5"
      >
        {/* Header */}
        <div className="flex flex-col items-start gap-3">
          <span
            data-pipeline-header
            className="font-mono text-eyebrow uppercase text-secondary"
          >
            05 / PIPELINE
          </span>
          <h2
            data-pipeline-header
            className="font-display font-semibold text-text text-section-title"
          >
            From pixels to decisions
          </h2>
        </div>

        {/* 5-Stage Pipeline: Horizontal on Desktop, Vertical on Mobile */}
        <div
          data-pipeline-row
          className="w-full flex flex-col lg:flex-row items-stretch lg:items-center gap-0"
        >
          {PIPELINE_STAGES.map((stage, idx) => {
            const isLit = idx <= activeStageIndex;
            const isCurrent = idx === activeStageIndex;
            const connectorLit = idx < activeStageIndex;

            const borderClass = isCurrent
              ? 'border-accent/85 shadow-[0_0_24px_rgb(var(--rgb-accent)/0.2)]'
              : isLit
                ? 'border-secondary/50'
                : 'border-line';

            const bgClass = isCurrent
              ? 'bg-surface-elevated/90'
              : isLit
                ? 'bg-surface'
                : 'bg-surface/55';

            return (
              <Fragment key={stage.num}>
                <div
                  data-pipeline-stage
                  className={`flex-1 px-4 py-3.5 rounded-[6px] border transition-colors duration-200 flex flex-col gap-1 ${bgClass} ${borderClass} ${
                    isLit ? 'opacity-100' : 'opacity-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[10px] tracking-[0.18em] tabular-nums ${
                        isCurrent
                          ? 'text-accent'
                          : isLit
                            ? 'text-secondary'
                            : 'text-muted'
                      }`}
                    >
                      {stage.num}
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full transition-colors duration-200 ${
                        isCurrent
                          ? 'bg-accent shadow-[0_0_8px_rgb(var(--rgb-accent)/0.85)]'
                          : isLit
                            ? 'bg-secondary'
                            : 'bg-line-bright'
                      }`}
                    />
                  </div>
                  <span className="font-display font-medium text-[14px] text-text">
                    {stage.title}
                  </span>
                  <span className="font-mono text-[10px] text-muted">
                    {stage.detail}
                  </span>
                </div>

                {idx < PIPELINE_STAGES.length - 1 && (
                  <>
                    {/* Desktop horizontal connector */}
                    <div
                      className="hidden lg:flex items-center w-8 xl:w-10 shrink-0 relative h-px bg-line overflow-hidden"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full bg-secondary transition-all duration-200"
                        style={{ width: connectorLit ? '100%' : '0%' }}
                      />
                    </div>

                    {/* Mobile vertical connector */}
                    <div
                      className="flex lg:hidden justify-center h-5 w-px mx-auto bg-line overflow-hidden"
                      aria-hidden="true"
                    >
                      <div
                        className="w-full bg-secondary transition-all duration-200"
                        style={{ height: connectorLit ? '100%' : '0%' }}
                      />
                    </div>
                  </>
                )}
              </Fragment>
            );
          })}
        </div>

        {/* Bottom Split: Sample Image Frame + Synced Typing JSON Panel */}
        <div
          data-pipeline-split
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
        >
          {/* Left: Sample Image with Cyan Bounding Boxes (rendered only when an image is provided) */}
          {hasUploadedImage && (
          <div
            data-pipeline-panel
            className="lg:col-span-7 min-w-0 w-full relative rounded-[6px] overflow-hidden border border-hairline bg-surface-deep aspect-video"
          >
            <img
              src={PIPELINE_IMAGE.src}
              onError={(e) => {
                if (!e.currentTarget.src.endsWith(PIPELINE_IMAGE.fallbackSrc)) {
                  e.currentTarget.src = PIPELINE_IMAGE.fallbackSrc;
                }
              }}
              alt={PIPELINE_IMAGE.alt}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />

            {/* SVG Stroke-Draw Layer for Cyan Bounding Boxes (updated directly via refs) */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              {PIPELINE_BOUNDING_BOXES.map((box, idx) => (
                <rect
                  key={box.id}
                  ref={(el) => {
                    boxRectRefs.current[idx] = el;
                  }}
                  x={box.leftPct}
                  y={box.topPct}
                  width={box.widthPct}
                  height={box.heightPct}
                  fill="rgb(var(--rgb-accent) / 0.07)"
                  fillOpacity="0"
                  stroke="var(--color-accent)"
                  strokeWidth="1.25"
                  vectorEffect="non-scaling-stroke"
                  pathLength={100}
                  strokeDasharray="100"
                  strokeDashoffset="100"
                  style={{ opacity: 0 }}
                />
              ))}
            </svg>

            {/* Bounding Box Labels & Confidence Badges */}
            {PIPELINE_BOUNDING_BOXES.map((box, idx) => (
              <div
                key={box.id}
                ref={(el) => {
                  boxBadgeRefs.current[idx] = el;
                }}
                style={{
                  left: `${box.leftPct}%`,
                  top: `${box.topPct}%`,
                  opacity: 0,
                  transform: 'translate3d(-4px, -100%, 0)',
                }}
                className="absolute pb-1 pointer-events-none transition-[opacity,transform] duration-150"
              >
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-bg/90 border border-accent font-mono text-[10px] sm:text-[11px] text-accent tabular-nums whitespace-nowrap shadow-[0_0_12px_rgb(var(--rgb-accent)/0.22)]">
                  <span>{box.label}</span>
                  <span className="text-text/85">
                    {box.confidence.toFixed(2)}
                  </span>
                </span>
              </div>
            ))}
          </div>
          )}

          {/* Right: JSON Output Panel Typing Out in Sync with Active Stage */}
          <div
            data-pipeline-panel
            className={`${
              hasUploadedImage ? 'lg:col-span-5' : 'lg:col-span-12'
            } p-5 sm:p-6 rounded-[6px] bg-surface/85 border border-line flex flex-col justify-between gap-4`}
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="font-mono text-[11px] tracking-[0.18em] uppercase text-secondary">
                STRUCTURED OUTPUT
              </span>
              <span className="font-mono text-[11px] text-muted tabular-nums">
                JSON
              </span>
            </div>

            {/* Fixed-height code viewport: isolated layout/paint while typing */}
            <div className="relative h-[260px] sm:h-[320px] lg:h-[clamp(180px,32vh,340px)] overflow-hidden [contain:content]">
              <div className="absolute inset-x-0 bottom-0">
                <pre className="font-mono text-[12px] sm:text-[12.5px] leading-[1.65] text-text-secondary m-0 whitespace-pre overflow-hidden">
                  <code>
                    {highlightedJson}
                    {!isTypingComplete && (
                      <span
                        className="inline-block w-[7px] h-[14px] align-middle ml-0.5 bg-accent-cyan cyan-cursor"
                        aria-hidden="true"
                      />
                    )}
                  </code>
                </pre>
              </div>

              {/* Blurred fade where the code is cut off at the top */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-20 backdrop-blur-[6px] code-cutoff-blur"
                aria-hidden="true"
              />
            </div>

            <div className="pt-3 border-t border-line flex items-center justify-between">
              <span className="font-mono text-[11px] text-muted uppercase tracking-[0.14em]">
                {isTypingComplete
                  ? 'VERIFIED BY AGENT'
                  : `STAGE ${PIPELINE_STAGES[activeStageIndex].num} // ${PIPELINE_STAGES[activeStageIndex].title}`}
              </span>
              <span
                className={`inline-block w-2 h-2 rounded-full transition-colors duration-200 ${
                  isTypingComplete
                    ? 'bg-accent shadow-[0_0_8px_rgb(var(--rgb-accent)/0.8)]'
                    : 'bg-secondary'
                }`}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
