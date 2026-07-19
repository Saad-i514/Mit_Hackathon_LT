import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import Toaster from './Toaster';

export const viewport: Viewport = { themeColor: '#B23A2E' };

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const jbmono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jbmono', display: 'swap' });

export const metadata: Metadata = {
  title: 'RealDoor — Application-Readiness Copilot',
  description: 'The AI extracts, explains, retrieves, calculates, and prepares. The renter confirms. A qualified human decides.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jbmono.variable}`}>
      <body>{children}<Toaster /></body>
    </html>
  );
}
