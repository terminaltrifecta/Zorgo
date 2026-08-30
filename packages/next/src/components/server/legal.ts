// The privacy policy and terms of use every Zorgo-built restaurant site ships.
// The wording is the same everywhere and only the brand changes, so it lives
// here as one source of truth: edit it once, bump the package, and every site
// picks it up. Rendered by <LegalPage>, which supplies the styling.
//
// Not legal advice, and not a per-restaurant document. A franchise with terms
// of its own should pass its own html to <LegalPage> instead.

export interface LegalOptions {
	/** Customer-facing brand, e.g. "Maverick's Pizza Hangar". */
	brand: string;
	/** Entity that signs the contract. Defaults to `brand`. */
	legalName?: string;
	/** Shown under the title, e.g. "August 18, 2026". */
	lastUpdated: string;
	/** Who hosts the site. Defaults to Cloudflare. */
	hostingProvider?: string;
	/** State whose law governs the terms. */
	governingState?: string;
}

interface Resolved extends Required<LegalOptions> { }

function resolve(o: LegalOptions): Resolved {
	return {
		brand: o.brand,
		legalName: o.legalName ?? o.brand,
		lastUpdated: o.lastUpdated,
		hostingProvider: o.hostingProvider ?? "Cloudflare",
		governingState: o.governingState ?? "Michigan",
	};
}

export function privacyPolicyHtml(options: LegalOptions): string {
	const { brand, legalName, hostingProvider } = resolve(options);
	return `
<section>
  <h2>1. Introduction</h2>
  <p>${legalName} ("${brand}," "we," "us," or "our") values your privacy. This Privacy Policy explains how we collect, use, store, and protect your personal information when you use our online ordering website (the "Website"), which is operated on our behalf by Zorgo Inc. ("Zorgo"), our third-party technology provider.</p>
  <p>By using the Website and placing orders, you agree to the practices described in this Privacy Policy. If you do not agree, please do not use the Website.</p>
</section>

<section>
  <h2>2. Information We Collect</h2>
  <h3>Information You Provide</h3>
  <p>When you place an order through our Website, we collect the following personal information:</p>
  <ul>
    <li><strong>Name</strong> (first and last name)</li>
    <li><strong>Email address</strong></li>
    <li><strong>Phone number</strong></li>
    <li><strong>Order details</strong>, including the food and beverage items you select, quantities, customizations, and order preferences</li>
    <li><strong>Payment information</strong>, which is processed securely by Stripe (our third-party payment processor) and is not stored on our servers</li>
    <li><strong>Promotional preferences</strong>, specifically whether you have opted in to receive marketing text messages</li>
  </ul>

  <h3>Information Collected Automatically</h3>
  <p>When you visit our Website, general usage data such as page views and site performance metrics may be collected by ${hostingProvider}, our hosting and analytics provider. This data is aggregated and is not used to identify you personally.</p>

  <h3>Local Storage</h3>
  <p>Our Website uses your browser's local storage to keep your shopping cart contents and selected location between visits. This data stays on your device and is not sent to our servers until you place an order.</p>
</section>

<section>
  <h2>3. How We Use Your Information</h2>
  <p>We use your personal information for the following purposes:</p>
  <ul>
    <li><strong>Order processing and fulfillment:</strong> To process, prepare, and manage your food orders.</li>
    <li><strong>Customer communication:</strong> To contact you about your order status, confirm orders, and respond to inquiries.</li>
    <li><strong>Order history:</strong> Your food selections and order history are saved in our database and associated with your name and phone number so we can provide a better ordering experience.</li>
    <li><strong>Food recommendations:</strong> We may use your past order data and food selections to develop and improve a food recommendations algorithm designed to suggest menu items you may enjoy. This is based on your ordering patterns and preferences.</li>
    <li><strong>Promotional messages (only with your consent):</strong> If you voluntarily opt in by checking the SMS marketing consent box during checkout, we may send you promotional offers, coupons, and cart reminders via text message. This consent is entirely optional and is never required to place an order.</li>
    <li><strong>Payment processing:</strong> To securely process your payment through Stripe.</li>
    <li><strong>Website improvement:</strong> To analyze usage patterns and improve the performance and functionality of our Website.</li>
  </ul>
</section>

<section>
  <h2>4. Data Storage and Third-Party Services</h2>
  <h3>Zorgo Inc. (Technology Provider)</h3>
  <p>Our Website is built and maintained by Zorgo Inc.. Your personal information, including your name, phone number, email address, and order history, is stored and processed by Zorgo Inc. using Supabase, a secure cloud database platform. This data is stored to facilitate order fulfillment, customer service, and the features described in this Privacy Policy.</p>

  <h3>Stripe (Payment Processing)</h3>
  <p>Payment information is processed securely by Stripe. We do not store your credit card numbers, debit card numbers, or other sensitive payment details on our servers. Stripe's handling of your payment data is governed by their own privacy policy, available at <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer">stripe.com/privacy</a>.</p>

  <h3>${hostingProvider} (Hosting and Analytics)</h3>
  <p>Our Website is hosted on ${hostingProvider}, which processes anonymous, aggregated usage metrics on our behalf and does not receive your order or contact details.</p>
</section>

<section>
  <h2>5. Text Message Marketing</h2>
  <p><strong>SMS marketing is completely optional and is never required to place an order or use the Website.</strong></p>
  <p>If you choose to opt in during checkout, you consent to receive recurring automated marketing messages from ${legalName} at the phone number you provide. These messages may include promotions, special offers, coupons, and cart reminders.</p>
  <ul>
    <li>Message and data rates may apply.</li>
    <li>You may opt out at any time by replying <strong>STOP</strong> to any marketing message.</li>
    <li>For help, reply <strong>HELP</strong> to any marketing message.</li>
    <li>Consent is not a condition of purchase.</li>
  </ul>
  <p>We do not share your phone number with third parties for their own marketing purposes.</p>
</section>

<section>
  <h2>6. Data Sharing</h2>
  <p>We do not sell your personal information to third parties. We share your information only with the following parties, and only as necessary to operate the Website and fulfill your orders:</p>
  <ul>
    <li><strong>Zorgo Inc.:</strong> Our technology provider, which stores and processes your data for order fulfillment and website operation.</li>
    <li><strong>Stripe:</strong> Our payment processor, which receives only the payment information necessary to complete your transaction.</li>
    <li><strong>${hostingProvider}:</strong> Our hosting provider, which may process anonymized analytics data.</li>
  </ul>
  <p>We may also disclose your information if required by law, regulation, legal process, or governmental request.</p>
</section>

<section>
  <h2>7. Data Retention</h2>
  <p>We retain your personal information, including your name, phone number, email address, and order history, for as long as necessary to provide our services, improve your ordering experience, and comply with legal obligations. If you would like to request deletion of your data, please contact us using the information provided below.</p>
</section>

<section>
  <h2>8. Data Security</h2>
  <p>We take reasonable measures to protect your personal information from unauthorized access, disclosure, alteration, and destruction. Data is stored in secure cloud infrastructure, payment processing is handled by PCI-compliant providers such as Stripe, and access to personal data is restricted to authorized personnel. No method of transmission over the internet or method of electronic storage is completely secure, so we cannot guarantee absolute security.</p>
</section>

<section>
  <h2>9. Your Rights</h2>
  <p>Depending on your location, you may have the following rights regarding your personal information:</p>
  <ul>
    <li><strong>Access:</strong> You may request a copy of the personal information we hold about you.</li>
    <li><strong>Correction:</strong> You may request that we correct inaccurate or incomplete personal information.</li>
    <li><strong>Deletion:</strong> You may request that we delete your personal information, subject to certain legal exceptions.</li>
    <li><strong>Opt-out of marketing:</strong> You may opt out of SMS marketing at any time by replying STOP or by contacting us directly.</li>
  </ul>
  <p>To exercise any of these rights, please contact us using the information in the Contact section below.</p>
</section>

<section>
  <h2>10. Children's Privacy</h2>
  <p>Our Website is not intended for use by individuals under the age of 13. We do not knowingly collect personal information from children under 13. If we become aware that we have collected information from a child under 13 without parental consent, we will take steps to delete that information.</p>
</section>

<section>
  <h2>11. Changes to This Privacy Policy</h2>
  <p>We reserve the right to update this Privacy Policy at any time. When we make changes, we will update the "Last Updated" date at the top of this page. Your continued use of the Website after any changes are posted constitutes your acceptance of the updated Privacy Policy.</p>
</section>

<section>
  <h2>12. Contact Us</h2>
  <p>If you have any questions or concerns about this Privacy Policy, or if you wish to exercise your data rights, please contact us at any of the phone numbers listed in the footer of this website.</p>
</section>
`.trim();
}

export function termsOfUseHtml(options: LegalOptions): string {
	const { brand, legalName, governingState } = resolve(options);
	const upper = legalName.toUpperCase();
	return `
<section>
  <h2>1. Acceptance of Terms</h2>
  <p>Welcome to the online ordering website of ${legalName} ("${brand}," "we," "us," or "our"). By accessing and using our website, including placing orders through our online ordering system (the "Website"), you agree to be bound by these Terms of Use ("Terms"). If you do not agree to these Terms, you must not use the Website.</p>
</section>

<section>
  <h2>2. Website Use and Access</h2>
  <h3>Permitted Use</h3>
  <p>The Website is provided by Zorgo Inc. ("Zorgo") under contract with ${brand}. It is for your personal, non-commercial use to browse our menu, place online orders for food and beverages offered by ${brand}, and access related information.</p>
  <h3>Data Storage for Order Fulfillment</h3>
  <p>To facilitate online ordering and fulfill your orders, Zorgo Inc., our third-party service provider, will store and process certain user data. This data may include your name, email address, phone number, order history, and delivery information as necessary to process and manage your orders effectively. By using this Website and placing orders, you consent to the storage and processing of your data by Zorgo Inc. for the purpose of order fulfillment and related customer service. Details about data handling practices are further described in our Privacy Policy.</p>
  <h3 id="tos-consent">Required Consent for Order Processing</h3>
  <p>By placing an order through our Website, you are required to agree to our Terms of Service and Privacy Policy. This consent is necessary for us to process your order, handle your payment, and fulfill your request. You cannot place an order without accepting these terms.</p>
  <h3 id="sms-consent">Optional Text Message Consent (Marketing)</h3>
  <p><strong>This consent is completely optional and is not required to place an order.</strong> If you choose to check the optional SMS marketing consent box during checkout, you are providing your <strong>express written consent</strong> to receive <strong>recurring automated marketing messages</strong> from ${legalName} at the phone number provided, including promotions, coupons, and cart reminders. <strong>Consent is not a condition of purchase. Msg &amp; data rates may apply.</strong> You may opt out at any time by replying <strong>STOP</strong>. For help, reply <strong>HELP</strong>.</p>
  <h3>Prohibited Uses</h3>
  <ul>
    <li>Use the Website for any unlawful purpose.</li>
    <li>Attempt to gain unauthorized access to any portion of the Website, server, or related systems or networks.</li>
    <li>Interfere with or disrupt the operation of the Website or the servers or networks used to make the Website available.</li>
    <li>Use any robot, spider, scraper, or other automated means to access the Website without express written permission.</li>
    <li>Transmit any viruses, worms, or other malicious code.</li>
    <li>Misrepresent your identity or provide false information when using the Website.</li>
  </ul>
</section>

<section>
  <h2>3. Ordering System and Order Placement</h2>
  <h3>Ordering Process</h3>
  <p>You can place orders through the Website by selecting menu items, specifying quantities and options, and proceeding through the online checkout process.</p>
  <h3>Order as Offer</h3>
  <p>Your order placement through the Website constitutes an offer to purchase the selected items from ${brand}. All orders are subject to acceptance by us.</p>
  <h3>Order Confirmation</h3>
  <p>After you place an order, you will receive an order confirmation, typically via email or on the Website. This confirmation does not guarantee acceptance of your order but confirms that we have received it. Acceptance of your order and the formation of a contract between you and ${brand} will occur when we begin preparing your order.</p>
  <h3>Order Modifications, Cancellations, and Refunds</h3>
  <ul>
    <li>You may be able to modify or cancel your order before it is prepared. Contact us immediately if you need changes.</li>
    <li>Once preparation has begun, modifications or cancellations may not be possible.</li>
    <li>If an order is cancelled before preparation begins, you will receive a full refund via your original payment method. For orders cancelled after preparation has started, refunds may be issued at our sole discretion. If you are dissatisfied with your order, please contact us immediately.</li>
    <li>Our policies on modifications, cancellations, and refunds are subject to change and will be communicated at the time of order placement or confirmation.</li>
  </ul>
</section>

<section>
  <h2>4. Pricing and Payment</h2>
  <h3>Pricing Accuracy</h3>
  <p>We strive to ensure that all prices displayed on the Website are accurate. However, errors may occur. In the event of a pricing error, we reserve the right to refuse or cancel any orders placed at the incorrect price, even if your order has been confirmed. If we discover a pricing error after confirmation, we will contact you for instructions or cancel your order and provide a refund.</p>
  <h3>Payment Methods</h3>
  <p>We accept online payments through major credit and debit cards. Payment processing is handled securely by Stripe, a third-party payment processor. By placing an order, you authorize Stripe to charge your designated payment method for the total order amount, including applicable taxes and fees.</p>
  <h3>Sales Tax and Fees</h3>
  <p>Prices displayed on the Website do not include sales tax, which is applied at checkout. Delivery fees or other service charges, if applicable, will be added to the total during the checkout process. Zorgo will charge a 2% upcharge to your order to facilitate operation costs.</p>
</section>

<section>
  <h2>5. Menu and Product Information</h2>
  <h3>Menu Accuracy</h3>
  <p>We make reasonable efforts to ensure that menu descriptions, photographs, ingredient lists, and other product information on the Website are accurate and up to date. However, menu items, ingredients, and availability are subject to change without notice.</p>
  <h3>Availability</h3>
  <p>All menu items are subject to availability. If an item you order is out of stock, we will notify you and may offer substitutions or remove the item from your order and adjust the total price.</p>
  <h3>Allergen and Dietary Information Disclaimer</h3>
  <p><strong>IMPORTANT, PLEASE READ CAREFULLY:</strong> We provide information about ingredients and potential allergens to the best of our ability. However, our food preparation environment involves shared equipment and surfaces, and cross-contamination is possible. <strong>WE CANNOT GUARANTEE THE ABSENCE OF ANY ALLERGENS.</strong> If you have severe allergies or dietary restrictions, it is your responsibility to inform us <strong>BEFORE</strong> placing your order and to verify allergen information upon pickup or delivery. ${legalName} is not responsible for any adverse reactions resulting from allergies or dietary restrictions.</p>
</section>

<section>
  <h2>6. Intellectual Property</h2>
  <h3>Website Content Ownership</h3>
  <p>The Website and its entire contents, features, and functionality are owned by ${legalName} and/or Zorgo Inc. and are protected by applicable laws.</p>
  <h3>Limited License</h3>
  <p>We grant you a limited, non-exclusive, non-transferable, revocable license to access and use the Website solely for the purpose of browsing our menu and placing orders for personal, non-commercial use in accordance with these Terms.</p>
  <h3>Restrictions on Use</h3>
  <p>You must not reproduce, distribute, modify, create derivative works of, publicly display, publicly perform, republish, download, store, or transmit any of the material on our Website except as is incidental to normal Website browsing and use. You must not use any ${brand} trademarks, logos, or service marks without our prior written consent.</p>
</section>

<section>
  <h2>7. Disclaimers and Limitations of Liability</h2>
  <h3>Website Provided "As Is"</h3>
  <p><strong>THE WEBSITE IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS, WITHOUT ANY WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING, BUT NOT LIMITED TO, WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.</strong></p>
  <h3>No Warranty of Accuracy</h3>
  <p><strong>WE DO NOT WARRANT THAT THE WEBSITE OR ITS CONTENT WILL BE ACCURATE, RELIABLE, ERROR-FREE, OR UNINTERRUPTED, THAT DEFECTS WILL BE CORRECTED, OR THAT THE WEBSITE OR THE SERVER THAT MAKES IT AVAILABLE ARE FREE OF VIRUSES OR OTHER HARMFUL COMPONENTS.</strong></p>
  <h3>Limitation of Liability</h3>
  <p><strong>TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL ${upper} OR ZORGO LLC BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS OR REVENUES, WHETHER INCURRED DIRECTLY OR INDIRECTLY, RESULTING FROM ANY USE OF OR INABILITY TO USE THE WEBSITE, UNAUTHORIZED ACCESS, OR OTHER CAUSES DESCRIBED IN THESE TERMS.</strong></p>
  <h3>Maximum Liability</h3>
  <p><strong>IN NO EVENT SHALL THE AGGREGATE LIABILITY OF ${upper} AND ZORGO LLC EXCEED THE AMOUNT YOU PAID FOR THE ORDER GIVING RISE TO THE CLAIM, OR FIFTY US DOLLARS ($50.00), WHICHEVER IS GREATER.</strong></p>
  <h3>Website Availability</h3>
  <p>We do not guarantee continuous, uninterrupted, or secure access to our Website, and operation may be interfered with by factors outside our control.</p>
</section>

<section>
  <h2>8. Dispute Resolution and Waiver of Legal Action</h2>
  <h3>Mandatory Informal Resolution Only</h3>
  <p><strong>PLEASE READ THIS SECTION CAREFULLY. IT AFFECTS YOUR LEGAL RIGHTS.</strong> By accessing or using this Website, you agree that any dispute, claim, or controversy arising out of or relating to these Terms, the Website, or your relationship with ${legalName} or Zorgo Inc. shall be resolved <strong>exclusively through good-faith informal negotiation directly with us.</strong></p>
  <h3>Waiver of Right to Sue</h3>
  <p><strong>YOU HEREBY KNOWINGLY, VOLUNTARILY, AND INTENTIONALLY WAIVE YOUR RIGHT TO COMMENCE OR PARTICIPATE IN ANY LEGAL ACTION, LAWSUIT, ARBITRATION, OR ADMINISTRATIVE PROCEEDING</strong> against ${legalName}, Zorgo Inc., or their respective affiliates, officers, directors, or employees arising out of or relating to these Terms or your use of the Website. You agree that your <strong>sole and exclusive remedy</strong> for any dissatisfaction or dispute is to contact us directly to seek a resolution.</p>
  <h3>Class Action Waiver</h3>
  <p><strong>YOU FURTHER AGREE TO WAIVE ANY RIGHT TO PARTICIPATE IN A CLASS ACTION, COLLECTIVE ACTION, OR REPRESENTATIVE PROCEEDING</strong> against us. All disputes must be addressed on an individual basis solely through direct communication with us.</p>
  <h3>Governing Law</h3>
  <p>These Terms of Use shall be governed by the laws of the State of ${governingState}, without regard to its conflict of law principles.</p>
</section>

<section>
  <h2>9. Changes to Terms of Use</h2>
  <p>We reserve the right to modify these Terms of Use at any time. We will notify you of any material changes by posting the updated Terms on the Website and updating the "Last Updated" date. Your continued use of the Website after any changes are posted constitutes acceptance of the modified Terms.</p>
</section>

<section>
  <h2>10. Contact Information</h2>
  <p>If you have any questions or concerns about these Terms of Use or the Website, please contact us at any of the contact phone numbers listed in the footer of this website.</p>
</section>

<section>
  <h2>11. Indemnification</h2>
  <p>You agree to indemnify, defend, and hold harmless ${legalName}, Zorgo Inc., and their respective officers, directors, employees, agents, licensors, and suppliers from and against any claims, liabilities, damages, losses, and expenses arising out of or in any way connected with your access to or use of the Website, any violation of these Terms, or any activity related to your account.</p>
</section>

<section>
  <h2>12. Severability</h2>
  <p>If any provision of these Terms is found to be invalid or unenforceable, the remaining provisions shall remain in full force and effect, and the invalid or unenforceable provision shall be replaced by a valid, enforceable provision that most closely reflects the parties' original intent.</p>
</section>

<section>
  <h2>13. Force Majeure</h2>
  <p>Neither ${legalName}, Zorgo Inc., nor their affiliates shall be liable for any delay or failure in performance caused by events or circumstances beyond their reasonable control, including but not limited to acts of God, natural disasters, labor disputes, or governmental actions.</p>
</section>
`.trim();
}
