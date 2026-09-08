import type { ReactNode } from "react";

// Every page under /order is a private view of one order — reached from an emailed
// link only. Nothing here belongs in an index, and robots.ts disallows the path as
// well for crawlers that never fetch the page.
export const metadata = {
	robots: { index: false, follow: false },
};

export default function OrderLayout({ children }: { children: ReactNode }) {
	return children;
}
