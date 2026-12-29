import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Open Accounting',
  description: 'A local-first accounting operations workspace',
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/apple-touch-icon.png' }],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="open-accounting-light" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
