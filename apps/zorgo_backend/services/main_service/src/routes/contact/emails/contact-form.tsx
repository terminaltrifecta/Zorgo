import * as React from "react";
import type { ContactCategory } from "@zorgo/universal/schemas/userSettingsSchema";
import { EmailLayout, EmailProse, EmailRow, EmailSection } from "@zorgo/backend/emails/components";

// One name per submission category — same source the route uses to build the subject,
// so the body kicker and the subject can't drift apart. See invite-manager.mjs's
// --categories flag and franchiseFeatureConfigs.ts for how a franchise adds another one.
export const CONTACT_FORM_EMAIL_NAMES: Record<ContactCategory, string> = {
	careers: "Careers Request",
	questions: "General Inquiry Request",
};

export interface ContactFormEmailProps {
	franchiseName: string;
	primaryColor: string;
	category: ContactCategory;
	firstName: string;
	lastName: string;
	email: string;
	phone: string;
	subject: string;
	message: string;
	location?: string;
}

export function ContactFormEmail({
	franchiseName,
	primaryColor,
	category,
	firstName,
	lastName,
	email,
	phone,
	subject,
	message,
	location,
}: ContactFormEmailProps) {
	return (
		<EmailLayout
			title={subject || `Message from ${firstName} ${lastName}`}
			preview={`New message from ${firstName} ${lastName}`}
			label={CONTACT_FORM_EMAIL_NAMES[category]}
			franchiseName={franchiseName}
			primaryColor={primaryColor}
		>
			<EmailSection label="From">
				<EmailRow label="Name" value={`${firstName} ${lastName}`} />
				<EmailRow label="Email" value={email} />
				<EmailRow label="Phone" value={phone} />
				{location ? <EmailRow label="Location" value={location} /> : null}
				<EmailRow label="Subject" value={subject} last />
			</EmailSection>

			<EmailProse paragraphs={[message]} />
		</EmailLayout>
	);
}

export default ContactFormEmail;
