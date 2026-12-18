import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DEMO_VIDEO_POSTER_SRC, DEMO_VIDEO_SRC } from '../constants/assets';

gsap.registerPlugin(ScrollTrigger);

interface CachedFrame {
  time: number;
  blob: Blob;
}

interface VideoSessionCache {
  src: string;
  blobUrlPromise: Promise<string>;
  frames: CachedFrame[];
  maxCachedTime: number;
  width: number;
  height: number;
  extractionStarted: boolean;
}

declare global {
  interface Window {
    __agyVideoSession?: VideoSessionCache;
  }
}

/**
 * Fetches the video asset ONCE for the entire browser tab session (persisting
 * across React StrictMode double-mounts, seeks, popup opens, and Vite HMR),
 * returning an in-memory `blob:` URL so `<video>` never issues repeated HTTP
 * Range downloads or triggers browser download-manager popups.
 */
function getOrCreateVideoSession(src: string): VideoSessionCache {
  const existing = window.__agyVideoSession;
  if (existing && existing.src === src) {
    return existing;
  }

  const blobUrlPromise = fetch(src, { cache: 'force-cache' })
    .then((res) => {
      if (!res.ok) {
        throw new Error(`Failed to load video asset (${res.status})`);
      }
      return res.arrayBuffer();
    })
    .then((buffer) =>
      URL.createObjectURL(new Blob([buffer], { type: 'video/mp4' }))
    );

  const session: VideoSessionCache = {
    src,
    blobUrlPromise,
    frames: [],
    maxCachedTime: 0,
    width: 0,
    height: 0,
    extractionStarted: false,
  };

  window.__agyVideoSession = session;
  return session;
}

function startBackgroundFrameExtraction(
  session: VideoSessionCache,
  blobUrl: string
) {
  if (session.extractionStarted || typeof document === 'undefined') return;
  session.extractionStarted = true;

  const extractor = document.createElement('video');
  extractor.src = blobUrl;
  extractor.muted = true;
  extractor.defaultMuted = true;
  extractor.playsInline = true;
  extractor.preload = 'auto';

  const scratch = document.createElement('canvas');
  const scratchCtx = scratch.getContext('2d', { alpha: false });

  const CAPTURE_INTERVAL = 1 / 16;
  let lastCapturedTime = -1;
  let encodingBlob = false;
  let rvfcId = 0;
  let fallbackRafId = 0;

  const cleanupExtractor = () => {
    document.removeEventListener('visibilitychange', onVisibility);
    extractor.removeEventListener('loadedmetadata', onLoadedMeta);
    extractor.removeEventListener('ended', cleanupExtractor);
    if (rvfcId && typeof extractor.cancelVideoFrameCallback === 'function') {
      extractor.cancelVideoFrameCallback(rvfcId);
      rvfcId = 0;
    }
    if (fallbackRafId) {
      window.cancelAnimationFrame(fallbackRafId);
      fallbackRafId = 0;
    }
    extractor.pause();
    extractor.removeAttribute('src');
    extractor.load();
  };

  const captureStep = (mediaTime: number) => {
    if (!scratchCtx) return;

    if (
      !encodingBlob &&
      scratch.width > 0 &&
      mediaTime - lastCapturedTime >= CAPTURE_INTERVAL
    ) {
      lastCapturedTime = mediaTime;
      encodingBlob = true;
      const capturedAt = mediaTime;
      scratchCtx.drawImage(extractor, 0, 0, scratch.width, scratch.height);

      scratch.toBlob(
        (blob) => {
          encodingBlob = false;
          if (!blob) return;
          session.frames.push({ time: capturedAt, blob });
          if (capturedAt > session.maxCachedTime) {
            session.maxCachedTime = capturedAt;
          }
        },
        'image/jpeg',
        0.95
      );
    }

    if (!extractor.ended) {
      if (typeof extractor.requestVideoFrameCallback === 'function') {
        rvfcId = extractor.requestVideoFrameCallback((_, meta) =>
          captureStep(meta.mediaTime)
        );
      } else {
        fallbackRafId = window.requestAnimationFrame(() =>
          captureStep(extractor.currentTime)
        );
      }
    }
  };

  const onLoadedMeta = () => {
    const vw = extractor.videoWidth || 1280;
    const vh = extractor.videoHeight || 720;
    const scale = Math.min(1, 1920 / Math.max(1, vw));
    scratch.width = Math.max(2, Math.round(vw * scale));
    scratch.height = Math.max(2, Math.round(vh * scale));
    session.width = scratch.width;
    session.height = scratch.height;

    extractor.playbackRate = 2.75;
    if (typeof extractor.requestVideoFrameCallback === 'function') {
      rvfcId = extractor.requestVideoFrameCallback((_, meta) =>
        captureStep(meta.mediaTime)
      );
    } else {
      fallbackRafId = window.requestAnimationFrame(() =>
        captureStep(extractor.currentTime)
      );
    }
    void extractor.play().catch(() => { });
  };

  const onVisibility = () => {
    if (!document.hidden && extractor.paused && !extractor.ended) {
      void extractor.play().catch(() => { });
    }
  };

  extractor.addEventListener('loadedmetadata', onLoadedMeta);
  extractor.addEventListener('ended', cleanupExtractor);
  document.addEventListener('visibilitychange', onVisibility);
}

function normalizeWheelDeltaY(e: WheelEvent): number {
  if (e.deltaMode === 1) return e.deltaY * 16;
  if (e.deltaMode === 2) return e.deltaY * 360;
  return e.deltaY;
}

function findNearestFrameIndex(
  frames: readonly CachedFrame[],
  time: number
): number {
  const len = frames.length;
  if (len === 0) return -1;
  let lo = 0;
  let hi = len - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].time < time) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  if (
    lo > 0 &&
    Math.abs(frames[lo - 1].time - time) < Math.abs(frames[lo].time - time)
  ) {
    return lo - 1;
  }
  return lo;
}

export function VideoDemo() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoBoxRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scrubCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const popupContainerRef = useRef<HTMLDivElement | null>(null);
  const popupVideoRef = useRef<HTMLVideoElement | null>(null);
  const popupScrubCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const popupProgressRef = useRef<HTMLDivElement | null>(null);
  const popupTrackRef = useRef<HTMLDivElement | null>(null);

  const sessionRef = useRef<VideoSessionCache | null>(null);
  const isInViewRef = useRef<boolean>(false);
  const hasEndedRef = useRef<boolean>(false);
  const isPopupOpenRef = useRef<boolean>(false);
  const targetTimeRef = useRef<number>(0);
  const displayTimeRef = useRef<number>(0);

  const [blobUrl, setBlobUrl] = useState<string>('');
  const [loadFailed, setLoadFailed] = useState<boolean>(false);
  const [isEnded, setIsEnded] = useState<boolean>(false);
  const [isPopupOpen, setIsPopupOpen] = useState<boolean>(false);
  const [isPopupPlaying, setIsPopupPlaying] = useState<boolean>(true);

  const hasVideo = Boolean(DEMO_VIDEO_SRC);

  const setProgressRatio = useCallback((ratio: number) => {
    if (!progressBarRef.current) return;
    const clamped = Math.min(1, Math.max(0, ratio));
    progressBarRef.current.style.transform = `scaleX(${clamped.toFixed(4)})`;
  }, []);

  // Defer heavy video fetch & 1920p frame extraction until after Hero entrance settles (or when approaching section)
  useEffect(() => {
    const section = sectionRef.current;
    if (!hasVideo || !section || typeof window === 'undefined') return;

    let cancelled = false;
    let started = false;
    let idleTimerId = 0;

    const begin = () => {
      if (started || cancelled) return;
      started = true;
      const session = getOrCreateVideoSession(DEMO_VIDEO_SRC);
      sessionRef.current = session;

      session.blobUrlPromise
        .then((resolvedUrl) => {
          if (cancelled) return;
          setBlobUrl(resolvedUrl);
          startBackgroundFrameExtraction(session, resolvedUrl);
        })
        .catch(() => {
          if (!cancelled) setLoadFailed(true);
          if (window.__agyVideoSession === session) {
            window.__agyVideoSession = undefined;
          }
        });
    };

    if (window.__agyVideoSession?.src === DEMO_VIDEO_SRC) {
      begin();
      return () => {
        cancelled = true;
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          observer.disconnect();
          begin();
        }
      },
      { rootMargin: '2200px 0px 2200px 0px' }
    );
    observer.observe(section);

    // Also warm up automatically after Hero intro animation finishes (1.5s)
    idleTimerId = window.setTimeout(() => {
      observer.disconnect();
      begin();
    }, 1500);

    return () => {
      cancelled = true;
      observer.disconnect();
      if (idleTimerId) {
        window.clearTimeout(idleTimerId);
      }
    };
  }, [hasVideo]);

  // Section scroll-in & seamless scroll-out
  useEffect(() => {
    const section = sectionRef.current;
    if (!hasVideo || !section) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.from('[data-video-reveal]', {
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
        '[data-video-stage]',
        { opacity: 1, y: 0 },
        {
          opacity: 0,
          y: -18,
          ease: 'power1.inOut',
          immediateRender: false,
          scrollTrigger: {
            trigger: section,
            start: 'bottom 22%',
            end: 'bottom 2%',
            scrub: true,
          },
        }
      );
    }, section);

    return () => ctx.revert();
  }, [hasVideo]);

  // Off-main-thread cached frame painter using createImageBitmap + cached 2D context
  const createCanvasPainter = useCallback(
    (getCanvas: () => HTMLCanvasElement | null) => {
      let decoding = false;
      let drawnIdx = -1;
      let queuedIdx = -1;
      let cachedCanvas: HTMLCanvasElement | null = null;
      let cachedCtx: CanvasRenderingContext2D | null = null;

      const decodeAndDraw = (idx: number) => {
        const session = sessionRef.current;
        const entry = session?.frames[idx];
        const canvas = getCanvas();
        if (!session || !entry || !canvas) return;

        if (decoding) {
          queuedIdx = idx;
          return;
        }

        decoding = true;
        queuedIdx = -1;

        createImageBitmap(entry.blob)
          .then((bmp) => {
            const targetCanvas = getCanvas();
            if (targetCanvas) {
              if (
                targetCanvas.width !== bmp.width ||
                targetCanvas.height !== bmp.height
              ) {
                targetCanvas.width = bmp.width;
                targetCanvas.height = bmp.height;
                cachedCtx = null;
              }
              if (cachedCanvas !== targetCanvas || !cachedCtx) {
                cachedCanvas = targetCanvas;
                cachedCtx = targetCanvas.getContext('2d', { alpha: false });
              }
              if (cachedCtx) {
                cachedCtx.imageSmoothingEnabled = true;
                cachedCtx.imageSmoothingQuality = 'high';
                cachedCtx.drawImage(
                  bmp,
                  0,
                  0,
                  targetCanvas.width,
                  targetCanvas.height
                );
                drawnIdx = idx;
              }
            }
            bmp.close();
          })
          .catch(() => { })
          .finally(() => {
            decoding = false;
            if (queuedIdx !== -1 && queuedIdx !== drawnIdx) {
              const next = queuedIdx;
              queuedIdx = -1;
              decodeAndDraw(next);
            }
          });
      };

      return {
        paintAtTime: (time: number): boolean => {
          const session = sessionRef.current;
          if (
            !session ||
            session.frames.length < 4 ||
            time > session.maxCachedTime + 0.35
          ) {
            return false;
          }
          const idx = findNearestFrameIndex(session.frames, time);
          if (idx < 0) return false;
          if (idx !== drawnIdx) {
            decodeAndDraw(idx);
          }
          return true;
        },
        reset: () => {
          drawnIdx = -1;
          queuedIdx = -1;
        },
      };
    },
    []
  );

  // Auto-play muted in view + 60fps bidirectional hover-wheel scrub (forward AND backward)
  useEffect(() => {
    const video = videoRef.current;
    const box = videoBoxRef.current;
    const scrubCanvas = scrubCanvasRef.current;
    if (!hasVideo || !blobUrl || !video || !box) return;

    video.defaultMuted = true;
    video.muted = true;

    const painter = createCanvasPainter(() => scrubCanvasRef.current);

    let progressRaf = 0;
    let scrubRaf = 0;
    let idleTimer: number | null = null;
    let isScrubbing = false;
    let pendingSeekHandler: (() => void) | null = null;

    const cancelPendingSeek = () => {
      if (pendingSeekHandler) {
        video.removeEventListener('seeked', pendingSeekHandler);
        pendingSeekHandler = null;
      }
    };

    const setCanvasVisible = (visible: boolean) => {
      if (scrubCanvas) {
        scrubCanvas.style.opacity = visible ? '1' : '0';
      }
    };

    const tickPlaybackProgress = () => {
      if (!video.paused && !isScrubbing) {
        const dur = video.duration;
        if (Number.isFinite(dur) && dur > 0) {
          targetTimeRef.current = video.currentTime;
          displayTimeRef.current = video.currentTime;
          setProgressRatio(video.currentTime / dur);
        }
        progressRaf = window.requestAnimationFrame(tickPlaybackProgress);
      } else {
        progressRaf = 0;
      }
    };

    const startProgressLoop = () => {
      if (!progressRaf) {
        progressRaf = window.requestAnimationFrame(tickPlaybackProgress);
      }
    };

    const stopProgressLoop = () => {
      if (progressRaf) {
        window.cancelAnimationFrame(progressRaf);
        progressRaf = 0;
      }
    };

    const markEnded = () => {
      hasEndedRef.current = true;
      setIsEnded(true);
      video.playbackRate = 1;
      cancelPendingSeek();
      stopProgressLoop();
      setProgressRatio(1);
    };

    const onPlay = () => startProgressLoop();
    const onPause = () => {
      if (!isScrubbing) stopProgressLoop();
    };
    const onEnded = () => {
      setCanvasVisible(false);
      markEnded();
    };
    const onLoadedMetadata = () => {
      video.muted = true;
      if (scrubCanvas && video.videoWidth > 0) {
        const scale = Math.min(1, 1920 / video.videoWidth);
        scrubCanvas.width = Math.round(video.videoWidth * scale);
        scrubCanvas.height = Math.round(video.videoHeight * scale);
      }
      if (
        isInViewRef.current &&
        !isPopupOpenRef.current &&
        !hasEndedRef.current
      ) {
        void video.play().catch(() => { });
      }
    };

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('ended', onEnded);
    video.addEventListener('loadedmetadata', onLoadedMetadata);

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const ratio = entry?.intersectionRatio ?? 0;

        // Hysteresis: only pause once the video is essentially off-screen (<5%),
        // and resume as soon as a meaningful part is back (>=15%). This avoids
        // pausing while the page is simply scrolling past the video.
        if (ratio >= 0.15) {
          isInViewRef.current = true;
          if (
            !isPopupOpenRef.current &&
            !hasEndedRef.current &&
            !isScrubbing &&
            video.paused
          ) {
            video.playbackRate = 1;
            void video.play().catch(() => { });
          }
        } else if (ratio < 0.05) {
          isInViewRef.current = false;
          if (!video.paused && !isScrubbing) {
            video.pause();
          }
        }
      },
      { threshold: [0, 0.05, 0.15, 0.35] }
    );
    observer.observe(box);

    const runScrubLoop = () => {
      // Never touch playback unless a wheel-scrub gesture is actually in progress
      if (!isScrubbing) {
        scrubRaf = 0;
        return;
      }

      const dur = video.duration;
      if (!Number.isFinite(dur) || dur <= 0) {
        scrubRaf = 0;
        return;
      }

      const diff = targetTimeRef.current - displayTimeRef.current;
      displayTimeRef.current += diff * 0.26;

      if (Math.abs(diff) < 0.008) {
        displayTimeRef.current = targetTimeRef.current;
      }

      setProgressRatio(displayTimeRef.current / dur);

      const paintedFromCache = painter.paintAtTime(displayTimeRef.current);

      if (paintedFromCache) {
        if (!video.paused) {
          video.pause();
        }
        setCanvasVisible(true);
      } else {
        setCanvasVisible(false);
        const lead = targetTimeRef.current - video.currentTime;
        if (lead > 0.04) {
          video.playbackRate = Math.min(8, Math.max(1.2, 1 + lead * 3.8));
          if (video.paused) {
            void video.play().catch(() => { });
          }
        } else {
          if (!video.paused && lead < -0.05) {
            video.pause();
            video.playbackRate = 1;
          }
          if (!video.seeking && Math.abs(lead) > 0.12) {
            try {
              video.currentTime = displayTimeRef.current;
            } catch {
              // Ignore
            }
          }
        }
      }

      if (targetTimeRef.current <= 0.01 && displayTimeRef.current <= 0.04) {
        displayTimeRef.current = 0;
        targetTimeRef.current = 0;
        setProgressRatio(0);
        painter.paintAtTime(0);
        scrubRaf = 0;
        return;
      }

      if (
        targetTimeRef.current >= dur - 0.02 &&
        displayTimeRef.current >= dur - 0.04
      ) {
        displayTimeRef.current = dur;
        targetTimeRef.current = dur;
        painter.paintAtTime(dur);
        video.pause();
        try {
          video.currentTime = dur;
        } catch {
          // Ignore
        }
        isScrubbing = false;
        scrubRaf = 0;
        markEnded();
        return;
      }

      if (Math.abs(targetTimeRef.current - displayTimeRef.current) > 0.008) {
        scrubRaf = window.requestAnimationFrame(runScrubLoop);
      } else {
        scrubRaf = 0;
      }
    };

    const finishScrubGesture = () => {
      const dur = video.duration;
      if (!Number.isFinite(dur) || dur <= 0) {
        isScrubbing = false;
        setCanvasVisible(false);
        return;
      }

      const finalTime = Math.min(dur, Math.max(0, targetTimeRef.current));
      video.playbackRate = 1;

      if (finalTime >= dur - 0.04) {
        isScrubbing = false;
        markEnded();
        return;
      }

      cancelPendingSeek();

      const revealNativeVideo = () => {
        pendingSeekHandler = null;
        video.removeEventListener('seeked', revealNativeVideo);
        isScrubbing = false;
        setCanvasVisible(false);
        if (
          isInViewRef.current &&
          !isPopupOpenRef.current &&
          !hasEndedRef.current
        ) {
          void video.play().catch(() => { });
        }
      };

      if (Math.abs(video.currentTime - finalTime) > 0.04) {
        pendingSeekHandler = revealNativeVideo;
        video.addEventListener('seeked', revealNativeVideo, { once: true });
        try {
          video.currentTime = finalTime;
        } catch {
          revealNativeVideo();
        }
      } else {
        revealNativeVideo();
      }
    };

    const onWheel = (e: WheelEvent) => {
      const dur = video.duration;
      if (!Number.isFinite(dur) || dur <= 0 || isPopupOpenRef.current) {
        return;
      }

      const dy = normalizeWheelDeltaY(e);
      if (dy === 0) return;

      const currentReference = isScrubbing
        ? targetTimeRef.current
        : hasEndedRef.current
          ? dur
          : video.currentTime;

      if (dy > 0 && currentReference >= dur - 0.04) {
        if (!hasEndedRef.current) {
          markEnded();
        }
        return;
      }

      if (dy < 0 && currentReference <= 0.04) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      cancelPendingSeek();

      if (dy < 0 && hasEndedRef.current) {
        hasEndedRef.current = false;
        setIsEnded(false);
      }

      if (!isScrubbing) {
        isScrubbing = true;
        targetTimeRef.current = currentReference;
        displayTimeRef.current = currentReference;
        painter.paintAtTime(currentReference);
      }

      const secondsPerPx = Math.max(dur / 1450, 0.012);
      targetTimeRef.current = Math.min(
        dur,
        Math.max(0, targetTimeRef.current + dy * secondsPerPx)
      );

      if (!scrubRaf) {
        scrubRaf = window.requestAnimationFrame(runScrubLoop);
      }

      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
      }
      idleTimer = window.setTimeout(finishScrubGesture, 180);
    };

    box.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      observer.disconnect();
      box.removeEventListener('wheel', onWheel);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      cancelPendingSeek();
      stopProgressLoop();
      painter.reset();
      if (scrubRaf) {
        window.cancelAnimationFrame(scrubRaf);
      }
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
      }
    };
  }, [hasVideo, blobUrl, createCanvasPainter, setProgressRatio]);

  const handleReplay = () => {
    const video = videoRef.current;
    if (!video) return;
    hasEndedRef.current = false;
    targetTimeRef.current = 0;
    displayTimeRef.current = 0;
    setIsEnded(false);
    if (scrubCanvasRef.current) {
      scrubCanvasRef.current.style.opacity = '0';
    }
    video.playbackRate = 1;
    video.currentTime = 0;
    setProgressRatio(0);
    void video.play().catch(() => { });
  };

  const openPopup = () => {
    if (!blobUrl) return;
    const inlineVid = videoRef.current;
    if (inlineVid && !inlineVid.paused) {
      inlineVid.pause();
    }
    isPopupOpenRef.current = true;
    setIsPopupOpen(true);
    setIsPopupPlaying(true);
  };

  const closePopup = useCallback(() => {
    const popupVid = popupVideoRef.current;
    const inlineVid = videoRef.current;

    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => { });
    }

    if (popupVid && inlineVid && Number.isFinite(popupVid.currentTime)) {
      const dur = inlineVid.duration;
      const t = popupVid.currentTime;
      inlineVid.currentTime = t;
      targetTimeRef.current = t;
      displayTimeRef.current = t;
      if (Number.isFinite(dur) && dur > 0) {
        setProgressRatio(t / dur);
        if (t < dur - 0.08) {
          hasEndedRef.current = false;
          setIsEnded(false);
        }
      }
      if (scrubCanvasRef.current) {
        scrubCanvasRef.current.style.opacity = '0';
      }
    }

    isPopupOpenRef.current = false;
    setIsPopupOpen(false);

    if (inlineVid && isInViewRef.current && !hasEndedRef.current) {
      inlineVid.playbackRate = 1;
      void inlineVid.play().catch(() => { });
    }
  }, [setProgressRatio]);

  useEffect(() => {
    if (!isPopupOpen || !blobUrl) return;

    const popupVid = popupVideoRef.current;
    const popupBox = popupContainerRef.current;
    const popupCanvas = popupScrubCanvasRef.current;
    const inlineVid = videoRef.current;
    const popupPainter = createCanvasPainter(() => popupScrubCanvasRef.current);

    let rafId = 0;
    let scrubRaf = 0;
    let idleTimer: number | null = null;
    let isScrubbing = false;
    let popupTarget = 0;
    let popupDisplay = 0;
    let pendingPopupSeek: (() => void) | null = null;

    const cancelPopupSeek = () => {
      if (pendingPopupSeek && popupVid) {
        popupVid.removeEventListener('seeked', pendingPopupSeek);
        pendingPopupSeek = null;
      }
    };

    if (popupVid) {
      popupVid.defaultMuted = true;
      popupVid.muted = true;
      const startAt =
        inlineVid && Number.isFinite(inlineVid.currentTime)
          ? Number.isFinite(inlineVid.duration) &&
            inlineVid.currentTime >= inlineVid.duration - 0.05
            ? 0
            : inlineVid.currentTime
          : 0;
      popupVid.currentTime = startAt;
      popupTarget = startAt;
      popupDisplay = startAt;
      void popupVid.play().catch(() => { });
    }

    const updatePopupBar = () => {
      if (popupVid && popupProgressRef.current && !isScrubbing) {
        const dur = popupVid.duration;
        if (Number.isFinite(dur) && dur > 0) {
          const ratio = Math.min(1, Math.max(0, popupVid.currentTime / dur));
          popupProgressRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
        }
      }
      rafId = window.requestAnimationFrame(updatePopupBar);
    };
    rafId = window.requestAnimationFrame(updatePopupBar);

    const runPopupScrub = () => {
      if (
        !popupVid ||
        !Number.isFinite(popupVid.duration) ||
        popupVid.duration <= 0
      ) {
        scrubRaf = 0;
        return;
      }
      const dur = popupVid.duration;
      const diff = popupTarget - popupDisplay;
      popupDisplay += diff * 0.28;
      if (Math.abs(diff) < 0.008) popupDisplay = popupTarget;

      if (popupProgressRef.current) {
        const ratio = Math.min(1, Math.max(0, popupDisplay / dur));
        popupProgressRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }

      if (popupPainter.paintAtTime(popupDisplay)) {
        if (!popupVid.paused) popupVid.pause();
        if (popupCanvas) popupCanvas.style.opacity = '1';
      }

      if (Math.abs(popupTarget - popupDisplay) > 0.008) {
        scrubRaf = window.requestAnimationFrame(runPopupScrub);
      } else {
        scrubRaf = 0;
      }
    };

    const onPopupWheel = (e: WheelEvent) => {
      if (
        !popupVid ||
        !Number.isFinite(popupVid.duration) ||
        popupVid.duration <= 0
      ) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      cancelPopupSeek();

      const dur = popupVid.duration;
      const dy = normalizeWheelDeltaY(e);
      if (!isScrubbing) {
        isScrubbing = true;
        popupTarget = popupVid.currentTime;
        popupDisplay = popupVid.currentTime;
      }

      const secondsPerPx = Math.max(dur / 1450, 0.012);
      popupTarget = Math.min(dur, Math.max(0, popupTarget + dy * secondsPerPx));

      if (!scrubRaf) {
        scrubRaf = window.requestAnimationFrame(runPopupScrub);
      }

      if (idleTimer !== null) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        cancelPopupSeek();
        const finalT = Math.min(dur, Math.max(0, popupTarget));
        const doneSeek = () => {
          pendingPopupSeek = null;
          popupVid.removeEventListener('seeked', doneSeek);
          isScrubbing = false;
          if (popupCanvas) popupCanvas.style.opacity = '0';
          if (finalT < dur - 0.04) {
            void popupVid.play().catch(() => { });
          }
        };
        pendingPopupSeek = doneSeek;
        popupVid.addEventListener('seeked', doneSeek, { once: true });
        try {
          popupVid.currentTime = finalT;
        } catch {
          doneSeek();
        }
      }, 180);
    };

    popupBox?.addEventListener('wheel', onPopupWheel, { passive: false });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closePopup();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelPopupSeek();
      popupBox?.removeEventListener('wheel', onPopupWheel);
      window.removeEventListener('keydown', onKeyDown);
      popupPainter.reset();
      if (rafId) window.cancelAnimationFrame(rafId);
      if (scrubRaf) window.cancelAnimationFrame(scrubRaf);
      if (idleTimer !== null) window.clearTimeout(idleTimer);
    };
  }, [isPopupOpen, blobUrl, closePopup, createCanvasPainter]);

  const togglePopupPlay = () => {
    const popupVid = popupVideoRef.current;
    if (!popupVid) return;
    if (popupVid.paused) {
      if (
        Number.isFinite(popupVid.duration) &&
        popupVid.currentTime >= popupVid.duration - 0.05
      ) {
        popupVid.currentTime = 0;
      }
      void popupVid.play().catch(() => { });
      setIsPopupPlaying(true);
    } else {
      popupVid.pause();
      setIsPopupPlaying(false);
    }
  };

  const toggleNativeFullscreen = () => {
    const container = popupContainerRef.current;
    if (!container) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => { });
    } else {
      void container.requestFullscreen?.().catch(() => { });
    }
  };

  const handlePopupTrackClick = (e: MouseEvent<HTMLDivElement>) => {
    const track = popupTrackRef.current;
    const popupVid = popupVideoRef.current;
    if (!track || !popupVid || !Number.isFinite(popupVid.duration)) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(
      1,
      Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width))
    );
    popupVid.currentTime = ratio * popupVid.duration;
  };

  if (!hasVideo || loadFailed) return null;

  return (
    <>
      <section
        id="see-it-in-action"
        ref={sectionRef}
        className="relative w-full py-28 md:py-36 bg-transparent text-text px-gutter-xl md:px-gutter-2xl"
      >
        <div
          data-video-stage
          className="w-full max-w-stage mx-auto flex flex-col gap-8"
        >
          {/* Header Row */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col items-start gap-3">
              <span
                data-video-reveal
                className="font-mono text-eyebrow uppercase text-secondary"
              >
                06 / Visualise 
              </span>
              <h2
                data-video-reveal
                className="font-display font-semibold text-text text-section-title"
              >
                See it in action
              </h2>
            </div>

            {/* <p
              data-video-reveal
              className="font-mono text-[11px] tracking-[0.15em] uppercase text-muted"
            >
              HOVER &amp; SCROLL TO SCRUB FORWARD / BACK
            </p> */}
          </div>

          {/* Cinema Video Box (840px wide, bound strictly to in-memory Blob URL) */}
          <div data-video-reveal className="w-full flex justify-center">
            <div
              ref={videoBoxRef}
              className="group relative aspect-video w-full max-w-[840px] overflow-hidden rounded-player border border-line bg-surface shadow-[0_22px_60px_rgb(var(--rgb-shadow)/0.72)] transition-colors duration-200 hover:border-line-bright"
            >
              {blobUrl ? (
                <video
                  ref={videoRef}
                  src={blobUrl}
                  poster={DEMO_VIDEO_POSTER_SRC || undefined}
                  muted
                  playsInline
                  preload="auto"
                  controlsList="nodownload"
                  disablePictureInPicture
                  disableRemotePlayback
                  onContextMenu={(e) => e.preventDefault()}
                  className="h-full w-full object-cover"
                />
              ) : null}

              {/* Instant 60fps Frame-Cached Scrub Layer */}
              <canvas
                ref={scrubCanvasRef}
                style={{ opacity: 0 }}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-75"
                aria-hidden="true"
              />

              {/* Top-Right Controls: Replay (when ended) + Full Screen Popup Button */}
              <div className="absolute top-3.5 right-3.5 z-10 flex items-center gap-2">
                {isEnded && (
                  <button
                    type="button"
                    onClick={handleReplay}
                    aria-label="Replay video"
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg/85 backdrop-blur-md px-3.5 py-1.5 font-mono text-[11px] tracking-[0.14em] uppercase text-text hover:border-accent/70 hover:text-accent transition-colors"
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <path
                        d="M3 12a9 9 0 1 0 3-6.7L3 8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M3 3v5h5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Replay</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={openPopup}
                  aria-label="Open full screen video popup"
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg/85 backdrop-blur-md px-3.5 py-1.5 font-mono text-[11px] tracking-[0.14em] uppercase text-text/90 hover:border-accent/70 hover:text-accent transition-colors"
                >
                  <svg
                    className="w-3.5 h-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="15 3 21 3 21 9" />
                    <polyline points="9 21 3 21 3 15" />
                    <line x1="21" y1="3" x2="14" y2="10" />
                    <line x1="3" y1="21" x2="10" y2="14" />
                  </svg>
                  <span>Full screen</span>
                </button>
              </div>

              {/* Subtle Bottom Scrub Progress Bar */}
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[3px] bg-line/75"
                aria-hidden="true"
              >
                <div
                  ref={progressBarRef}
                  style={{ transform: 'scaleX(0)' }}
                  className="h-full w-full origin-left bg-accent"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Screen Popup Modal (Portaled above all overlays) */}
      {isPopupOpen &&
        blobUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-lenis-prevent
            role="dialog"
            aria-modal="true"
            aria-label="Full screen demo video"
            onClick={closePopup}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-bg/92 backdrop-blur-xl p-4 sm:p-8"
          >
            <div
              ref={popupContainerRef}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-[1360px] aspect-video max-h-[86vh] rounded-md overflow-hidden border border-line bg-surface shadow-[0_24px_80px_rgb(var(--rgb-shadow)/0.85)] flex items-center justify-center"
            >
              <video
                ref={popupVideoRef}
                src={blobUrl}
                poster={DEMO_VIDEO_POSTER_SRC || undefined}
                muted
                playsInline
                autoPlay
                controlsList="nodownload"
                disablePictureInPicture
                disableRemotePlayback
                onContextMenu={(e) => e.preventDefault()}
                onPlay={() => setIsPopupPlaying(true)}
                onPause={() => setIsPopupPlaying(false)}
                onEnded={() => setIsPopupPlaying(false)}
                onClick={togglePopupPlay}
                className="h-full w-full object-contain bg-bg cursor-pointer"
              />

              {/* Instant Frame-Cached Scrub Layer inside Popup */}
              <canvas
                ref={popupScrubCanvasRef}
                style={{ opacity: 0 }}
                className="pointer-events-none absolute inset-0 h-full w-full object-contain transition-opacity duration-75"
                aria-hidden="true"
              />

              {/* Top-Right Close Button */}
              <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleNativeFullscreen}
                  aria-label="Toggle monitor fullscreen"
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg/85 backdrop-blur-md px-3.5 py-2 font-mono text-[11px] tracking-[0.14em] uppercase text-muted hover:text-text hover:border-line-bright transition-colors"
                >
                  <span>Maximize</span>
                </button>
                <button
                  type="button"
                  onClick={closePopup}
                  aria-label="Close full screen popup"
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg/85 backdrop-blur-md px-3.5 py-2 font-mono text-[11px] tracking-[0.14em] uppercase text-text hover:border-accent/70 hover:text-accent transition-colors"
                >
                  <span>Close · Esc</span>
                </button>
              </div>

              {/* Bottom Controls & Clickable Scrub Bar */}
              <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-3 bg-gradient-to-t from-bg/90 via-bg/45 to-transparent px-5 pt-8 pb-4">
                <div
                  ref={popupTrackRef}
                  onClick={handlePopupTrackClick}
                  className="relative h-1.5 w-full cursor-pointer rounded-full bg-line overflow-hidden"
                >
                  <div
                    ref={popupProgressRef}
                    style={{ transform: 'scaleX(0)' }}
                    className="h-full w-full origin-left bg-accent"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={togglePopupPlay}
                    className="inline-flex items-center gap-2 rounded-full border border-line bg-bg/85 px-4 py-1.5 font-mono text-[11px] tracking-[0.14em] uppercase text-text hover:border-accent/70 transition-colors"
                  >
                    <span>{isPopupPlaying ? 'Pause' : 'Play'}</span>
                  </button>

                  <span className="font-mono text-[10px] tracking-[0.18em] uppercase text-muted">
                    MUTED · SCROLL TO SCRUB
                  </span>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
