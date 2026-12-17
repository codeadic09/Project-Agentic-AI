import {
  PIPELINE_SAMPLE_IMAGE_SRC,
  VISION_LAB_FALLBACK,
} from '../constants/assets';

export interface PipelineStageData {
  num: string;
  title: string;
  detail: string;
  accent: 'cyan' | 'violet';
  /** Number of bounding boxes revealed by the time this stage is active */
  revealedBoxCount: number;
  /** Target fraction (0..1) of the JSON output typed out at this stage */
  jsonProgress: number;
}

export interface BoundingBoxData {
  id: string;
  label: string;
  confidence: number;
  /** Normalized [x1, y1, x2, y2] coordinates */
  bbox: [number, number, number, number];
  /** Percentage positioning for overlay rendering */
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

export interface PipelineModelOutput {
  frame_id: string;
  detections: Array<{
    label: string;
    confidence: number;
    bbox: [number, number, number, number];
  }>;
  tool_calls: string[];
  decision: string;
}

export const PIPELINE_IMAGE = {
  src: PIPELINE_SAMPLE_IMAGE_SRC,
  fallbackSrc: VISION_LAB_FALLBACK,
  alt: 'Sample optical frame with cyan object and anomaly bounding boxes',
  latencyLabel: 'JSON // 18ms',
} as const;

export const PIPELINE_BOUNDING_BOXES: readonly BoundingBoxData[] = [
  {
    id: 'box-1',
    label: 'object',
    confidence: 0.94,
    bbox: [0.25, 0.21, 0.64, 0.68],
    leftPct: 25,
    topPct: 21,
    widthPct: 39,
    heightPct: 47,
  },
  {
    id: 'box-2',
    label: 'anomaly',
    confidence: 0.87,
    bbox: [0.67, 0.35, 0.89, 0.72],
    leftPct: 67,
    topPct: 35,
    widthPct: 22,
    heightPct: 37,
  },
  {
    id: 'box-3',
    label: 'calibration_mark',
    confidence: 0.91,
    bbox: [0.11, 0.62, 0.23, 0.81],
    leftPct: 11,
    topPct: 62,
    widthPct: 12,
    heightPct: 19,
  },
] as const;

export const PIPELINE_MODEL_OUTPUT: PipelineModelOutput = {
  frame_id: 'lab_opt_094',
  detections: PIPELINE_BOUNDING_BOXES.map(({ label, confidence, bbox }) => ({
    label,
    confidence,
    bbox,
  })),
  tool_calls: ['crop_roi', 'verify_edges'],
  decision: 'flag_calibration_drift',
};

export const PIPELINE_JSON_TEXT = JSON.stringify(PIPELINE_MODEL_OUTPUT, null, 2);

export const PIPELINE_STAGES: readonly PipelineStageData[] = [
  {
    num: '01',
    title: 'Image Input',
    detail: 'The agent receives an image',
    accent: 'cyan',
    revealedBoxCount: 0,
    jsonProgress: 0.14,
  },
  {
    num: '02',
    title: 'Feature Extraction',
    detail: 'Analyzes and extracts features.',
    accent: 'cyan',
    revealedBoxCount: 1,
    jsonProgress: 0.38,
  },
  {
    num: '03',
    title: 'Agent Reasoning',
    detail: 'Process about features',
    accent: 'cyan',
    revealedBoxCount: 2,
    jsonProgress: 0.66,
  },
  {
    num: '04',
    title: 'Tool Calls',
    detail: 'Performs required actions',
    accent: 'violet',
    revealedBoxCount: 3,
    jsonProgress: 0.86,
  },
  {
    num: '05',
    title: 'Structured Output',
    detail: 'Emits final decision',
    accent: 'cyan',
    revealedBoxCount: 3,
    jsonProgress: 1,
  },
] as const;
