
import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import React from "react";
import { ZorgoProvider, fetchSiteToken } from "@zorgo-website-core/src";
import Navbar from "./components/Navbar/Navbar";
import Footer from "../components/ui/Footer";

const kalam = localFont({
	src: [
		{
			path: "../public/static/font/Kalam-Light.ttf",
			weight: "300",
			style: "normal",
		},
		{
			path: "../public/static/font/Kalam-Regular.ttf",
			weight: "400",
			style: "normal",
		},
		{
			path: "../public/static/font/Kalam-Bold.ttf",
			weight: "700",
			style: "normal",
		},
	],
	variable: "--font-body",
	display: "swap",
});

export const metadata: Metadata = {
	title: "Frontera Grill",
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
		<html
			className={`dark ${kalam.variable}`}
			lang="en"
		>
			<head></head>
			<body>
				<ZorgoProvider token={token}>
					<Navbar />
					<main className="site-shell">{children}</main>
				</ZorgoProvider>
				<Footer />
			</body>
		</html>
	);
}
