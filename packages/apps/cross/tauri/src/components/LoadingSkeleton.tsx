export default function LoadingSkeleton() {
  return (
    <div
      className="bg-base-100 flex h-dvh overflow-hidden"
      role="status"
      aria-label="Loading local ledger">
      <span className="sr-only">Loading local ledger…</span>
      <aside className="border-base-300 hidden w-72 shrink-0 border-r p-4 lg:block">
        <div className="skeleton mb-6 h-10 w-40 rounded-xl" />
        <div className="space-y-3">
          {Array.from({ length: 10 }, (_, index) => (
            <div key={index} className="skeleton h-10 w-full rounded-xl" />
          ))}
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <div className="border-base-300 flex h-16 items-center gap-3 border-b px-4">
          <div className="skeleton h-9 w-44 rounded-xl" />
          <div className="skeleton ml-auto h-9 w-32 rounded-xl" />
        </div>
        <div className="space-y-5 p-4 md:p-6">
          <div>
            <div className="skeleton h-8 w-56 rounded-xl" />
            <div className="skeleton mt-2 h-4 w-96 max-w-full rounded-xl" />
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="skeleton h-28 rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="skeleton h-72 rounded-2xl" />
            <div className="skeleton h-72 rounded-2xl" />
          </div>
        </div>
      </main>
    </div>
  );
}
