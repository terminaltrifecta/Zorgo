import type { Metadata } from "next"

// Metadata + structured data for /catering. Lives in a server-component layout so the
// client page.tsx (which uses hooks) stays untouched — Next only reads `metadata` exports
// from server components, and a client page can't have one.
export const metadata: Metadata = {
    title: "Greek Catering in Metro Detroit | Gyro Bar for Offices, Parties & Events | Zestia",
    description:
        "Order Greek catering in Metro Detroit from Zestia. Build-your-own gyro bar for corporate lunches, graduations, and parties — keto & vegan-friendly. Serving Warren, Grosse Pointe & Clinton Township. Order online in minutes.",
    alternates: { canonical: "/catering" },
    openGraph: {
        type: "website",
        siteName: "Zestia Greek Street Food",
        title: "Greek Catering in Metro Detroit | Zestia",
        description:
            "Build-your-own Greek gyro bar catering for offices, parties & events across Metro Detroit. Keto & vegan-friendly. Order online in minutes.",
        url: "https://gozestia.com/catering",
        locale: "en_US",
        images: [
            {
                url: "https://gozestia.com/wp-content/uploads/2024/03/Zestia-Social-Share-1200x630.png",
                width: 1200,
                height: 630,
                alt: "Zestia Greek catering — build-your-own gyro bar for events in Metro Detroit",
            },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: "Greek Catering in Metro Detroit | Zestia",
        description:
            "Greek gyro bar catering for offices, parties & events across Metro Detroit. Keto & vegan-friendly. Order online.",
    },
}

const cateringJsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": "https://gozestia.com/catering#service",
    serviceType: "Greek Catering",
    name: "Zestia Greek Catering",
    url: "https://gozestia.com/catering",
    description:
        "Build-your-own Greek gyro bar catering for offices, corporate lunches, graduations and parties across Metro Detroit. Keto, vegan and vegetarian options.",
    provider: { "@type": "Organization", "@id": "https://gozestia.com/#organization" },
    areaServed: [
        { "@type": "City", name: "Warren, MI" },
        { "@type": "City", name: "Grosse Pointe, MI" },
        { "@type": "City", name: "Clinton Township, MI" },
        { "@type": "AdministrativeArea", name: "Metro Detroit" },
    ],
    audience: { "@type": "Audience", audienceType: "Offices, corporate events, graduations, parties" },
}

export default function CateringLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(cateringJsonLd) }}
            />
            {children}
        </>
    )
}
