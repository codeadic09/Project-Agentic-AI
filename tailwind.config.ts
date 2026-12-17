import type { Config } from 'tailwindcss';

const withAlpha = (cssVar: string) => `rgb(var(${cssVar}) / <alpha-value>)`;

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Token-backed palette (Night Forest -> Cinematic Teal/Ember Color Grade)
        bg: withAlpha('--rgb-bg'),
        surface: withAlpha('--rgb-surface'),
        'surface-elevated': withAlpha('--rgb-surface-elevated'),
        text: withAlpha('--rgb-text'),
        muted: withAlpha('--rgb-muted'),
        accent: withAlpha('--rgb-accent'),
        'on-accent': withAlpha('--rgb-on-accent'),
        secondary: withAlpha('--rgb-secondary'),
        line: withAlpha('--rgb-line'),
        'line-bright': withAlpha('--rgb-line-bright'),

        // Existing semantic aliases mapped strictly to the same CSS tokens
        'void-bg': withAlpha('--rgb-bg'),
        'void-shadow': withAlpha('--rgb-shadow'),
        obsidian: withAlpha('--rgb-surface'),
        'surface-deep': withAlpha('--rgb-surface'),
        'surface-card': withAlpha('--rgb-surface-elevated'),
        'accent-cyan': withAlpha('--rgb-accent'),
        'on-accent-cyan': withAlpha('--rgb-on-accent'),
        'accent-violet': withAlpha('--rgb-secondary'),
        'on-accent-violet': withAlpha('--rgb-text'),
        'text-primary': withAlpha('--rgb-text'),
        'text-bright': withAlpha('--rgb-text'),
        'text-secondary': withAlpha('--rgb-muted'),
        'text-muted': withAlpha('--rgb-muted'),
        'text-subtle': withAlpha('--rgb-muted'),
        hairline: withAlpha('--rgb-line'),
        'hairline-bright': withAlpha('--rgb-line-bright'),
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '8px',
        md: '12px',
        player: '20px',
        full: '9999px',
      },
      spacing: {
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'gutter-2xl': '64px',
        'section-y': '120px',
        'section-y-mobile': '64px',
        'section-pad': '48px',
        'section-pad-lg': '64px',
        letterbox: '6vh',
      },
      maxWidth: {
        stage: '1320px',
        player: '960px',
        prompt: '820px',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        headline: ['"Space Grotesk"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif'],
        sans: ['"Inter"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      fontSize: {
        'hero-cinema': [
          'clamp(2.75rem, 7.8vw, 8.25rem)',
          { lineHeight: '0.98', letterSpacing: '-0.035em', fontWeight: '600' },
        ],
        'display-xl': ['68px', { lineHeight: '74px', letterSpacing: '-2px', fontWeight: '700' }],
        'display-xl-mobile': ['32px', { lineHeight: '38px', letterSpacing: '-0.75px', fontWeight: '700' }],
        'display-cta': ['clamp(3rem, 7.2vw, 6.25rem)', { lineHeight: '1.02', letterSpacing: '-0.035em', fontWeight: '700' }],
        'intro-line': ['clamp(1.75rem, 3.9vw, 3.5rem)', { lineHeight: '1.08', letterSpacing: '-0.03em', fontWeight: '600' }],
        'intro-decide': ['clamp(1.75rem, 3.8vw, 3.4rem)', { lineHeight: '1.08', letterSpacing: '-0.03em', fontWeight: '600' }],
        'intro-ghost': ['clamp(1.1rem, 2vw, 1.65rem)', { lineHeight: '1.3', letterSpacing: '-0.02em', fontWeight: '500' }],
        'section-title': ['clamp(2rem, 3.6vw, 3.1rem)', { lineHeight: '1.08', letterSpacing: '-0.03em', fontWeight: '600' }],
        'headline-lg': ['40px', { lineHeight: '48px', letterSpacing: '-1px', fontWeight: '600' }],
        'headline-lg-mobile': ['26px', { lineHeight: '32px', letterSpacing: '-0.5px', fontWeight: '600' }],
        'headline-sm': ['22px', { lineHeight: '30px', letterSpacing: '-0.25px', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '400' }],
        'body-md': ['15px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '400' }],
        'mono-md': ['13px', { lineHeight: '20px', letterSpacing: '0.8px', fontWeight: '500' }],
        'mono-sm': ['12px', { lineHeight: '16px', letterSpacing: '1.2px', fontWeight: '400' }],
        timecode: ['11px', { lineHeight: '1', letterSpacing: '0.22em', fontWeight: '400' }],
        eyebrow: ['12px', { lineHeight: '1', letterSpacing: '0.22em', fontWeight: '400' }],
      },
      transitionDuration: {
        'fade-slow': '700ms',
        'state-fast': '180ms',
      },
      transitionDelay: {
        'fade-slow': '0ms',
        'state-fast': '0ms',
      },
      transitionTimingFunction: {
        'fade-slow': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'state-fast': 'ease-out',
      },
    },
  },
  plugins: [],
};

export default config;
