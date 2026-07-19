import type { ScaffoldOptions } from "../../../types";

export default function generateLayout(opts: ScaffoldOptions): string {
	return `
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Header, Footer, ModalHost } from "./components";
import { CookieConsent } from "@zorgo/next/components";
export const metadata: Metadata = {
	title: "test-app",
};

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en">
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
