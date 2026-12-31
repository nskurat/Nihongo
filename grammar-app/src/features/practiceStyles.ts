/** Classes and wording shared by the flashcard and quiz screens. */

export const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-600';
const BUTTON = `min-h-12 px-3 rounded-xl font-bold text-sm border cursor-pointer transition-colors ${FOCUS}`;
export const PRIMARY = `${BUTTON} bg-emerald-700 hover:bg-emerald-800 border-emerald-700 text-white`;
export const SECONDARY = `${BUTTON} bg-white hover:bg-slate-100 border-slate-300 text-slate-800`;
/** Added to a button's classes when it is a link. */
export const LINK_BUTTON = 'inline-flex items-center justify-center';
export const PANEL =
  'flex-1 md:flex-none md:min-h-80 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col items-center justify-center text-center focus:outline-none';

export const plural = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`;
