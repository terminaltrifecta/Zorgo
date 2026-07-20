import type { ScaffoldOptions } from "../../../../types";

// add bullshit tos here
export default function generateTermsPage(opts: ScaffoldOptions) {

    if (opts.includeTermsPage) {
        return `export default function TermsPage() {
            return (
                <div>
                    <h1>Terms of Service</h1>
                </div>
            )
        }`;
    }

}
