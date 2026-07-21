import type { ScaffoldOptions } from "../../../types";

export default function generateLayout(opts: ScaffoldOptions): string {
	return `
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Header, Footer, ModalHost } from "./components";
import { CookieConsent } from "@zorgo/next/components";
import { restaurantJsonLd } from "../lib/generated/jsonld";
export const metadata: Metadata = {
	// resolves relative URLs (canonicals, the auto-injected opengraph-image) to absolute.
	// || (not ??) so an empty NEXT_PUBLIC_SITE_URL — a site piloted before its URL is
	// set — falls back too; new URL("") throws and would break the build/deploy.
	metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
	title: {
		default: ${JSON.stringify(opts.projectName)},
		template: ${JSON.stringify(`%s | ${opts.projectName}`)},
	},
	description: ${JSON.stringify(`Order online from ${opts.projectName}.`)},
	openGraph: {
		type: "website",
		siteName: ${JSON.stringify(opts.projectName)},
		locale: "en_US",
	},
	twitter: {
		card: "summary_large_image",
	},
};

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en">
			<head>
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{ __html: JSON.stringify(restaurantJsonLd) }}
				/>
			</head>
			<body className="min-h-screen flex flex-col bg-background text-foreground">
				<Header />
				<main className="flex-1">
					{children}
				</main>
				<Footer />
				<ModalHost />
				<CookieConsent />
			</body>
		</html>
	)}

`;
}
