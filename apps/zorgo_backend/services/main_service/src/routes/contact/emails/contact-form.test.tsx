import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import { CONTACT_FORM_EMAIL_NAMES, ContactFormEmail } from "./contact-form";

const baseProps = {
	franchiseName: "Zestia",
	primaryColor: "#e85d26",
	category: "questions" as const,
	firstName: "Jane",
	lastName: "Doe",
	email: "jane@example.com",
	phone: "(586) 313-2480",
	subject: "Question about catering",
	message: "Do you cater weddings?",
};

describe("ContactFormEmail", () => {
	it("applies the franchise name and brand color", async () => {
		const html = await render(ContactFormEmail(baseProps));
		expect(html).toContain("Zestia");
		expect(html).toContain("#e85d26");
	});

	it("labels the body kicker from the submission category", async () => {
		const careers = await render(ContactFormEmail({ ...baseProps, category: "careers" }));
		expect(careers).toContain(CONTACT_FORM_EMAIL_NAMES.careers);

		const questions = await render(ContactFormEmail({ ...baseProps, category: "questions" }));
		expect(questions).toContain(CONTACT_FORM_EMAIL_NAMES.questions);
	});

	it("includes all the required contact fields", async () => {
		const html = await render(ContactFormEmail(baseProps));
		expect(html).toContain("Jane Doe");
		expect(html).toContain("jane@example.com");
		expect(html).toContain("(586) 313-2480");
		expect(html).toContain("Question about catering");
		expect(html).toContain("Do you cater weddings?");
	});

	it("shows the location only when one is provided", async () => {
		const withLocation = await render(ContactFormEmail({ ...baseProps, location: "Warren" }));
		expect(withLocation).toContain("Warren");

		const withoutLocation = await render(ContactFormEmail(baseProps));
		expect(withoutLocation).not.toContain("Location");
	});
});
