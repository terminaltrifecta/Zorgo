import type { ScaffoldOptions } from "../../../../types";

export default function generatePrivacyPage(opts: ScaffoldOptions) {

    if (opts.includePrivacyPage) {
        return `export default function PrivacyPage() {
            return (
                <div>
                    <h1>Privacy Policy</h1>
                </div>
            )
        }`;
    }

}
