'use client';

import { useEffect } from 'react';

export default function GlobalError({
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
    <html lang="en">
      <body
        style={{
          alignItems: 'center',
          background: '#f8f8f7',
          color: '#191919',
          display: 'flex',
          fontFamily: 'system-ui, sans-serif',
          justifyContent: 'center',
          margin: 0,
          minHeight: '100vh',
          padding: 24,
        }}>
        <main style={{ maxWidth: 520, textAlign: 'center' }}>
          <p
            style={{
              color: '#ba1a1a',
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
            }}>
            Workspace error
          </p>
          <h1 style={{ fontSize: 32, fontWeight: 900, margin: '12px 0' }}>
            Something went wrong
          </h1>
          <p style={{ color: '#666', lineHeight: 1.6 }}>
            The local accounting workspace could not be rendered. Your ledger
            remains stored locally in this browser or desktop webview.
          </p>
          <button
            type="button"
            onClick={retry}
            style={{
              background: '#191919',
              border: 0,
              borderRadius: 999,
              color: '#fff',
              cursor: 'pointer',
              fontWeight: 700,
              marginTop: 20,
              padding: '10px 20px',
            }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
