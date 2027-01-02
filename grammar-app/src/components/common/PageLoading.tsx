/** Stands in for a page whose code is still loading. Appears after a moment, so fast loads don't flash. */
export default function PageLoading() {
  return (
    <p aria-busy="true" className="page-loading max-w-6xl mx-auto px-4 py-16 text-center text-slate-600">
      Loading…
    </p>
  );
}
