"use client";

import { usePathname } from "next/navigation";
import Navbar from "../components/navbar/navbar";
import Footer from "./footer";
import { useChrome } from "@/hooks/useChrome";

export default function RootShell({ children }: { children: React.ReactNode }) {
	const path = usePathname();

	// Dashboard pages bring their own chrome (Sidebar and its footer), so this only ever
	// renders the marketing set. A page is a dashboard page iff it is capability-gated or
	// a signed-in caller opened a dual-audience route, which is why the decision is a hook
	// over the session rather than a second hardcoded array of routes.
	const showMarketingChrome = useChrome(path ?? "") === "marketing";

	return (
		<>
			{/* `contents` keeps the wrapper out of layout so the navbar's sticky
			    positioning still resolves against body; `print:hidden` overrides it
			    so site chrome stays out of printed/PDF'd legal pages. */}
			{showMarketingChrome && (
				<div className="contents print:hidden">
					<Navbar />
				</div>
			)}
			{children}
			{showMarketingChrome && (
				<div className="contents print:hidden">
					<Footer />
				</div>
			)}
		</>
	);
}
