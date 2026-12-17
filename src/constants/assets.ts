/**
 * Media asset paths.
 * Note: Video uses a `.bin` extension so browser download managers (e.g. IDM)
 * never intercept or repeatedly download it; `VideoDemo` fetches it once into
 * an in-memory `video/mp4` Blob URL. Standard `.mp4` paths also work.
 */
export const PIPELINE_SAMPLE_IMAGE_SRC = '';

export const DEMO_VIDEO_SRC = '/media/Demo_Vid.bin';
export const DEMO_VIDEO_POSTER_SRC = '';

export const VISION_LAB_FALLBACK = '/images/vision_lab_specimen_fallback.svg';
