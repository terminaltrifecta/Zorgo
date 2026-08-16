"use client";

import { useState } from "react";
import Link from "next/link";
import Check from "lucide-react/icons/check";
import MessageSquare from "lucide-react/icons/message-square";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import TextInput from "@/components/ui/text-input";

// Mockup for the Twilio 10DLC campaign submission: the web-form opt-in a staff member
// sees in their Zorgo notification settings. Local state only — nothing is sent, and no
// number is verified. The real implementation is task 4e in the staff-SMS handoff.

const LOCATIONS = [
	{ id: 1, name: "Amigos Street Tacos — Downtown" },
	{ id: 2, name: "Amigos Street Tacos — Northgate" },
	{ id: 3, name: "Frontera Grill — Riverside" },
] as const;

const format = (digits: string) => {
	const d = digits.replace(/\D/g, "").slice(0, 10);
	if (d.length <= 3) return d;
	if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
	return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
};

function Panel({ children }: { children: React.ReactNode }) {
	return (
		<div className="rounded-2xl border border-faintWhite bg-lighterBg/40 p-5 sm:p-6">
			{children}
		</div>
	);
}

export default function SmsOptInPreviewPage() {
	const [phone, setPhone] = useState("");
	const [consent, setConsent] = useState(false);
	const [locationIds, setLocationIds] = useState<number[]>([1]);
	const [step, setStep] = useState<"form" | "verify" | "done">("form");
	const [code, setCode] = useState("");

	const toggleLocation = (id: number) =>
		setLocationIds((ids) =>
			ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
		);

	const ready = phone.replace(/\D/g, "").length === 10 && consent && locationIds.length > 0;

	return (
		<div className="min-h-screen bg-primaryBg px-4 py-12 text-white sm:py-16">
			<div className="mx-auto flex w-full max-w-xl flex-col gap-8">
				<div className="flex flex-col gap-2">
					<div className="flex items-center gap-3 text-2xl font-semibold tracking-tight sm:text-3xl">
						<MessageSquare className="h-7 w-7 text-white/80" aria-hidden="true" />
						Notification settings
					</div>
					<p className="text-white/60">
						Choose how Zorgo reaches you about catering orders at the locations you
						work.
					</p>
				</div>

				{step === "form" ? (
					<Panel>
						<h2 className="text-base font-semibold">Text message alerts</h2>
						<p className="mt-1 text-sm text-white/50">
							Optional. You can turn this off at any time.
						</p>

						<div className="mt-6">
							<TextInput
								name="Mobile number"
								type="tel"
								placeholder="(555) 123-4567"
								value={phone}
								onChange={(value) => setPhone(format(value))}
							/>
							<p className="mt-2 text-xs text-white/40">
								U.S. mobile numbers only. We&apos;ll text you a code to confirm
								it&apos;s yours.
							</p>
						</div>

						<div className="mt-6">
							<p className="mb-2 text-sm font-medium text-white/60">
								Alert me about these locations
							</p>
							<div className="overflow-hidden rounded-xl border border-white/10">
								{LOCATIONS.map((location, i) => (
									<label
										key={location.id}
										className={`flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-white/5 ${
											i > 0 ? "border-t border-white/10" : ""
										}`}
									>
										<Checkbox
											checked={locationIds.includes(location.id)}
											onCheckedChange={() => toggleLocation(location.id)}
											className="border-white/40"
										/>
										<span className="text-sm">{location.name}</span>
									</label>
								))}
							</div>
						</div>

						<div className="mt-6 rounded-xl border border-white/10 bg-primaryBg/60 p-4">
							<label className="flex cursor-pointer items-start gap-3">
								<Checkbox
									checked={consent}
									onCheckedChange={(value) => setConsent(value === true)}
									className="mt-0.5 border-white/40"
								/>
								<span className="flex flex-col gap-2">
									<span className="text-sm font-medium">
										Yes, text me catering order alerts from Zorgo Inc at the
										number above.
									</span>
									<span className="text-xs leading-relaxed text-white/50">
										You&apos;ll receive operational alerts when a catering order
										is placed, changed, or cancelled at the locations you
										selected, plus a one-time code to verify your number.
										Message frequency varies. Message and data rates may apply.
										Reply STOP to cancel or HELP for help at any time. Consent
										is not a condition of employment or of any purchase. See our{" "}
										<Link href="/tc" className="underline hover:text-white">
											SMS Terms &amp; Conditions
										</Link>{" "}
										and{" "}
										<Link
											href="/privacy-policy"
											className="underline hover:text-white"
										>
											Privacy Policy
										</Link>
										.
									</span>
								</span>
							</label>
						</div>

						<Button
							variant="zirple"
							size="lg"
							disabled={!ready}
							onClick={() => setStep("verify")}
							className="mt-6 w-full disabled:opacity-40"
						>
							Yes, sign me up!
						</Button>
					</Panel>
				) : null}

				{step === "verify" ? (
					<Panel>
						<h2 className="text-base font-semibold">Confirm your number</h2>
						<p className="mt-1 text-sm text-white/50">
							We texted a 6-digit code to {phone}. Enter it to finish signing up.
						</p>

						<div className="mt-6">
							<TextInput
								name="Verification code"
								type="tel"
								placeholder="123456"
								value={code}
								onChange={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
							/>
						</div>

						<div className="mt-6 flex gap-3">
							<Button
								variant="zirple"
								size="lg"
								disabled={code.length !== 6}
								onClick={() => setStep("done")}
								className="flex-1 disabled:opacity-40"
							>
								Verify and turn on alerts
							</Button>
							<Button
								variant="ghost"
								size="lg"
								onClick={() => setStep("form")}
								className="text-white/60 hover:bg-white/5 hover:text-white"
							>
								Back
							</Button>
						</div>
					</Panel>
				) : null}

				{step === "done" ? (
					<Panel>
						<div className="flex items-start gap-3">
							<span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-500/20">
								<Check className="h-4 w-4 text-green-300" aria-hidden="true" />
							</span>
							<div className="flex min-w-0 flex-col gap-1">
								<h2 className="text-base font-semibold">Text alerts are on</h2>
								<p className="text-sm text-white/50">
									{phone} is verified. You&apos;ll get a text when a catering order
									comes in at{" "}
									{LOCATIONS.filter((l) => locationIds.includes(l.id))
										.map((l) => l.name)
										.join(", ")}
									.
								</p>
							</div>
						</div>

						<p className="mt-6 text-xs leading-relaxed text-white/40">
							Message frequency varies. Message and data rates may apply. Reply STOP
							to any message to cancel, or HELP for help.{" "}
							<Link href="/tc" className="underline hover:text-white/70">
								SMS Terms &amp; Conditions
							</Link>{" "}
							·{" "}
							<Link href="/privacy-policy" className="underline hover:text-white/70">
								Privacy Policy
							</Link>
						</p>

						<Button
							variant="ghost"
							size="lg"
							onClick={() => {
								setStep("form");
								setConsent(false);
								setCode("");
							}}
							className="mt-4 w-full text-white/60 hover:bg-white/5 hover:text-white"
						>
							Turn off text alerts
						</Button>
					</Panel>
				) : null}
			</div>
		</div>
	);
}
