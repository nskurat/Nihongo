/**
 * Applies reviewed corrections to content rows: { uid: { field: new value } }.
 * Used by scripts/apply-content-patch.ts.
 */

export type Row = Record<string, unknown> & { uid: string };
export type LessonFile = Record<string, Row[]>;
export type Patch = Record<string, Record<string, unknown>>;

// A row's identity and place. Moving or retagging rows needs its own migration script.
const FIXED = ['uid', 'level', 'section', 'lesson', 'tags'];

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

function problem(row: Row, field: string, value: unknown): string | null {
  if (FIXED.includes(field)) return 'may not be patched';
  if (!(field in row)) return 'is not a field of this row';
  if (field === 'examples') {
    const ok =
      Array.isArray(value) &&
      value.length > 0 &&
      value.every((e) => e && Object.keys(e).sort().join() === 'en,jp' && isText(e.jp) && isText(e.en));
    return ok ? null : 'must be a full list of { jp, en }';
  }
  if (Array.isArray(row[field])) return Array.isArray(value) ? null : 'must be a list';
  return isText(value) ? null : 'must be non-empty text';
}

/** Combines patch files; two files may not patch the same row. */
export function mergePatches(patches: Patch[]): Patch {
  const all: Patch = {};
  for (const patch of patches) {
    for (const [uid, fields] of Object.entries(patch)) {
      if (uid in all) throw new Error(`${uid} is in more than one patch`);
      all[uid] = fields;
    }
  }
  return all;
}

/** Patches rows in place. Returns one line per changed field, and every reason to reject the patch. */
export function applyPatch(files: LessonFile[], patch: Patch): { changed: string[]; errors: string[] } {
  const changed: string[] = [];
  const errors: string[] = [];
  const rows = new Map(files.flatMap((file) => Object.values(file).flat()).map((row) => [row.uid, row]));
  for (const [uid, fields] of Object.entries(patch)) {
    const row = rows.get(uid);
    if (!row) {
      errors.push(`${uid}: no such row`);
      continue;
    }
    for (const [field, value] of Object.entries(fields)) {
      const reason = problem(row, field, value);
      if (reason) {
        errors.push(`${uid}: ${field} ${reason}`);
      } else if (JSON.stringify(row[field]) !== JSON.stringify(value)) {
        changed.push(`${uid} ${field}: ${JSON.stringify(row[field])} -> ${JSON.stringify(value)}`);
        row[field] = value;
      }
    }
  }
  return { changed, errors };
}
