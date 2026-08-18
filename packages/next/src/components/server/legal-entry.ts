// Server-safe entry: the legal copy and its page shell. Kept out of the
// components bundle because that one carries a "use client" banner, and these
// pages are static server-rendered text.
export { LegalPage, type LegalPageProps } from "./LegalPage";
export {
	privacyPolicyHtml,
	termsOfUseHtml,
	type LegalOptions,
} from "./legal";
