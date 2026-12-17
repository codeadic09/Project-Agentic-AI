export function Footer() {
  return (
    <footer id="contact" className="relative z-10 w-full bg-transparent">
      <div className="w-full max-w-stage mx-auto px-gutter-xl md:px-gutter-2xl py-7 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="font-mono text-[12px] text-text-muted m-0">
          Built with Agents. Powered by Code.
        </p>
        <nav
          aria-label="Footer links"
          className="flex items-center gap-8 font-mono text-[12px] uppercase tracking-[0.16em]"
        >
          <a
            href="https://github.com/codeadic09"
            target="_blank"
            rel="noopener noreferrer"
            className="text-text-secondary hover:text-accent-cyan transition-colors"
          >
            GitHub
          </a>
          <a
            href="#paper"
            className="text-text-secondary hover:text-accent-cyan transition-colors"
          >
            Paper
          </a>
          <a
            href="#contact"
            className="text-text-secondary hover:text-accent-cyan transition-colors"
          >
            Contact
          </a>
        </nav>
      </div>
    </footer>
  );
}
