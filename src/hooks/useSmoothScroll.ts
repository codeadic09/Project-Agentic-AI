import { useCallback, useEffect, useRef } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({
  ignoreMobileResize: true,
  limitCallbacks: true,
});

export function useSmoothScroll() {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let tickerCallback: ((time: number) => void) | null = null;
    let rafRefreshId = 0;
    let resizeTimer: number | null = null;
    let lastBodyHeight = 0;

    const onLoadRefresh = () => ScrollTrigger.refresh();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            const h = document.documentElement.scrollHeight;
            if (Math.abs(h - lastBodyHeight) < 4) return;
            lastBodyHeight = h;
            if (resizeTimer !== null) {
              window.clearTimeout(resizeTimer);
            }
            resizeTimer = window.setTimeout(() => {
              ScrollTrigger.refresh();
            }, 160);
          })
        : null;

    const teardown = () => {
      window.removeEventListener('load', onLoadRefresh);
      resizeObserver?.disconnect();
      if (resizeTimer !== null) {
        window.clearTimeout(resizeTimer);
        resizeTimer = null;
      }
      if (rafRefreshId) {
        window.cancelAnimationFrame(rafRefreshId);
        rafRefreshId = 0;
      }
      if (tickerCallback) {
        gsap.ticker.remove(tickerCallback);
        tickerCallback = null;
      }
      if (lenisRef.current) {
        lenisRef.current.destroy();
        lenisRef.current = null;
      }
    };

    const setup = () => {
      teardown();
      if (mediaQuery.matches) {
        ScrollTrigger.refresh();
        return;
      }

      const lenis = new Lenis({
        lerp: 0.105,
        wheelMultiplier: 0.95,
        smoothWheel: true,
        syncTouch: false,
        autoRaf: false,
        stopInertiaOnNavigate: true,
      });
      lenisRef.current = lenis;

      lenis.on('scroll', ScrollTrigger.update);
      window.addEventListener('load', onLoadRefresh, { once: true });

      lastBodyHeight = document.documentElement.scrollHeight;
      resizeObserver?.observe(document.body);

      tickerCallback = (time: number) => {
        lenis.raf(time * 1000);
      };

      gsap.ticker.add(tickerCallback);
      gsap.ticker.lagSmoothing(0);

      rafRefreshId = window.requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
    };

    setup();
    mediaQuery.addEventListener('change', setup);

    return () => {
      mediaQuery.removeEventListener('change', setup);
      teardown();
    };
  }, []);

  const scrollTo = useCallback((target: string | number | HTMLElement) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { duration: 1.05 });
      return;
    }

    if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: 'smooth' });
    } else if (typeof target === 'string') {
      const el = document.querySelector(target);
      el?.scrollIntoView({ behavior: 'smooth' });
    } else {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  return { lenisRef, scrollTo };
}
