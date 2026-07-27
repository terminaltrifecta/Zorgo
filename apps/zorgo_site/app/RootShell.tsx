"use client";

import { usePathname } from "next/navigation";
import Navbar from "../components/navbar/navbar";
import Footer from "./footer";
import { pageCapability } from "@/utils/access";

export default function RootShell({ children }: { children: React.ReactNode }) {
	const path = usePathname();

	// Dashboard pages bring their own chrome (Sidebar and its footer). A page is
	// a dashboard page iff it is capability-gated, so this can't drift from the
	// route list the way a second hardcoded array did.
	const isDashboardPage = pageCapability(path ?? "") !== null;

	return (
		<>
			{!isDashboardPage && <Navbar />}
			{children}
			{!isDashboardPage && <Footer />}
		</>
	);
}
