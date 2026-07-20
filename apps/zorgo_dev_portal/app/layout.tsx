import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { StoreMounter } from "@/components/StoreMounter";
import { ModalMounter } from "@/components/ModalMounter";
import { twMerge } from "tailwind-merge";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
	title: "Zorgo Dev Portal",
	description: "Internal developer portal for Zorgo",
	icons: {
		icon: "/branding/zurger-icon.png",
		shortcut: "/branding/zurger-icon.png",
		apple: "/branding/zurger-icon.png",
	},
};

export default function RootLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<html data-theme="mytheme" lang="en">
			<body
				className={twMerge(inter.className, "bg-darkerBg text-white")}
			>
				<StoreMounter />
				<ModalMounter />
				{children}
			</body>
		</html>
	);
}
