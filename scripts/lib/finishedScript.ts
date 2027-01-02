/**
 * For scripts whose work is done and whose output has since been corrected by hand-reviewed
 * patches: running one again would undo those corrections or move uids. `--dry-run` stays open.
 */
export function refuseReplay(reason: string): void {
  if (process.argv.includes('--dry-run') || process.argv.includes('--replay')) return;
  console.error(`This script has done its job. Running it again ${reason}.`);
  console.error('See what it would do with --dry-run; --replay runs it anyway.');
  process.exit(1);
}
