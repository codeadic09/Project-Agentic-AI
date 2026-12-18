import { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface DustMote {
  x: number;
  y: number;
  z: number;
  radius: number;
  vx: number;
  vy: number;
  phase: number;
  swayAmp: number;
  swayFreq: number;
  baseAlpha: number;
  emberBias: number;
  softBokeh: boolean;
}

const SPRITE_STEPS = 8;
const SPRITE_SIZE = 36;

/**
 * Pre-renders 8 soft optical bokeh sprites spanning deep teal -> warm ember
 * so the 60/120fps particle loop draws with `ctx.drawImage` and zero GC string allocations.
 */
function buildBokehSprites(
  tealRgb: [number, number, number],
  emberRgb: [number, number, number]
): HTMLCanvasElement[] {
  const sprites: HTMLCanvasElement[] = [];
  const half = SPRITE_SIZE / 2;

  for (let i = 0; i < SPRITE_STEPS; i += 1) {
    const mix = i / (SPRITE_STEPS - 1);
    const r = Math.round(tealRgb[0] + (emberRgb[0] - tealRgb[0]) * mix);
    const g = Math.round(tealRgb[1] + (emberRgb[1] - tealRgb[1]) * mix);
    const b = Math.round(tealRgb[2] + (emberRgb[2] - tealRgb[2]) * mix);

    const c = document.createElement('canvas');
    c.width = SPRITE_SIZE;
    c.height = SPRITE_SIZE;
    const sctx = c.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
      grad.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, 0.72)`);
      grad.addColorStop(0.68, `rgba(${r}, ${g}, ${b}, 0.16)`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
    }
    sprites.push(c);
  }

  return sprites;
}

export function GlobalAtmosphere() {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const lightParallaxRef = useRef<HTMLDivElement | null>(null);
  const lightDriftRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerNormRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rootStyles = getComputedStyle(document.documentElement);
    const parseTriplet = (varName: string): [number, number, number] => {
      const parts = rootStyles
        .getPropertyValue(varName)
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
    };

    const tealRgb = parseTriplet('--rgb-secondary');
    const emberRgb = parseTriplet('--rgb-accent');
    const sprites = buildBokehSprites(tealRgb, emberRgb);

    const reducedMotionQuery = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );

    let width = 0;
    let height = 0;
    let dpr = 1;
    let motes: DustMote[] = [];
    let rafId = 0;

    const createMotes = (w: number, h: number) => {
      const isMobile = w < 768;
      const count = isMobile ? 16 : 34;
      const list: DustMote[] = [];

      for (let i = 0; i < count; i += 1) {
        const tier = i % 3;
        const z =
          tier === 0
            ? 0.22 + Math.random() * 0.2
            : tier === 1
              ? 0.48 + Math.random() * 0.22
              : 0.76 + Math.random() * 0.24;

        list.push({
          x: Math.random() * w,
          y: Math.random() * h,
          z,
          radius: 1.4 + z * 2.8,
          vx: (0.035 + Math.random() * 0.075) * (0.45 + z * 0.7),
          vy: -(0.045 + Math.random() * 0.11) * (0.45 + z * 0.75),
          phase: Math.random() * Math.PI * 2,
          swayAmp: 0.1 + z * 0.2,
          swayFreq: 0.00045 + Math.random() * 0.00055,
          baseAlpha: 0.14 + z * 0.34,
          emberBias: Math.random(),
          softBokeh: z > 0.74 || z < 0.34,
        });
      }

      motes = list;
    };

    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createMotes(width, height);
    };

    const renderFrame = (timestamp: number, advance: boolean) => {
      ctx.clearRect(0, 0, width, height);

      const lightX = width * 0.72;
      const lightY = height * 0.26;
      const maxLightDist = Math.hypot(width, height) * 0.75;
      const px = pointerNormRef.current.x;
      const py = pointerNormRef.current.y;

      for (let i = 0; i < motes.length; i += 1) {
        const m = motes[i];

        if (advance) {
          m.x += m.vx + Math.sin(timestamp * m.swayFreq + m.phase) * m.swayAmp;
          m.y += m.vy;

          if (m.y < -16) {
            m.y = height + 16;
            m.x = Math.random() * width;
          }
          if (m.x > width + 16) m.x = -16;
          if (m.x < -16) m.x = width + 16;
        }

        const drawX = m.x + px * (m.z - 0.5) * 14;
        const drawY = m.y + py * (m.z - 0.5) * 10;

        const dist = Math.hypot(drawX - lightX, drawY - lightY);
        const lightFalloff = Math.max(0.22, 1 - dist / maxLightDist);
        const twinkle =
          0.82 + 0.18 * Math.sin(timestamp * 0.0012 + m.phase * 1.7);
        const alpha = Math.min(0.56, m.baseAlpha * lightFalloff * twinkle);

        const emberMix = Math.min(
          0.9,
          Math.max(0.06, lightFalloff * 0.56 + m.emberBias * 0.44 - 0.12)
        );
        const spriteIdx = Math.min(
          SPRITE_STEPS - 1,
          Math.max(0, Math.round(emberMix * (SPRITE_STEPS - 1)))
        );
        const sprite = sprites[spriteIdx];

        const size = m.softBokeh ? m.radius * 3.1 : m.radius * 2.1;
        ctx.globalAlpha = m.softBokeh ? alpha * 0.78 : alpha;
        ctx.drawImage(sprite, drawX - size * 0.5, drawY - size * 0.5, size, size);
      }

      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      if (document.hidden || reducedMotionQuery.matches) {
        rafId = 0;
        return;
      }
      renderFrame(now, true);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (reducedMotionQuery.matches) {
        renderFrame(0, false);
        return;
      }
      if (!rafId && !document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    resize();
    renderFrame(0, false);
    startLoop();

    const onResize = () => {
      resize();
      renderFrame(performance.now(), false);
    };
    const onVisibility = () => {
      if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden) {
        startLoop();
      }
    };

    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    reducedMotionQuery.addEventListener('change', startLoop);

    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      reducedMotionQuery.removeEventListener('change', startLoop);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      let cleanupPointer: (() => void) | null = null;

      const ctx = gsap.context(() => {
        gsap.fromTo(
          wrap,
          { opacity: 0, scale: 1.05 },
          { opacity: 1, scale: 1, duration: 1.5, ease: 'power3.out' }
        );

        if (lightDriftRef.current) {
          gsap.fromTo(
            lightDriftRef.current,
            { xPercent: -2, yPercent: -1.5 },
            {
              xPercent: 2,
              yPercent: 1.5,
              duration: 16,
              ease: 'sine.inOut',
              repeat: -1,
              yoyo: true,
            }
          );
        }

        if (
          window.matchMedia('(pointer: fine)').matches &&
          lightParallaxRef.current
        ) {
          const lx = gsap.quickTo(lightParallaxRef.current, 'x', {
            duration: 1.1,
            ease: 'power3.out',
          });
          const ly = gsap.quickTo(lightParallaxRef.current, 'y', {
            duration: 1.1,
            ease: 'power3.out',
          });

          const onPointerMove = (e: PointerEvent) => {
            const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
            const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;
            pointerNormRef.current = { x: nx, y: ny };
            lx(-nx * 16);
            ly(-ny * 10);
          };

          window.addEventListener('pointermove', onPointerMove, {
            passive: true,
          });
          cleanupPointer = () => {
            window.removeEventListener('pointermove', onPointerMove);
          };
        }
      }, wrap);

      return () => {
        cleanupPointer?.();
        ctx.revert();
      };
    });

    return () => mm.revert();
  }, []);

  return (
    <div
      ref={wrapRef}
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      aria-hidden="true"
    >
      <div ref={lightParallaxRef} className="absolute -inset-10">
        <div
          ref={lightDriftRef}
          className="relative h-full w-full atmospheric-haze"
        >
          <div className="absolute inset-0 key-light" />
        </div>
      </div>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full block" />
    </div>
  );
}
