import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useSmoothScroll } from './hooks/useSmoothScroll';
import { GlobalAtmosphere } from './components/GlobalAtmosphere';
import { ScrollUpNav } from './components/ScrollUpNav';
import { Hero } from './components/Hero';
import { TypedLine } from './components/TypedLine';
import { AgentModel } from './components/AgentModel';
import { ImagePipeline } from './components/ImagePipeline';
import { VideoDemo } from './components/VideoDemo';
import { ModelDetails } from './components/ModelDetails';
import { ClosingCTA } from './components/ClosingCTA';
import { Footer } from './components/Footer';

gsap.registerPlugin(ScrollTrigger);

export function App() {
  const { scrollTo } = useSmoothScroll();

  useEffect(() => {
    let cancelled = false;
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) {
          ScrollTrigger.refresh();
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="relative min-h-screen bg-bg text-text font-body antialiased selection:bg-accent selection:text-on-accent">
      {/* Single fixed atmospheric backdrop & particles — zero section boundary seams */}
      <GlobalAtmosphere />

      {/* Global film grade & subtle edge vignette */}
      <div
        className="fixed inset-0 pointer-events-none z-40 film-grade-overlay"
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 pointer-events-none z-40 vignette-overlay"
        aria-hidden="true"
      />

      <ScrollUpNav onNavigate={scrollTo} />

      <div className="relative z-10">
        <Hero />

        <main className="relative">
          <TypedLine />
          <AgentModel />
          <ImagePipeline />
          <VideoDemo />
          <ModelDetails />
          <ClosingCTA />
        </main>

        <Footer />
      </div>
    </div>
  );
}

export default App;
