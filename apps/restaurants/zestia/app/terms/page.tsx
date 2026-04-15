export default function TermsPage() {
	return (
		<main className="min-h-screen bg-stone-50 px-6 py-12">
			<div className="mx-auto max-w-4xl rounded-[2rem] bg-white p-8 shadow-sm md:p-12">
				<h1 className="text-3xl font-extrabold text-zestia-red-500 md:text-4xl">
					Terms of Service
				</h1>
				<p className="mt-6 leading-7 text-stone-700">
					By using Zestia&apos;s online ordering experience, you agree to provide
					accurate information, submit lawful orders only, and pay all charges
					associated with your purchase.
				</p>
				<p className="mt-4 leading-7 text-stone-700">
					Menu availability, pricing, location hours, and fulfillment timing may
					change without notice. Orders are subject to acceptance by the selected
					Zestia location.
				</p>
				<p className="mt-4 leading-7 text-stone-700">
					If you need to modify or cancel an order, contact the store as quickly
					as possible. Once preparation has started, changes may not be possible.
				</p>
			</div>
		</main>
	);
}
