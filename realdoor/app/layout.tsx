import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'RealDoor — Application-Readiness Copilot',
  description: 'The AI extracts, explains, retrieves, calculates, and prepares. The renter confirms. A qualified human decides.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
