import { useProgress, type ProgressCode } from './useProgress';

const readDue = async ({ progressRepository, dueUids, dayNumber }: ProgressCode) =>
  dueUids(await progressRepository.getAll(), dayNumber(new Date())).length;

/** How many cards are due today, over all levels. */
export const useDueCount = (): number => useProgress(readDue) ?? 0;
