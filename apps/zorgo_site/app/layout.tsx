import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "./navbar";
import Footer from "./footer";
import { StoreMounter } from "@/components/StoreMounter";
import { ModalMounter } from "@/components/ModalMounter";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
	title: "Zorgo",
	description:
		"Magic meets restaurants. The single ecosystem that manages all technology your restaurant needs to be elite. Manage your restaurant or learn more about Zorgo products here.",
};

export default function RootLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<html data-theme="mytheme" lang="en">
			<body className={inter.className}>
				<StoreMounter />
				<ModalMounter />
				<Navbar />
				{children}
				<Footer />
			</body>
		</html>
	);
}
