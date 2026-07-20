"use client";

import { usePathname } from "next/navigation";
import Navbar from "../components/navbar/navbar";
import Footer from "./footer";
import { menuItems } from "@/components/sidebar";

export default function RootShell({ children }: { children: React.ReactNode }) {
	const path = usePathname();
	const isDashboardPage = menuItems.some((item) => path?.startsWith(item.route));

	return (
		<>
			{!isDashboardPage && <Navbar />}
			{children}
			{!isDashboardPage && <Footer />}
		</>
	);
}
