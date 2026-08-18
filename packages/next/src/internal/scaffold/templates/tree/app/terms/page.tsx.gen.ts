import type { ScaffoldOptions } from "../../../../types";

// See privacy/page.tsx.gen.ts — the terms text is shipped by the package.
export default function generateTermsPage(opts: ScaffoldOptions) {
	if (!opts.includeTermsPage) return;

	const today = new Date().toLocaleDateString("en-US", {
		year: "numeric",
		month: "long",
		day: "numeric",
	});

	return `import { LegalPage, termsOfUseHtml } from "@zorgo/next/legal";

const BRAND = ${JSON.stringify(opts.franchiseName)};

export const metadata = {
    title: "Terms of Service",
    description: \`Terms for ordering online from \${BRAND}.\`,
};

export default function TermsPage() {
    return (
        <LegalPage
            title="Online Ordering Terms of Use"
            lastUpdated="${today}"
            html={termsOfUseHtml({ brand: BRAND, lastUpdated: "${today}" })}
        />
    );
}
`;
}
