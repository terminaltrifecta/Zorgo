import type { ScaffoldOptions } from "../../../../types";

// The policy text itself lives in @zorgo/next/components (src/components/client/legal.ts),
// so updating the package updates every scaffolded site. Only the brand name and
// the "last updated" date are baked in here.
export default function generatePrivacyPage(opts: ScaffoldOptions) {
	if (!opts.includePrivacyPage) return;

	const today = new Date().toLocaleDateString("en-US", {
		year: "numeric",
		month: "long",
		day: "numeric",
	});

	return `import { LegalPage, privacyPolicyHtml } from "@zorgo/next/legal";

const BRAND = ${JSON.stringify(opts.franchiseName)};

export const metadata = {
    title: "Privacy Policy",
    description: \`How \${BRAND} handles your information.\`,
};

export default function PrivacyPage() {
    return (
        <LegalPage
            title="Privacy Policy"
            lastUpdated="${today}"
            html={privacyPolicyHtml({ brand: BRAND, lastUpdated: "${today}" })}
        />
    );
}
`;
}
