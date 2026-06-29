"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Navbar from "../components/navbar/navbar";
import Footer from "./footer";
import { menuItems, DASHBOARD_ROUTES } from "@/components/sidebar";

export default function RootShell({ children }: { children: React.ReactNode }) {
	const path = usePathname();
	const [isDevHost, setIsDevHost] = useState(false);

	useEffect(() => {
		setIsDevHost(window.location.hostname.startsWith("dev."));
	}, []);

	const isDashboardPage =
		menuItems.some((item) => path?.startsWith(item.route)) ||
		DASHBOARD_ROUTES.some((route) => path?.startsWith(route));
	const hideChrome = isDevHost || isDashboardPage;

	return (
		<>
			{!hideChrome && <Navbar />}
			{children}
			{!hideChrome && <Footer />}
		</>
	);
}
