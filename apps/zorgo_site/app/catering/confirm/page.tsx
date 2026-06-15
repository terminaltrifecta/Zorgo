import { API_BASE_URL } from "@zorgo";

export default async function CateringConfirmPage({
	searchParams,
}: {
	searchParams: Promise<{ token?: string }>;
}) {
	const { token } = await searchParams;

	if (!token) {
		return <ConfirmResult success={false} message="No confirmation token found." />;
	}

	let success = false;
	let message = "";

	try {
		const res = await fetch(`${API_BASE_URL}/catering/confirm`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ token }),
			cache: "no-store",
		});

		const data = await res.json();
		success = res.ok;
		message = success ? "Your order has been confirmed." : (data.error ?? "Something went wrong.");
	} catch {
		message = "Could not reach the server. Please try again.";
	}

	return <ConfirmResult success={success} message={message} />;
}

function ConfirmResult({ success, message }: { success: boolean; message: string }) {
	return (
		<div className="flex min-h-screen items-center justify-center bg-primaryBg text-white">
			<div className="max-w-md text-center">
				<p className="text-2xl font-semibold">{success ? "Order Confirmed" : "Something went wrong"}</p>
				<p className="mt-2 text-white/60">{message}</p>
			</div>
		</div>
	);
}
