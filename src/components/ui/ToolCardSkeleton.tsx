export function ToolCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70"
    >
      <div>
        <div className="mb-3.5 h-10 w-10 rounded-lg bg-slate-100 dark:bg-slate-800" />
        <div className="h-5 w-2/3 rounded bg-slate-100 dark:bg-slate-800" />
        <div className="mt-2 space-y-1.5">
          <div className="h-3.5 w-full rounded bg-slate-100 dark:bg-slate-800" />
          <div className="h-3.5 w-4/5 rounded bg-slate-100 dark:bg-slate-800" />
        </div>
      </div>
      <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800/80">
        <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800" />
      </div>
    </div>
  );
}
