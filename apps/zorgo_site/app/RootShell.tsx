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
			{/* `contents` keeps the wrapper out of layout so the navbar's sticky
			    positioning still resolves against body; `print:hidden` overrides it
			    so site chrome stays out of printed/PDF'd legal pages. */}
			{!isDashboardPage && (
				<div className="contents print:hidden">
					<Navbar />
				</div>
			)}
			{children}
			{!isDashboardPage && (
				<div className="contents print:hidden">
					<Footer />
				</div>
			)}
		</>
	);
}
