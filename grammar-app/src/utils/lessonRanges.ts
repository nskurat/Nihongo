import type { Level } from '../types/content';

interface LessonRange {
  min: number;
  max: number;
  default: number;
}

// Every level numbers its lessons independently from 1. The single source of truth: the app reads
// it through utils/levels.ts, scripts import it from here (levels.ts needs Vite's import.meta.glob).
export const LESSON_RANGES: Record<Level, LessonRange> = {
  N5: { min: 1, max: 25, default: 1 },
  N4: { min: 1, max: 25, default: 1 },
  N3: { min: 1, max: 24, default: 1 },
  N2: { min: 1, max: 26, default: 1 },
  N1: { min: 1, max: 32, default: 1 },
};
