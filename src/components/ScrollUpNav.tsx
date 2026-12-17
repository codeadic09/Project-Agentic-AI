import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';

interface ScrollUpNavProps {
  onNavigate?: (target: string) => void;
}

const NAV_ITEMS = [
  { label: 'Home', href: '#hero' },
  { label: 'Contact', href: '#contact' },
] as const;

export function ScrollUpNav({ onNavigate }: ScrollUpNavProps) {
  const [visible, setVisible] = useState<boolean>(false);
  const visibleRef = useRef<boolean>(false);
  const lastYRef = useRef<number>(0);

  useEffect(() => {
    lastYRef.current = window.scrollY || document.documentElement.scrollTop;

    const updateVisible = (next: boolean) => {
      if (visibleRef.current !== next) {
        visibleRef.current = next;
        setVisible(next);
      }
    };

    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop;
      const delta = y - lastYRef.current;

      if (y < 140) {
        updateVisible(false);
      } else if (delta < -6) {
        updateVisible(true);
      } else if (delta > 6) {
        updateVisible(false);
      }

      lastYRef.current = y;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleAnchor = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    visibleRef.current = false;
    setVisible(false);
    if (!onNavigate) return;
    e.preventDefault();
    onNavigate(href);
  };

  return (
    <header
      aria-label="Floating navigation"
      className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 transition-all duration-fade-slow ease-fade-slow motion-reduce:transition-none ${
        visible
          ? 'translate-y-0 opacity-100 pointer-events-auto'
          : '-translate-y-[150%] opacity-0 pointer-events-none'
      }`}
    >
      <nav
        aria-label="Primary"
        className="flex items-center gap-8 rounded-full border border-hairline bg-void-bg/85 backdrop-blur-md px-7 py-2.5 nav-pill-shadow"
      >
        {NAV_ITEMS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            onClick={(e) => handleAnchor(e, item.href)}
            className="font-mono text-[12px] tracking-[0.14em] uppercase text-text-secondary hover:text-accent-cyan transition-colors duration-state-fast"
          >
            {item.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
