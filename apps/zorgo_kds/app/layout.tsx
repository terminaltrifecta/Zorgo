import type { Metadata } from 'next';
import './globals.css';
import AuthInitializer from './AuthInitializer';

export const metadata: Metadata = {
  title: 'Zorgo KDS',
  description: 'Kitchen Display System',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AuthInitializer />
        {children}
      </body>
    </html>
  );
}
