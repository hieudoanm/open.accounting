'use client';

import { useEffect } from 'react';

export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="bg-base-100 grid min-h-screen place-items-center p-6">
      <section className="card border-base-300 bg-base-100 w-full max-w-lg border shadow-sm">
        <div className="card-body text-center">
          <p className="text-error text-xs font-bold tracking-[0.18em] uppercase">
            Workspace error
          </p>
          <h1 className="mt-2 text-3xl font-black">Something went wrong</h1>
          <p className="text-base-content/60 mt-3 text-sm">
            The local accounting workspace could not be rendered. Your ledger
            remains stored locally in this browser or desktop webview.
          </p>
          <button
            type="button"
            className="btn btn-primary mt-5"
            onClick={retry}>
            Try again
          </button>
        </div>
      </section>
    </main>
  );
}
