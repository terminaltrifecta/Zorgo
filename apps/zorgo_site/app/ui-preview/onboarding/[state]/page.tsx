"use client";

import { notFound, useParams } from "next/navigation";

import GuestStatePage from "../../../onboarding/components/guest-state";
import OnboardingStatePage from "../../../onboarding/components/onboarding-state";
import WaitStatePage from "../../../onboarding/components/wait-state";

const previewStates = ["guest", "onboarding", "wait"] as const;
type PreviewState = (typeof previewStates)[number];

function isPreviewState(value: string): value is PreviewState {
	return previewStates.includes(value as PreviewState);
}

export default function OnboardingStatePreviewPage() {
	const params = useParams();
	const rawState = params?.state;
	const state =
		typeof rawState === "string"
			? rawState
			: Array.isArray(rawState)
				? rawState[0]
				: "";

	if (!state || !isPreviewState(state)) {
		notFound();
	}

	switch (state) {
		case "guest":
			return <GuestStatePage />;
		case "onboarding":
			return <OnboardingStatePage />;
		case "wait":
			return <WaitStatePage />;
		default:
			notFound();
	}
}
