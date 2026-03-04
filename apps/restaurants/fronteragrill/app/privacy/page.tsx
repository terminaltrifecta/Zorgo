import React from 'react';
import '../terms/TermsPage.css';

const PrivacyPage: React.FC = () => {
    return (
        <div className="terms-page-container">
            <div className="terms-content-wrapper">
                <h2 className="terms-main-heading">Frontera Grill – Privacy Policy</h2>
                <p className="terms-last-updated">Last Updated: February 24, 2026</p>

                <div className="terms-section">
                    <h3 className="terms-section-heading">1. Introduction</h3>
                    <p className="terms-paragraph">
                        Amigos Street Tacos and More LLC, operating as Frontera Grill (&quot;Frontera Grill,&quot; &quot;we,&quot; &quot;us,&quot; or &quot;our&quot;),
                        values your privacy. This Privacy Policy explains how we collect, use, store, and protect your personal
                        information when you use our online ordering website (the &quot;Website&quot;), which is operated on our behalf
                        by Zorgo LLC (&quot;Zorgo&quot;), our third-party technology provider.
                    </p>
                    <p className="terms-paragraph">
                        By using the Website and placing orders, you agree to the practices described in this Privacy Policy.
                        If you do not agree, please do not use the Website.
                    </p>
                </div>

                <div className="terms-section">
                    <h3 className="terms-section-heading">2. Information We Collect</h3>
                    <h4 className="terms-subsection-heading">Information You Provide</h4>
                    <p className="terms-paragraph">
                        When you place an order through our Website, we collect the following personal information:
                    </p>
                    <ul className="terms-list">
                        <li className="terms-list-item"><b>Name</b> (first and last name)</li>
                        <li className="terms-list-item"><b>Email address</b></li>
                        <li className="terms-list-item"><b>Phone number</b></li>
                        <li className="terms-list-item"><b>Order details</b>, including the food and beverage items you select, quantities, customizations, and order preferences</li>
                        <li className="terms-list-item"><b>Payment information</b>, which is processed securely by Stripe (our third-party payment processor) and is not stored on our servers</li>
                        <li className="terms-list-item"><b>Promotional preferences</b>, specifically whether you have opted in to receive marketing text messages</li>
                    </ul>

                    <h4 className="terms-subsection-heading">Information Collected Automatically</h4>
                    <p className="terms-paragraph">
                        When you visit our Website, certain information may be collected automatically through Vercel Analytics,
                        our website hosting and analytics provider. This may include general usage data such as page views and
                        site performance metrics. Vercel Analytics is privacy-focused and does not use cookies for tracking purposes.
                    </p>

                    <h4 className="terms-subsection-heading">Local Storage</h4>
                    <p className="terms-paragraph">
                        Our Website uses your browser&apos;s local storage to maintain your shopping cart contents and selected location
                        between visits. This data is stored locally on your device and is not transmitted to our servers until
                        you place an order.
                    </p>
                </div>

                <div className="terms-section">
                    <h3 className="terms-section-heading">3. How We Use Your Information</h3>
                    <p className="terms-paragraph">
                        We use your personal information for the following purposes:
                    </p>
                    <ul className="terms-list">
                        <li className="terms-list-item"><b>Order processing and fulfillment:</b> To process, prepare, and manage your food orders.</li>
                        <li className="terms-list-item"><b>Customer communication:</b> To contact you about your order status, confirm orders, and respond to inquiries.</li>
                        <li className="terms-list-item"><b>Order history:</b> Your food selections and order history are saved in our database and associated with your name and phone number so we can provide a better ordering experience.</li>
                        <li className="terms-list-item"><b>Food recommendations:</b> We may use your past order data and food selections to develop and improve a food recommendations algorithm designed to suggest menu items you may enjoy. This is based on your ordering patterns and preferences.</li>
                        <li className="terms-list-item"><b>Promotional messages (only with your consent):</b> If you voluntarily opt in by checking the SMS marketing consent box during checkout, we may send you promotional offers, coupons, and cart reminders via text message. This consent is entirely optional and is never required to place an order.</li>
                        <li className="terms-list-item"><b>Payment processing:</b> To securely process your payment through Stripe.</li>
                        <li className="terms-list-item"><b>Website improvement:</b> To analyze usage patterns and improve the performance and functionality of our Website.</li>
                    </ul>
                </div>

                <div className="terms-section">
                    <h3 className="terms-section-heading">4. Data Storage and Third-Party Services</h3>
                    <h4 className="terms-subsection-heading">Zorgo LLC (Technology Provider)</h4>
                    <p className="terms-paragraph">
                        Our Website is built and maintained by Zorgo LLC. Your personal information, including your name, phone number,
                        email address, and order history, is stored and processed by Zorgo LLC using Supabase, a secure cloud database
                        platform. This data is stored to facilitate order fulfillment, customer service, and the features described
                        in this Privacy Policy.
                    </p>

                    <h4 className="terms-subsection-heading">Stripe (Payment Processing)</h4>
                    <p className="terms-paragraph">
                        Payment information is processed securely by Stripe. We do not store your credit card numbers, debit card
                        numbers, or other sensitive payment details on our servers. Stripe&apos;s handling of your payment data is
                        governed by their own privacy policy, available at{" "}
                        <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">
                            stripe.com/privacy
                        </a>.
                    </p>

                    <h4 className="terms-subsection-heading">Vercel (Hosting and Analytics)</h4>
                    <p className="terms-paragraph">
                        Our Website is hosted on Vercel and uses Vercel Analytics to collect anonymous, aggregated usage metrics.
                        Vercel does not use cookies for tracking and does not collect personally identifiable information through
                        its analytics service.
                    </p>
                </div>

                <div className="terms-section">
                    <h3 className="terms-section-heading">5. Text Message Marketing</h3>
                    <p className="terms-paragraph">
                        <b>SMS marketing is completely optional and is never required to place an order or use the Website.</b>
                    </p>
                    <p className="terms-paragraph">
                        If you choose to opt in during checkout, you consent to receive recurring automated marketing messages
                        from Amigos Street Tacos and More LLC (operating as Frontera Grill) at the phone number you provide.
                        These messages may include promotions, special offers, coupons, and cart reminders.
                    </p>
                    <ul className="terms-list">
                        <li className="terms-list-item">Message and data rates may apply.</li>
                        <li className="terms-list-item">You may opt out at any time by replying <b>STOP</b> to any marketing message.</li>
                        <li className="terms-list-item">For help, reply <b>HELP</b> to any marketing message.</li>
                        <li className="terms-list-item">Consent is not a condition of purchase.</li>
                    </ul>
                    <p className="terms-paragraph">
                        We do not share your phone number with third parties for their own marketing purposes.
                    </p>
                </div>

                <div className="terms-section">
                    <h3 className="terms-section-heading">6. Data Sharing</h3>
                    <p className="terms-paragraph">
                        We do not sell your personal information to third parties. We share your information only with the
                        following parties, and only as necessary to operate the Website and fulfill your orders:
                    </p>
                    <ul className="terms-list">
                        <li className="terms-list-item"><b>Zorgo LLC:</b> Our technology provider, which stores and processes your data for order fulfillment and website operation.</li>
                        <li className="terms-list-item"><b>Stripe:</b> Our payment processor, which receives only the payment information necessary to complete your transaction.</li>
                        <li className="terms-list-item"><b>Vercel:</b> Our hosting provider, which may process anonymized analytics data.</li>
                    </ul>
                    <p className="terms-paragraph">
                        We may also disclose your information if required by law, regulation, legal process, or governmental request.
                    </p>
                </div>

                <div className="terms-section">
                    <h3 className="terms-section-heading">7. Data Retention</h3>
                    <p className="terms-paragraph">
                        We retain your personal information, including your name, phone number, email address, and order history,
                        for as long as necessary to provide our services, improve your ordering experience, and comply with legal
                        obligations. If you would like to request deletion of your data, please contact us using the information
                        provided below.
                    </p>
                </div>

                <div className="terms-section">
                    <h3 className="terms-section-heading">8. Data Security</h3>
                    <p className="terms-paragraph">
                        We take reasonable measures to protect your personal information from unauthorized access, disclosure,
                        alteration, and destruction. Data is stored in secure cloud infrastructure, payment processing is handled
                        by PCI-compliant providers (Stripe), and access to personal data is restricted to authorized personnel.
                        However, no method of transmission over the internet or method of electronic storage is completely secure,
                        and we cannot guarantee absolute security.
                    </p>
                </div>

                <div className="terms-section">
                    <h3 className="terms-section-heading">9. Your Rights</h3>
                    <p className="terms-paragraph">
                        Depending on your location, you may have the following rights regarding your personal information:
                    </p>
                    <ul className="terms-list">
                        <li className="terms-list-item"><b>Access:</b> You may request a copy of the personal information we hold about you.</li>
                        <li className="terms-list-item"><b>Correction:</b> You may request that we correct inaccurate or incomplete personal information.</li>
                        <li className="terms-list-item"><b>Deletion:</b> You may request that we delete your personal information, subject to certain legal exceptions.</li>
                        <li className="terms-list-item"><b>Opt-out of marketing:</b> You may opt out of SMS marketing at any time by replying STOP or by contacting us directly.</li>
                    </ul>
                    <p className="terms-paragraph">
                        To exercise any of these rights, please contact us using the information in the Contact section below.
                    </p>
                </div>

                <div className="terms-section">
                    <h3 className="terms-section-heading">10. Children&apos;s Privacy</h3>
                    <p className="terms-paragraph">
                        Our Website is not intended for use by individuals under the age of 13. We do not knowingly collect personal
                        information from children under 13. If we become aware that we have collected information from a child under
                        13 without parental consent, we will take steps to delete that information.
                    </p>
                </div>

                <div className="terms-section">
                    <h3 className="terms-section-heading">11. Changes to This Privacy Policy</h3>
                    <p className="terms-paragraph">
                        We reserve the right to update this Privacy Policy at any time. When we make changes, we will update the
                        &quot;Last Updated&quot; date at the top of this page. Your continued use of the Website after any changes are
                        posted constitutes your acceptance of the updated Privacy Policy.
                    </p>
                </div>

                <div className="terms-section">
                    <h3 className="terms-section-heading">12. Contact Us</h3>
                    <p className="terms-paragraph">
                        If you have any questions or concerns about this Privacy Policy, or if you wish to exercise your data
                        rights, please contact us at any of the phone numbers listed in the footer of this website.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default PrivacyPage;
