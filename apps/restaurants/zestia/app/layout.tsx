import type { Metadata, Viewport } from 'next'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import './globals.css'
import { ZorgoProvider } from '@zorgo-website-core'
import { getCloudflareContext } from '@opennextjs/cloudflare'

const metadata: Metadata = {
  metadataBase: new URL('https://gozestia.com'),
  title: 'Best Greek Food in Metro Detroit | Zestia Greek Street Food',
  description:
    "Experience Metro Detroit's premier Greek street food. From our fresh, hand-crafted gyros to our vibrant atmosphere, Zestia blends authentic Mediterranean flavors with a modern, healthy twist. Halal, Keto & Vegan-friendly.",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website', // note: 'restaurant' isn't an official OGP type — 'website' is the safe fallback
    siteName: 'Zestia Greek Street Food',
    title: 'Best Greek Food in Metro Detroit | Zestia',
    description:
      'Authentic gyros, fresh bowls, pitas, wraps & salads made with healthy ingredients. Fast casual Greek street food in Warren, Grosse Pointe & Clinton Township, MI. Order online now.',
    url: 'https://gozestia.com/',
    locale: 'en_US',
    images: [
      {
        url: 'https://gozestia.com/wp-content/uploads/2024/03/Zestia-Social-Share-1200x630.png',
        secureUrl: 'https://gozestia.com/wp-content/uploads/2024/03/Zestia-save-5-on-orders-of-30-or-more.png',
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
      url: 'https://gozestia.com/wp-content/uploads/2024/03/Zestia-save-5-on-orders-of-30-or-more.png',
      alt: 'Zestia Greek Street Food — healthy gyros, bowls and pitas in Metro Detroit',
    },
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Zestia',
  },
  // Non-standard tags (business:contact_data, mobile-web-app-capable) go in other
  other: {
    'mobile-web-app-capable': 'yes',
    'business:contact_data:street_address': '5753 12 Mile Rd',
    'business:contact_data:locality': 'Warren',
    'business:contact_data:region': 'MI',
    'business:contact_data:postal_code': '48092',
    'business:contact_data:country_name': 'United States',
    'business:contact_data:phone_number': '+15862484999',
    'business:contact_data:website': 'https://gozestia.com/',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://gozestia.com/#organization',
      name: 'Zestia Greek Street Food',
      url: 'https://gozestia.com/',
      logo: {
        '@type': 'ImageObject',
        '@id': 'https://gozestia.com/#logo',
        url: 'https://gozestia.com/wp-content/uploads/2024/05/Zestia-Logo-Black.png',
        width: 1920,
        height: 1767,
        caption: 'Zestia Greek Street Food',
      },
      image: { '@id': 'https://gozestia.com/#logo' },
      description:
        'Fast casual healthy Greek street food in Metro Detroit. Authentic gyros, fresh bowls, pitas, wraps & salads with keto, vegan, vegetarian, gluten-free and halal options.',
      sameAs: [
        'https://www.facebook.com/zestiagreekstreetfood/',
        'https://www.instagram.com/zestiagreekstreetfood/',
        'https://www.tiktok.com/@zestiagreekstreetfood',
      ],
    },
    {
      '@type': 'Restaurant',
      '@id': 'https://gozestia.com/#location-warren',
      name: 'Zestia Greek Street Food — Warren',
      url: 'https://gozestia.com/locations/',
      telephone: '+15862484999',
      priceRange: '$',
      servesCuisine: ['Greek', 'Mediterranean', 'Fast Casual'],
      menu: 'https://gozestia.com/menu/',
      acceptsReservations: false,
      address: {
        '@type': 'PostalAddress',
        streetAddress: '5753 12 Mile Rd',
        addressLocality: 'Warren',
        addressRegion: 'MI',
        postalCode: '48092',
        addressCountry: 'US',
      },
      geo: { '@type': 'GeoCoordinates', latitude: 42.5095, longitude: -83.0507 },
      openingHoursSpecification: [
        { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '10:30', closes: '23:00' },
        { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday'], opens: '12:00', closes: '23:00' },
      ],
      parentOrganization: { '@id': 'https://gozestia.com/#organization' },
    },
    {
      '@type': 'Restaurant',
      '@id': 'https://gozestia.com/#location-grosse-pointe',
      name: 'Zestia Greek Street Food — Grosse Pointe',
      url: 'https://gozestia.com/locations/',
      telephone: '+13139982100',
      priceRange: '$',
      servesCuisine: ['Greek', 'Mediterranean', 'Fast Casual'],
      menu: 'https://gozestia.com/menu/',
      acceptsReservations: false,
      address: {
        '@type': 'PostalAddress',
        streetAddress: '20871 Mack Ave',
        addressLocality: 'Grosse Pointe Woods',
        addressRegion: 'MI',
        postalCode: '48236',
        addressCountry: 'US',
      },
      geo: { '@type': 'GeoCoordinates', latitude: 42.4397, longitude: -82.9107 },
      openingHoursSpecification: [
        { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '10:30', closes: '00:00' },
        { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday'], opens: '12:00', closes: '00:00' },
      ],
      parentOrganization: { '@id': 'https://gozestia.com/#organization' },
    },
    {
      '@type': 'Restaurant',
      '@id': 'https://gozestia.com/#location-clinton-township',
      name: 'Zestia Greek Street Food — Clinton Township',
      url: 'https://gozestia.com/locations/',
      telephone: '+15863153090',
      priceRange: '$',
      servesCuisine: ['Greek', 'Mediterranean', 'Fast Casual'],
      menu: 'https://gozestia.com/menu/',
      acceptsReservations: false,
      address: {
        '@type': 'PostalAddress',
        streetAddress: '16656 19 Mile Rd',
        addressLocality: 'Clinton Township',
        addressRegion: 'MI',
        postalCode: '48038',
        addressCountry: 'US',
      },
      geo: { '@type': 'GeoCoordinates', latitude: 42.5917, longitude: -82.9266 },
      openingHoursSpecification: [
        { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '10:30', closes: '00:00' },
        { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday'], opens: '12:00', closes: '00:00' },
      ],
      parentOrganization: { '@id': 'https://gozestia.com/#organization' },
    },
    {
      '@type': 'WebSite',
      '@id': 'https://gozestia.com/#website',
      url: 'https://gozestia.com/',
      name: 'Zestia Greek Street Food',
      description: 'Fast casual healthy Greek street food in Metro Detroit.',
      publisher: { '@id': 'https://gozestia.com/#organization' },
    },
    {
      '@type': 'WebPage',
      '@id': 'https://gozestia.com/#webpage',
      url: 'https://gozestia.com/',
      name: 'Best Greek Food in Metro Detroit | Gyros, Bowls & Pitas | Zestia',
      description:
        "Zestia is Metro Detroit's best fast casual Greek restaurant. Authentic gyros, fresh bowls, pitas, wraps & salads. Healthy, halal, keto, vegan & gluten-free options. Order online — Warren, Grosse Pointe & Clinton Township.",
      inLanguage: 'en-US',
      isPartOf: { '@id': 'https://gozestia.com/#website' },
      about: { '@id': 'https://gozestia.com/#organization' },
    },
  ],
}




export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { env } = await getCloudflareContext({ async: true });
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>
        <ZorgoProvider apiKey={(env as Record<string, string>).ZORGO_API_KEY}>
          <Header />
          {children}
          <Footer />
        </ZorgoProvider>
      </body>
    </html>
  )
}