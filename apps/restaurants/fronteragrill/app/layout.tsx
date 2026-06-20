
import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import React from "react";
import { ZorgoProvider } from "@zorgo-website-core/src";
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



export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html
			className={`dark ${kalam.variable}`}
			lang="en"
		>
			<head></head>
			<body>
				<ZorgoProvider apiKey={process.env.NEXT_PUBLIC_ZORGO_API_KEY}>
					<Navbar />
					<main className="site-shell">{children}</main>
				</ZorgoProvider>
				<Footer />
			</body>
		</html>
	);
}
