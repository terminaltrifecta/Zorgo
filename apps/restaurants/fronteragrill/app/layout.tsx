
import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import React from "react";
import { ZorgoProvider } from "@zorgo-website-core/src";
import Navbar from "./components/Navbar/Navbar";
import Footer from "../components/ui/Footer";

const urbanist = localFont({
	src: "../public/static/font/Urbanist-VariableFont_wght.ttf",
	weight: "100 900",
	variable: "--font-brand",
	display: "swap",
});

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

const neatChalk = localFont({
	src: "../public/static/font/Neat Chalk.ttf",
	weight: "400",
	variable: "--font-display",
	display: "swap",
});

export const metadata: Metadata = {
	title: "Frontera Grill",
	description:
		"The best, most authentic Mexican food in the metro Detroit area!",
};



export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html
			className={`${urbanist.variable} ${kalam.variable} ${neatChalk.variable}`}
			lang="en"
		>
			<head></head>
			<body>
				<ZorgoProvider>
					<Navbar />
					<main className="site-shell">{children}</main>
				</ZorgoProvider>
				<Footer />
			</body>
		</html>
	);
}
