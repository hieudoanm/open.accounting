import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { FC, ReactNode } from 'react';
import Footer from '@/components/molecules/Footer';
import Navbar from '@/components/molecules/Navbar';
import './globals.css';

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('open-accounting-theme');if(!t){t='open-accounting-light';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;

const inter = Inter({ subsets: ['latin'] });

const GITHUB = 'https://github.com/hieudoanm/open.accounting';
const NAV_LINKS = [
  { label: 'Features', href: '/#features' },
  { label: 'Control', href: '/#security' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Install', href: '/#install' },
];

const DESCRIPTION =
  'Open Accounting is a clean-room, local-first accounting workspace for cash, banking, purchasing, sales, invoices, inventory, tax, assets and reports.';

const BASE = process.env.NODE_ENV === 'production' ? '/open.accounting' : '';

export const metadata: Metadata = {
  metadataBase: new URL('https://hieudoanm.github.io/open.accounting/'),
  title: {
    default: 'Open Accounting — accounting operations, end to end',
    template: '%s — open.accounting',
  },
  description: DESCRIPTION,
  keywords: [
    'accounting software',
    'open source accounting',
    'vietnam accounting',
    'inventory',
    'electronic invoice',
    'tax',
    'ledger',
  ],
  authors: [
    { name: 'hieudoan', url: 'https://github.com/hieudoanm/open.accounting' },
  ],
  category: 'finance',
  icons: {
    icon: [
      { url: `${BASE}/favicon.ico`, sizes: 'any' },
      { url: `${BASE}/favicon.svg`, type: 'image/svg+xml' },
    ],
  },
  openGraph: {
    siteName: 'Open Accounting',
    type: 'website',
    title: 'Open Accounting — accounting operations, end to end',
    description: DESCRIPTION,
    url: 'https://hieudoanm.github.io/open.accounting/',
    images: ['/og.png'],
  },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
};

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: 'Open Accounting',
      url: 'https://hieudoanm.github.io/open.accounting/',
      description: DESCRIPTION,
    },
    {
      '@type': 'WebApplication',
      name: 'Open Accounting',
      applicationCategory: 'FinanceApplication',
      description:
        'Clean-room local-first accounting workspace — ledgers, invoices, inventory, tax, assets and reports.',
      url: 'https://hieudoanm.github.io/open.accounting/',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
  ],
};

interface RootLayoutProps {
  children: ReactNode;
}

const RootLayout: FC<RootLayoutProps> = ({ children }) => (
  <html
    lang="en"
    data-theme="open-accounting-light"
    suppressHydrationWarning
    className={`scroll-smooth antialiased motion-reduce:scroll-auto ${inter.className}`}>
    <body className="bg-base-100 text-base-content m-0 leading-relaxed">
      <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <Navbar name="Open Accounting" links={NAV_LINKS} githubUrl={GITHUB} />
      {children}
      <Footer
        name="open.accounting"
        tagline="Clean-room open-source accounting workspace"
        githubUrl={GITHUB}
      />
    </body>
  </html>
);

export default RootLayout;
