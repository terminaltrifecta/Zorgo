import type { ReactNode } from "react";

// One shell for /privacy and /terms. The document itself is a plain html string
// from ./legal, so the typography lives here as descendant utilities rather than
// on every element in the copy. Styling follows zorgotech.com's ".legal" rules.
//
// The html is package-authored, never user input, so setting it directly is safe.

export interface LegalPageProps {
	title: string;
	lastUpdated?: string;
	/** Document body, e.g. privacyPolicyHtml({ brand }). */
	html: string;
	/** Extra classes for the outer <main>, for per-site background or spacing. */
	className?: string;
	/** Rendered after the document, e.g. a contact block. */
	children?: ReactNode;
}

const TYPOGRAPHY = [
	"leading-[1.7]",
	"[&_h2]:text-[1.375rem] [&_h2]:font-semibold [&_h2]:leading-snug [&_h2]:mt-10 [&_h2]:mb-3",
	"[&_h3]:text-base [&_h3]:font-semibold [&_h3]:mt-6 [&_h3]:mb-2",
	"[&_p]:mb-4",
	"[&_ul]:mb-4 [&_ul]:pl-6 [&_ul]:list-disc",
	"[&_ol]:mb-4 [&_ol]:pl-6 [&_ol]:list-decimal",
	"[&_li]:mb-1.5",
	"[&_a]:underline",
	"[&_strong]:font-semibold",
].join(" ");

export function LegalPage({
	title,
	lastUpdated,
	html,
	className,
	children,
}: LegalPageProps) {
	return (
		<main className={`px-4 py-12 ${className ?? ""}`}>
			<article className={`mx-auto max-w-3xl ${TYPOGRAPHY}`}>
				<h1 className="text-[2rem] font-bold leading-tight mb-2">{title}</h1>
				{lastUpdated ? (
					<p className="opacity-60">Last Updated: {lastUpdated}</p>
				) : null}
				<div dangerouslySetInnerHTML={{ __html: html }} />
				{children}
			</article>
		</main>
	);
}
