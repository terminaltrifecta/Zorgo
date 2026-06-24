export default function PrivacyPage() {
	return (
		<main className="min-h-screen bg-stone-50 px-6 py-12">
			<div className="mx-auto max-w-4xl rounded-[2rem] bg-white p-8 shadow-sm md:p-12">
				<h1 className="text-3xl font-extrabold text-zestia-red-500 md:text-4xl">
					Privacy Policy
				</h1>
				<p className="mt-6 leading-7 text-stone-700">
					Zestia Greek Street Food uses this website to present menu content and
					process online orders. When you place an order, we collect the
					information needed to prepare your food, contact you about your order,
					and process payment securely through our payment providers.
				</p>
				<p className="mt-4 leading-7 text-stone-700">
					This includes basic customer details such as your name, phone number,
					email address, order contents, and location selection. Cart data may
					also be stored locally in your browser to preserve your session between
					visits.
				</p>
				<p className="mt-4 leading-7 text-stone-700">
					If you have questions about how your information is used, please contact
					any Zestia location directly using the phone numbers listed on this
					website.
				</p>
			</div>
		</main>
	);
}
