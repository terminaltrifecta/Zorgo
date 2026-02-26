import type { Metadata } from 'next'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import './globals.css'

export const metadata: Metadata = {
  title: 'Best Greek Food in Metro Detroit | Zestia Greek Street Food',
  description:
    'Experience Metro Detroit\'s premier Greek street food. From our fresh, hand-crafted gyros to our vibrant atmosphere, Zestia blends authentic Mediterranean flavors with a modern, healthy twist. Halal, Keto & Vegan-friendly.',
  metadataBase: new URL('https://gozestia.com'),
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: 'Zestia Greek Street Food',
    title: 'Best Greek Food in Metro Detroit | Zestia',
    description:
      'Authentic gyros, fresh bowls, pitas, wraps & salads made with healthy ingredients. Fast casual Greek street food in Warren, Grosse Pointe & Clinton Township, MI. Order online now.',
    url: 'https://gozestia.com/',
    locale: 'en_US',
    images: [
      {
        url: 'https://gozestia.com/wp-content/uploads/2024/03/Zestia-Social-Share-1200x630.png',
        width: 1200,
        height: 630,
        alt: 'Zestia Greek Street Food — healthy gyros, bowls and pitas in Metro Detroit',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Best Greek Food in Metro Detroit | Zestia',
    description:
      'Authentic gyros, fresh bowls, pitas & salads. Fast casual Greek street food in Warren, Grosse Pointe & Clinton Township, MI. Order online now.',
    images: {
      url: 'https://gozestia.com/wp-content/uploads/2024/03/Zestia-Social-Share-1200x630.png',
      alt: 'Zestia Greek Street Food — healthy gyros, bowls and pitas in Metro Detroit',
    },
  },
  icons: {
    icon: [{ url: '/images/favicon.svg', type: 'image/svg+xml' }],
    apple: '/images/favicon.svg',
  },
  themeColor: '#D91418',
  viewport: 'width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <body>
        <Header />
        {children}
        <Footer />
      </body>
    </html>
  )
}