import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface LoopNode {
  id: string;
  step: string;
  label: string;
  description: string;
  accent: 'cyan' | 'violet';
  // Coordinates inside 420x420 viewBox (center 210, 210, radius 132)
  x: number;
  y: number;
  labelX: number;
  labelY: number;
  textAnchor: 'start' | 'middle' | 'end';
  // Tooltip placement in % of wrapper
  tooltipStyle: {
    left: string;
    top: string;
    transform: string;
  };
}

const CENTER = 210;
const RADIUS = 132;
const LOOP_DURATION_MS = 7600;

const LOOP_NODES: readonly LoopNode[] = [
  {
    id: 'perceive',
    step: '01',
    label: 'INPUT',
    description:
      'Gathers visual, textual, and state signals from the environment. The agent builds a comprehensive scene representation using all available inputs.',
    accent: 'cyan',
    x: CENTER,
    y: CENTER - RADIUS, // (210, 78)
    labelX: CENTER,
    labelY: CENTER - RADIUS - 30,
    textAnchor: 'middle',
    tooltipStyle: {
      left: '50%',
      top: '27%',
      transform: 'translate(-50%, 0%)',
    },
  },
  {
    id: 'reason',
    step: '02',
    label: 'REASON',
    description:
      'Internal processing and decision-making. The agent evaluates the current state, determines the best course of action, and selects appropriate tools for execution.',
    accent: 'cyan',
    x: CENTER + RADIUS, // (342, 210)
    y: CENTER,
    labelX: CENTER + RADIUS + 28,
    labelY: CENTER + 4,
    textAnchor: 'start',
    tooltipStyle: {
      left: '54%',
      top: '50%',
      transform: 'translate(-50%, -50%)',
    },
  },
  {
    id: 'act',
    step: '03',
    label: 'ACT',
    description:
      'Performs actions in the environment using available tools and APIs. This includes modifying the scene, interacting with objects, or returning results.',
    accent: 'violet',
    x: CENTER,
    y: CENTER + RADIUS, // (210, 342)
    labelX: CENTER,
    labelY: CENTER + RADIUS + 38,
    textAnchor: 'middle',
    tooltipStyle: {
      left: '50%',
      top: '73%',
      transform: 'translate(-50%, -100%)',
    },
  },
  {
    id: 'learn',
    step: '04',
    label: 'LEARN',
    description:
      'Observes outcomes, updates internal state, and adapts for future interactions. This continuous learning enables the agent to improve performance over time.',
    accent: 'violet',
    x: CENTER - RADIUS, // (78, 210)
    y: CENTER,
    labelX: CENTER - RADIUS - 28,
    labelY: CENTER + 4,
    textAnchor: 'end',
    tooltipStyle: {
      left: '46%',
      top: '50%',
      transform: 'translate(-50%, -50%)',
    },
  },
] as const;

const CAPABILITY_CARDS = [
  {
    title: 'Agentic',
    description:
      'Operates autonomously to pursue goals, adapting plans as needed.',
    accentClass: 'text-secondary',
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="w-5 h-5 text-secondary shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" />
      </svg>
    ),
  },
  {
    title: 'Tools Calling',
    description:
      'Integrates vision, search, code, and other tools to interact with the environment.',
    accentClass: 'text-secondary',
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="w-5 h-5 text-secondary shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polyline points="4 17 10 11 4 5" />
        <line x1="12" y1="19" x2="20" y2="19" />
      </svg>
    ),
  },
  {
    title: 'Memory',
    description:
      'Maintains context and improves decisions through learning from past outcomes.',
    accentClass: 'text-secondary',
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="w-5 h-5 text-secondary shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polygon points="12 3 3 8 12 13 21 8 12 3" />
        <polyline points="3 12.5 12 17.5 21 12.5" />
        <polyline points="3 17 12 22 21 17" />
      </svg>
    ),
  },
] as const;

function polarToCartesian(angleRad: number) {
  return {
    x: CENTER + RADIUS * Math.cos(angleRad),
    y: CENTER + RADIUS * Math.sin(angleRad),
  };
}

function describeArc(startDeg: number, endDeg: number) {
  const start = polarToCartesian((startDeg * Math.PI) / 180);
  const end = polarToCartesian((endDeg * Math.PI) / 180);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function AgentModel() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const pulseGroupRef = useRef<SVGGElement | null>(null);
  const trailPathRef = useRef<SVGPathElement | null>(null);
  const progressRef = useRef<number>(0);

  const [activeNodeIndex, setActiveNodeIndex] = useState<number>(0);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  // Scroll-triggered entrance & staggered card reveal
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.from('[data-agent-copy]', {
        y: 26,
        opacity: 0,
        duration: 0.8,
        stagger: 0.1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 74%',
          toggleActions: 'play none none reverse',
        },
      });

      gsap.from('[data-agent-loop]', {
        scale: 0.95,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 70%',
          toggleActions: 'play none none reverse',
        },
      });

      gsap.from('[data-agent-card]', {
        y: 28,
        opacity: 0,
        duration: 0.75,
        stagger: 0.14,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '[data-agent-cards]',
          start: 'top 84%',
          toggleActions: 'play none none reverse',
        },
      });
      // Smooth scroll-out fade only when section reaches very top of viewport
      gsap.fromTo(
        '[data-agent-stage]',
        { opacity: 1, y: 0 },
        {
          opacity: 0,
          y: -18,
          ease: 'power1.inOut',
          immediateRender: false,
          scrollTrigger: {
            trigger: section,
            start: 'bottom 24%',
            end: 'bottom 2%',
            scrub: true,
          },
        }
      );
    }, section);

    return () => ctx.revert();
  }, []);

  // Circular glowing pulse animation — paused automatically when section is off-screen
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const reducedMotionQuery = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );

    let rafId = 0;
    let isInView = false;
    let lastTime = 0;
    let lastActiveIdx = -1;

    const updatePulseVisuals = (progress: number) => {
      // Start at -90deg (Perceive at top) and travel clockwise
      const angleDeg = -90 + progress * 360;
      const angleRad = (angleDeg * Math.PI) / 180;
      const pos = polarToCartesian(angleRad);

      if (pulseGroupRef.current) {
        pulseGroupRef.current.setAttribute(
          'transform',
          `translate(${pos.x.toFixed(2)}, ${pos.y.toFixed(2)})`
        );
      }

      if (trailPathRef.current) {
        const trailSpanDeg = 46;
        trailPathRef.current.setAttribute(
          'd',
          describeArc(angleDeg - trailSpanDeg, angleDeg)
        );
      }

      // Highlight each node as the pulse approaches/passes it
      const nextIdx = Math.floor(((progress + 0.125) % 1) * 4);
      if (nextIdx !== lastActiveIdx) {
        lastActiveIdx = nextIdx;
        setActiveNodeIndex(nextIdx);
      }
    };

    const tick = (now: number) => {
      if (!isInView || document.hidden || reducedMotionQuery.matches) {
        rafId = 0;
        return;
      }

      if (!lastTime) lastTime = now;
      const dt = Math.min(now - lastTime, 100);
      lastTime = now;

      progressRef.current = (progressRef.current + dt / LOOP_DURATION_MS) % 1;
      updatePulseVisuals(progressRef.current);

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (reducedMotionQuery.matches) {
        updatePulseVisuals(0);
        return;
      }
      if (!rafId && isInView) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTime = 0;
    };

    updatePulseVisuals(progressRef.current);

    const observer = new IntersectionObserver(
      (entries) => {
        isInView = entries[0]?.isIntersecting ?? false;
        if (isInView) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.08 }
    );
    observer.observe(section);

    const onMotionChange = () => {
      if (reducedMotionQuery.matches) {
        stopLoop();
        updatePulseVisuals(0);
      } else if (isInView) {
        startLoop();
      }
    };
    reducedMotionQuery.addEventListener('change', onMotionChange);

    return () => {
      observer.disconnect();
      reducedMotionQuery.removeEventListener('change', onMotionChange);
      stopLoop();
    };
  }, []);

  const hoveredNode = hoveredNodeId
    ? LOOP_NODES.find((n) => n.id === hoveredNodeId) ?? null
    : null;

  const activeNode = LOOP_NODES[activeNodeIndex];

  return (
    <section
      id="architecture"
      ref={sectionRef}
      className="relative w-full min-h-screen bg-transparent text-text flex items-center py-28 md:py-36 px-gutter-xl md:px-gutter-2xl"
    >
      <div
        data-agent-stage
        className="w-full max-w-stage mx-auto flex flex-col gap-16"
      >
        {/* Top Row: Left Statement + Right Circular Loop Diagram */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left */}
          <div className="lg:col-span-5 flex flex-col items-start gap-5">
            <span
              data-agent-copy
              className="font-mono text-eyebrow uppercase text-secondary"
            >
              04 / ARCHITECTURE
            </span>
            <h2
              data-agent-copy
              className="font-display font-semibold text-text text-section-title"
            >
              The Agentic Model
            </h2>
            <p
              data-agent-copy
              className="font-body text-[17px] leading-[1.6] text-muted max-w-md"
            >
              A system that perceives, plans, uses tools, and improves from
              feedback.
            </p>
            <div
              data-agent-copy
              className="mt-1 inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-surface border border-line"
            >
              <span className="w-2 h-2 rounded-full bg-accent shadow-[0_0_10px_rgb(var(--rgb-accent)/0.75)] transition-colors duration-300" />
              <span className="font-mono text-[11px] tracking-[0.16em] uppercase text-muted">
                ACTIVE PHASE:{' '}
                <span className="text-text">{activeNode.label}</span>
              </span>
            </div>
          </div>

          {/* Right: SVG Circular Loop (Perceive -> Reason -> Act -> Learn) */}
          <div
            data-agent-loop
            className="lg:col-span-7 flex items-center justify-center"
          >
            <div className="relative w-full max-w-[440px] aspect-square flex items-center justify-center">
              <svg
                viewBox="0 0 420 420"
                className="w-full h-full overflow-visible select-none"
                aria-label="Circular agentic loop diagram: Perceive to Reason to Act to Learn"
              >
                <defs>
                  <filter
                    id="loopNodeGlow"
                    x="-120%"
                    y="-120%"
                    width="340%"
                    height="340%"
                  >
                    <feGaussianBlur stdDeviation="5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter
                    id="pulseOrbGlow"
                    x="-200%"
                    y="-200%"
                    width="500%"
                    height="500%"
                  >
                    <feGaussianBlur stdDeviation="6" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <linearGradient
                    id="pulseTrailGrad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop
                      offset="0%"
                      stopColor="var(--color-secondary)"
                      stopOpacity="0.15"
                    />
                    <stop
                      offset="100%"
                      stopColor="var(--color-accent)"
                      stopOpacity="0.92"
                    />
                  </linearGradient>
                  <marker
                    id="circleArrowSecondary"
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto"
                  >
                    <path
                      d="M 0 1.5 L 8 5 L 0 8.5 z"
                      fill="var(--color-secondary)"
                    />
                  </marker>
                </defs>

                {/* Subtle outer & inner orbital guide rings */}
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={RADIUS}
                  fill="none"
                  stroke="var(--color-line)"
                  strokeOpacity="0.9"
                  strokeWidth="1.25"
                />
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={RADIUS - 26}
                  fill="none"
                  stroke="var(--color-line)"
                  strokeOpacity="0.55"
                  strokeWidth="1"
                  strokeDasharray="3 6"
                />

                {/* Four quadrant directional arcs (secondary teal depth series) */}
                <path
                  d={describeArc(-74, -16)}
                  fill="none"
                  stroke="var(--color-secondary)"
                  strokeOpacity={activeNodeIndex === 0 ? 0.85 : 0.34}
                  strokeWidth="1.5"
                  markerEnd="url(#circleArrowSecondary)"
                  className="transition-opacity duration-300"
                />
                <path
                  d={describeArc(16, 74)}
                  fill="none"
                  stroke="var(--color-secondary)"
                  strokeOpacity={activeNodeIndex === 1 ? 0.85 : 0.34}
                  strokeWidth="1.5"
                  markerEnd="url(#circleArrowSecondary)"
                  className="transition-opacity duration-300"
                />
                <path
                  d={describeArc(106, 164)}
                  fill="none"
                  stroke="var(--color-secondary)"
                  strokeOpacity={activeNodeIndex === 2 ? 0.85 : 0.34}
                  strokeWidth="1.5"
                  markerEnd="url(#circleArrowSecondary)"
                  className="transition-opacity duration-300"
                />
                <path
                  d={describeArc(196, 254)}
                  fill="none"
                  stroke="var(--color-secondary)"
                  strokeOpacity={activeNodeIndex === 3 ? 0.85 : 0.34}
                  strokeWidth="1.5"
                  markerEnd="url(#circleArrowSecondary)"
                  className="transition-opacity duration-300"
                />

                {/* Glowing pulse trail along the circular track */}
                <path
                  ref={trailPathRef}
                  d={describeArc(-136, -90)}
                  fill="none"
                  stroke="url(#pulseTrailGrad)"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  filter="url(#loopNodeGlow)"
                />

                {/* Travelling glowing pulse orb */}
                <g
                  ref={pulseGroupRef}
                  transform={`translate(${CENTER}, ${CENTER - RADIUS})`}
                >
                  <circle
                    r="11"
                    fill="var(--color-secondary)"
                    fillOpacity="0.28"
                    filter="url(#pulseOrbGlow)"
                  />
                  <circle
                    r="4.5"
                    fill="var(--color-accent)"
                    filter="url(#pulseOrbGlow)"
                  />
                </g>

                {/* Center label */}
                <text
                  x={CENTER}
                  y={CENTER - 4}
                  textAnchor="middle"
                  className="font-mono"
                  fontSize="10"
                  letterSpacing="2.2"
                  fill="var(--color-muted)"
                >
                  CLOSED
                </text>
                <text
                  x={CENTER}
                  y={CENTER + 12}
                  textAnchor="middle"
                  className="font-mono"
                  fontSize="10"
                  letterSpacing="2.2"
                  fill="var(--color-muted)"
                >
                  LOOP
                </text>

                {/* 4 Interactive Nodes — accent ONLY on the active/hovered node */}
                {LOOP_NODES.map((node, idx) => {
                  const isActive = activeNodeIndex === idx;
                  const isHovered = hoveredNodeId === node.id;
                  const highlighted = isActive || isHovered;
                  const strokeToken = highlighted
                    ? 'var(--color-accent)'
                    : 'var(--color-secondary)';

                  return (
                    <g
                      key={node.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${node.label}: ${node.description}`}
                      className="cursor-pointer outline-none"
                      onMouseEnter={() => setHoveredNodeId(node.id)}
                      onMouseLeave={() =>
                        setHoveredNodeId((prev) =>
                          prev === node.id ? null : prev
                        )
                      }
                      onFocus={() => setHoveredNodeId(node.id)}
                      onBlur={() =>
                        setHoveredNodeId((prev) =>
                          prev === node.id ? null : prev
                        )
                      }
                    >
                      {/* Invisible larger hit target for smooth hovering */}
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r="34"
                        fill="transparent"
                      />

                      {/* Outer active aura ring */}
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={highlighted ? 29 : 23}
                        fill="none"
                        stroke={strokeToken}
                        strokeOpacity={highlighted ? 0.38 : 0}
                        strokeWidth="1"
                        className="transition-all duration-300"
                      />

                      {/* Node body */}
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r="21"
                        fill={
                          highlighted
                            ? 'var(--color-surface-elevated)'
                            : 'var(--color-surface)'
                        }
                        stroke={strokeToken}
                        strokeOpacity={highlighted ? 0.95 : 0.5}
                        strokeWidth={highlighted ? 1.6 : 1}
                        filter={highlighted ? 'url(#loopNodeGlow)' : undefined}
                        className="transition-all duration-300"
                      />

                      {/* Inner core dot */}
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={highlighted ? 6.5 : 4.5}
                        fill={strokeToken}
                        fillOpacity={highlighted ? 1 : 0.72}
                        filter="url(#loopNodeGlow)"
                        className="transition-all duration-300"
                      />

                      {/* Node label */}
                      <text
                        x={node.labelX}
                        y={node.labelY}
                        textAnchor={node.textAnchor}
                        className="font-mono transition-colors duration-300"
                        fontSize="12"
                        letterSpacing="1.8"
                        fill={
                          highlighted
                            ? 'var(--color-text)'
                            : 'var(--color-muted)'
                        }
                      >
                        {node.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Glass Tooltip on Node Hover / Focus */}
              {hoveredNode && (
                <div
                  role="tooltip"
                  style={hoveredNode.tooltipStyle}
                  className="pointer-events-none absolute z-30 w-60 rounded-[8px] border border-line bg-surface/95 px-4 py-3 backdrop-blur-xl shadow-[0_14px_40px_rgb(var(--rgb-shadow)/0.78)] transition-opacity duration-200"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-accent">
                      {hoveredNode.step} // {hoveredNode.label}
                    </span>
                  </div>
                  <p className="font-body text-[12.5px] leading-relaxed text-muted">
                    {hoveredNode.description}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Row: Three Staggered Glass Cards (Autonomy, Tool use, Memory) */}
        <div
          data-agent-cards
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {CAPABILITY_CARDS.map((card) => (
            <article
              key={card.title}
              data-agent-card
              className="p-6 rounded-[6px] bg-surface-deep/85 backdrop-blur-md border border-hairline flex flex-col gap-3 hover:border-hairline-bright transition-colors duration-state-fast"
            >
              <div className="flex items-center gap-3">
                {card.icon}
                <h3 className="font-display font-semibold text-[18px] text-text-primary">
                  {card.title}
                </h3>
              </div>
              <p className="font-body text-[14px] leading-relaxed text-text-secondary">
                {card.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
