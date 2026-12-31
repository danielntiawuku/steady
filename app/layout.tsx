import type { Metadata, Viewport } from 'next';
import { Fraunces, DM_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-fraunces',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Steady — Daily Wellness Journal',
  description:
    'A private, offline-first daily wellness journal for balanced meals, gentle movement, hydration, and steady habits.',
  openGraph: {
    title: 'Steady — Daily Wellness Journal',
    description:
      'A private, offline-first daily wellness journal for balanced meals, gentle movement, hydration, and steady habits.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Steady — Daily Wellness Journal',
    description:
      'A private, offline-first daily wellness journal for balanced meals, gentle movement, hydration, and steady habits.',
  },
};

export const viewport: Viewport = {
  themeColor: '#f7f5ef',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body suppressHydrationWarning className="min-h-screen bg-cream text-ink antialiased selection:bg-sage-soft selection:text-sage">
        {children}
      </body>
    </html>
  );
}
