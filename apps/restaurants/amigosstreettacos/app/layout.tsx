import type { Metadata } from "next";
import { Oswald } from "next/font/google";
import "./globals.css";
import Navbar from "./components/Navbar/Navbar";
import Footer from "./components/Footer/Footer";
import React from "react";
import { ZorgoProvider, fetchSiteToken } from "@zorgo-website-core/src";

const oswald = Oswald({
	subsets: ["latin"],
	variable: "--font-oswald",
});

export const metadata: Metadata = {
	title: "Amigos Street Tacos",
	description:
		"The best, most authentic Mexican food in the metro Detroit area!",
};

export default async function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	const token = await fetchSiteToken();
	return (
		<html className={`${oswald.variable}`} lang="en">
			<head></head>
			<body>
				<ZorgoProvider token={token}>
					<Navbar />
					<div className="spacer" />

					{children}
					<Footer />
				</ZorgoProvider>
			</body>
		</html>
	);
}
