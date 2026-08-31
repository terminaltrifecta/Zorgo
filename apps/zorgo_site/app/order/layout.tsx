"use client";

import { usePathname } from "next/navigation";
import Sidebar from "@/components/sidebar";
import DashboardLoading from "@/app/(dashboard)/loading";
import { useChrome } from "@/hooks/useChrome";

/**
 * `/order/:id` serves a customer holding an emailed link and a signed-in franchise user
 * alike, so it sits outside the `(dashboard)` route group and cannot inherit that group's
 * sidebar. It picks its own instead: a session gets the dashboard nav and a way back to
 * `/orders`; a token holder gets the bare page, since dashboard chrome would be both
 * useless and misleading to them.
 *
 * Nothing renders until the session is known. Mounting the page first and wrapping it in
 * a sidebar afterwards would remount it — a second order fetch, and a flash of the wrong
 * chrome on the way.
 */
export default function OrderLayout({ children }: { children: React.ReactNode }) {
	const chrome = useChrome(usePathname() ?? "");

	if (chrome === "pending")
		return (
			<div className="relative min-h-screen bg-primaryBg">
				<DashboardLoading />
			</div>
		);

	if (chrome !== "dashboard") return <>{children}</>;

	return (
		<Sidebar>
			<div className="flex h-full min-h-0 min-w-0 flex-col overflow-y-auto bg-primaryBg">
				{children}
			</div>
		</Sidebar>
	);
}
