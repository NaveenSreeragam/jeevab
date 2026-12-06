import type { Metadata, Viewport } from 'next';
import { Header } from '@/components/Header';
import { ForegroundPushBanner } from '@/components/ForegroundPushBanner';
import './globals.css';

export const metadata: Metadata = {
  title: 'JEEVA-B - Joint Effort for Emergency Voluntary Assistance',
  description:
    'Joint Effort for Emergency Voluntary Assistance — NSS blood donor registry and emergency requirement alerts.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/icons/icon-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'JEEVA-B',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#C41E2A',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FAFAFB] text-[#111827] antialiased">
        <Header />
        <ForegroundPushBanner />
        <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
