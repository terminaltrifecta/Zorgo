export default function TermsPage() {
	return (
		<main className="min-h-screen bg-stone-50 px-6 py-12">
			<div className="mx-auto max-w-4xl rounded-[2rem] bg-white p-8 shadow-sm md:p-12 space-y-10">
				<div>
					<h1 className="text-3xl font-extrabold text-zestia-red-500 md:text-4xl">
						Terms of Service
					</h1>
					<p className="mt-2 text-sm text-stone-400">Last Updated: June 16, 2026</p>
				</div>

				{/* 1. Acceptance */}
				<section className="space-y-3">
					<h2 className="text-xl font-bold text-stone-800">1. Acceptance of Terms</h2>
					<p className="leading-7 text-stone-700">
						Welcome to the online ordering website of Zestia Greek Street Food
						(&quot;Zestia,&quot; &quot;we,&quot; &quot;us,&quot; or &quot;our&quot;). By accessing and using
						this website — including placing orders or catering requests through our
						online ordering system (the &quot;Website&quot;) — you agree to be bound by
						these Terms of Service (&quot;Terms&quot;). If you do not agree to these
						Terms, you must not use the Website.
					</p>
					<p className="leading-7 text-stone-700">
						This Website is provided by Zorgo Inc. (&quot;Zorgo&quot;) under contract with
						Zestia Greek Street Food for the purpose of menu browsing, order
						placement, and catering inquiries.
					</p>
				</section>

				{/* 2. Ordering */}
				<section className="space-y-3">
					<h2 className="text-xl font-bold text-stone-800">2. Ordering & Order Placement</h2>
					<p className="leading-7 text-stone-700">
						You can place orders through the Website by selecting menu items,
						specifying quantities and options, and proceeding through checkout. Your
						order constitutes an offer to purchase, subject to acceptance by the
						selected Zestia location. Orders are not confirmed until we begin
						preparing them.
					</p>
					<p className="leading-7 text-stone-700">
						Menu availability, pricing, location hours, and fulfillment timing may
						change without notice. If you need to modify or cancel a standard order,
						contact the store as quickly as possible. Once preparation has started,
						changes may not be possible.
					</p>
				</section>

				{/* 3. Catering — the anchor the checkout checkbox links to */}
				<section id="tos-consent" className="space-y-4 scroll-mt-8">
					<h2 className="text-xl font-bold text-stone-800">3. Catering Orders & Payment Authorization</h2>

					<div className="space-y-2">
						<h3 className="font-semibold text-stone-700">Card Storage and Delayed Charge</h3>
						<p className="leading-7 text-stone-700">
							When you place a catering order through this Website, you authorize
							Zestia Greek Street Food to securely store your payment card
							information through Stripe, our PCI-compliant payment processor.{" "}
							<strong>No charge is applied to your card at the time of submission.</strong>{" "}
							Your card information is held on file solely to facilitate a future
							charge upon order confirmation.
						</p>
					</div>

					<div className="space-y-2">
						<h3 className="font-semibold text-stone-700">When Your Card Will Be Charged</h3>
						<p className="leading-7 text-stone-700">
							Your card will be charged only when a Zestia team member reviews and
							confirms your catering order. The charge amount will reflect the total
							shown during checkout — calculated from your selected menu options,
							guest count, and any applicable add-ons — and is locked in at the
							time of your submission. Zestia reserves the right to contact you if
							any adjustment to the quoted price is required before confirming the
							order.
						</p>
					</div>

					<div className="space-y-2">
						<h3 className="font-semibold text-stone-700">Order Rejection</h3>
						<p className="leading-7 text-stone-700">
							If Zestia is unable to accommodate your catering request — for
							example, due to date unavailability or capacity constraints — your
							card will not be charged. You will be contacted to discuss
							alternatives or to close the inquiry.
						</p>
					</div>

					<div className="space-y-2">
						<h3 className="font-semibold text-stone-700">Cancellations Before Confirmation</h3>
						<p className="leading-7 text-stone-700">
							If you wish to cancel your catering order before Zestia has confirmed
							it (and before your card has been charged), please contact us as soon
							as possible using the contact information in the footer of this
							website. No charge will be applied.
						</p>
					</div>

					<div className="space-y-2">
						<h3 className="font-semibold text-stone-700">Cancellations After Confirmation</h3>
						<p className="leading-7 text-stone-700">
							Once your order has been confirmed and your card has been charged:
						</p>
						<ul className="list-disc pl-6 space-y-1 text-stone-700 leading-7">
							<li>
								Cancellations made <strong>more than 48 hours</strong> before your
								scheduled pickup date and time will receive a <strong>full refund</strong>.
							</li>
							<li>
								Cancellations made <strong>within 48 hours</strong> of your
								scheduled pickup date and time may receive a partial refund or no
								refund, at Zestia&apos;s sole discretion, depending on preparation
								costs already incurred.
							</li>
						</ul>
					</div>

					<div className="space-y-2">
						<h3 className="font-semibold text-stone-700">Payment Processing</h3>
						<p className="leading-7 text-stone-700">
							Payment is processed securely by Stripe, Inc. Zestia does not store
							your full card number, CVV, or other sensitive payment details. By
							submitting a catering order, you also agree to Stripe&apos;s terms of
							service and privacy policy, available at stripe.com/legal.
						</p>
					</div>

					<div className="space-y-2">
						<h3 className="font-semibold text-stone-700">Accuracy of Information</h3>
						<p className="leading-7 text-stone-700">
							You represent that all information provided in your catering request —
							including contact details, guest count, and requested date and time —
							is accurate and complete. Zestia is not responsible for errors in
							your order resulting from inaccurate information provided during
							checkout.
						</p>
					</div>
				</section>

				{/* 4. Payment */}
				<section className="space-y-3">
					<h2 className="text-xl font-bold text-stone-800">4. Pricing & Payment</h2>
					<p className="leading-7 text-stone-700">
						We strive to ensure all prices displayed on the Website are accurate.
						In the event of a pricing error, we reserve the right to refuse or
						cancel any orders placed at the incorrect price and will contact you
						with options or provide a refund. Payment processing for standard
						orders is handled by Stripe; by placing an order you authorize Stripe
						to charge your designated payment method for the total order amount.
					</p>
				</section>

				{/* 5. Allergens */}
				<section className="space-y-3">
					<h2 className="text-xl font-bold text-stone-800">5. Allergen & Dietary Information</h2>
					<p className="leading-7 text-stone-700">
						<strong>IMPORTANT:</strong> We provide information about ingredients and
						potential allergens to the best of our ability. However, our food
						preparation environment involves shared equipment and surfaces, and
						cross-contamination is possible.{" "}
						<strong>WE CANNOT GUARANTEE THE ABSENCE OF ANY ALLERGENS.</strong> If
						you have severe allergies or dietary restrictions, it is your
						responsibility to inform us before placing your order and to verify
						allergen information upon pickup. Zestia Greek Street Food is not
						responsible for any adverse reactions resulting from allergens or
						dietary restrictions.
					</p>
				</section>

				{/* 6. Disclaimers */}
				<section className="space-y-3">
					<h2 className="text-xl font-bold text-stone-800">6. Disclaimers & Limitation of Liability</h2>
					<p className="leading-7 text-stone-700">
						<strong>
							THE WEBSITE IS PROVIDED ON AN &quot;AS IS&quot; AND &quot;AS AVAILABLE&quot; BASIS
							WITHOUT WARRANTIES OF ANY KIND. WE DO NOT WARRANT THAT THE WEBSITE
							WILL BE ACCURATE, ERROR-FREE, OR UNINTERRUPTED.
						</strong>
					</p>
					<p className="leading-7 text-stone-700">
						<strong>
							TO THE MAXIMUM EXTENT PERMITTED BY LAW, IN NO EVENT SHALL ZESTIA
							GREEK STREET FOOD OR ZORGO INC. BE LIABLE FOR ANY INDIRECT,
							INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES. OUR
							AGGREGATE LIABILITY SHALL NOT EXCEED THE AMOUNT YOU PAID FOR THE
							ORDER GIVING RISE TO THE CLAIM, OR FIFTY US DOLLARS ($50.00),
							WHICHEVER IS GREATER.
						</strong>
					</p>
				</section>

				{/* 7. SMS — anchor used by the optional marketing checkbox */}
				<section id="sms-consent" className="space-y-3 scroll-mt-8">
					<h2 className="text-xl font-bold text-stone-800">7. Optional SMS Marketing Consent</h2>
					<p className="leading-7 text-stone-700">
						<strong>This consent is completely optional and is not required to place an order.</strong>{" "}
						If you choose to check the optional SMS marketing consent box during
						checkout, you are providing your express written consent to receive
						recurring automated marketing messages from Zestia Greek Street Food at
						the phone number provided, including promotions, coupons, and special
						offers.{" "}
						<strong>Consent is not a condition of purchase. Msg &amp; data rates may apply.</strong>{" "}
						You may opt out at any time by replying <strong>STOP</strong>. For
						help, reply <strong>HELP</strong>.
					</p>
				</section>

				{/* 8. Governing law */}
				<section className="space-y-3">
					<h2 className="text-xl font-bold text-stone-800">8. Governing Law</h2>
					<p className="leading-7 text-stone-700">
						These Terms shall be governed by the laws of the State of Michigan,
						without regard to its conflict of law principles. Any disputes shall
						first be addressed through good-faith informal negotiation directly with
						us.
					</p>
				</section>

				{/* 9. Changes */}
				<section className="space-y-3">
					<h2 className="text-xl font-bold text-stone-800">9. Changes to These Terms</h2>
					<p className="leading-7 text-stone-700">
						We reserve the right to modify these Terms at any time. Material
						changes will be reflected by an updated &quot;Last Updated&quot; date above.
						Your continued use of the Website after changes are posted constitutes
						acceptance of the modified Terms.
					</p>
				</section>

				{/* 10. Contact */}
				<section className="space-y-3">
					<h2 className="text-xl font-bold text-stone-800">10. Contact</h2>
					<p className="leading-7 text-stone-700">
						If you have any questions about these Terms, please contact us using
						the phone numbers or contact form listed on this website.
					</p>
				</section>
			</div>
		</main>
	);
}
