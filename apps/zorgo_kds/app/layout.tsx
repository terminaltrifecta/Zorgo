import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { KdsBootProvider } from '@/lib/KdsBootContext';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'Zorgo KDS',
  description: 'Kitchen Display System',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans bg-primaryBg text-white antialiased">
        <KdsBootProvider>{children}</KdsBootProvider>
      </body>
    </html>
  );
}
