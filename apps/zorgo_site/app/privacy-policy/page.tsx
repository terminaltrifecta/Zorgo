export default function PrivacyPolicyPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <article className="prose lg:prose-xl max-w-none">
        <h1>Privacy Policy for Zorgo App</h1>
        <p className="text-muted-foreground">
          Effective Date: 5/26/25<br />
          Last Updated: {new Date('2025-05-26').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
        
        <div className="mt-8 space-y-6">
          <section>
            <h2>1. Introduction</h2>
            <p>
              Welcome to Zorgo (&quot;App&quot;), provided by Zorgo LLC (&quot;we,&quot; &quot;us,&quot; or &quot;our&quot;). This Privacy Policy explains how we collect, use, share, and protect information in relation to our mobile application, Zorgo, which allows authorized restaurant personnel to view online orders and manage certain restaurant configurations.
            </p>
            <p>
              This Privacy Policy applies to all users of the Zorgo App (including restaurant staff, managers, and owners – collectively &quot;App Users&quot;). By downloading, accessing, or using the Zorgo App, you agree to the terms of this Privacy Policy.
            </p>
            <p>
              If you have any questions about this Privacy Policy or our privacy practices, please contact us at: clawsorgo@gmail.com.
            </p>
          </section>

          <section>
            <h2>2. Information We Collect</h2>
            <p>We collect and process the following types of information:</p>
            <h3>a. Information You Provide Through Google Sign-In:</h3>
            <p>When you, as an App User, create an account or log into the Zorgo App using Google Sign-In, we collect personal information from your Google account, including:</p>
            <ul>
              <li>Your Name</li>
              <li>Your Email Address</li>
              <li>Your Profile Picture (if available)</li>
              <li>Your Google Account User ID (UID) This information is used to authenticate you and manage your Zorgo App account.</li>
            </ul>
            <h3>b. Restaurant Order Information (Accessed from Your Restaurant&apos;s System):</h3>
            <p>Once an authorized App User is logged in, the App accesses and displays information about online orders associated with their designated restaurant. This information originates from your restaurant&apos;s online ordering system (e.g., your website) and is stored on our backend servers. This information includes:</p>
            <ul>
              <li>End customer name associated with an order</li>
              <li>End customer phone number associated with an order</li>
              <li>Time the order was placed</li>
              <li>Items ordered</li>
              <li>Price of the order</li>
              <li>Order status</li>
            </ul>
            <h3>c. Printer Information (for Order Printing Feature):</h3>
            <p>If you use the feature to print orders to a kitchen printer, the App will discover compatible Star printers on your local network. For this purpose, the App may access:</p>
            <ul>
              <li>Printer Model Number</li>
              <li>Printer LAN IP Address This information is collected using Star Printer Discovery technology and is used ephemerally (temporarily) within the App to facilitate printing.</li>
            </ul>
            <h3>d. Restaurant Configuration Information (for Owners):</h3>
            <p>If you are a restaurant owner, you may use the Zorgo App to modify certain configurations for your restaurant, such as available items, item modifications, and promotions. This information is submitted through the App and stored on our backend.</p>
            <p>We do not knowingly collect information from App Users that is typically considered sensitive (e.g., health information, biometric data) beyond what is listed above. The App does not collect automated crash reports or diagnostic data that is transmitted to Zorgo LLC; any operational logs are for local console display during development or testing only.</p>
          </section>

          <section>
            <h2>3. How We Use Your Information</h2>
            <p>We use the information we collect and access for the following purposes:</p>
            <h3>To Provide and Manage the App:</h3>
            <ul>
              <li>To authenticate App Users and create/manage their Zorgo App accounts using Google Sign-In information.</li>
              <li>To allow App Users (staff/managers) to view relevant online order details for their designated restaurant.</li>
              <li>To allow App Users (staff/managers) to print orders to compatible kitchen printers using the printer information discovered.</li>
              <li>To allow App Users with owner permissions to modify restaurant configurations (e.g., menu items, promotions) through the App.</li>
              <li>To ensure App Users only access data for their specific restaurant, enforced by Row Level Security on our backend.</li>
            </ul>
            <h3>To Improve Our Services:</h3>
            <ul>
              <li>Anonymized information regarding app usage patterns may be used to improve app stability and functionality.</li>
            </ul>
            <h3>For Zorgo LLC&apos;s Internal Analytics and Business Purposes:</h3>
            <ul>
              <li>We use historical order data (which includes end customer personal information) stored on our backend systems for our own internal analytics and business intelligence, such as tracking revenue and understanding service usage patterns.</li>
            </ul>
            <h3>To Communicate With You:</h3>
            <ul>
              <li>We may use your email address (obtained via Google Sign-In) to communicate with you about your account, service updates, or respond to your inquiries.</li>
            </ul>
          </section>
          
          <section>
            <h2>4. How We Share Your Information</h2>
            <p>We do not sell your personal information. We may share information under the following circumstances:</p>
            <h3>With Your Restaurant&apos;s System (Our Backend):</h3>
            <ul>
              <li>Information collected (like Google UID for authentication) and information generated through the App (like configuration changes made by owners) is processed and stored on our backend systems, which also house the order data accessed by the App.</li>
            </ul>
            <h3>With Service Providers:</h3>
            <p>We engage third-party companies and individuals to facilitate our App and provide services on our behalf. These service providers process your information only on our instructions and for the purposes outlined in this Privacy Policy. Our service providers include:</p>
            <ul>
              <li>Google LLC: For Google Sign-In authentication.</li>
              <li>Vercel Inc.: Hosts our backend application.</li>
              <li>Amazon Web Services (AWS) (via Supabase Inc.): Supabase provides our database hosting, which is built on AWS infrastructure. These systems store the information we collect and process. These providers have access to your information only to perform these tasks on our behalf and are obligated not to disclose or use it for any other purpose.</li>
            </ul>
            <h3>For Analytics Viewed by Restaurant Owners (Aggregated Data):</h3>
            <ul>
              <li>The Zorgo App transmits aggregated financial data (e.g., total revenue) derived from order information to our backend. Restaurant owners can then view these aggregated analytics for their specific restaurant on a separate website owned and operated by Zorgo LLC. This analytics view on the separate website does not display personal information of end customers.</li>
            </ul>
            <h3>For Legal Reasons:</h3>
            <ul>
              <li>We may disclose your information if required to do so by law or in the good faith belief that such action is necessary to comply with a legal obligation, protect and defend our rights or property, prevent fraud, act in urgent circumstances to protect the personal safety of users of the App or the public, or protect against legal liability.</li>
            </ul>
            <h3>In Connection with a Business Transfer:</h3>
            <ul>
              <li>We may share or transfer your information in connection with, or during negotiations of, any merger, sale of company assets, financing, or acquisition of all or a portion of our business to another company. We will notify you before your Personal Information is transferred and becomes subject to a different Privacy Policy.</li>
            </ul>
          </section>

          <section>
            <h2>5. Data Security</h2>
            <p>We are committed to protecting the security of your information. We use a variety of security technologies and procedures to help protect your information from unauthorized access, use, or disclosure. These measures include:</p>
            <ul>
              <li>Encryption: We use HTTPS to encrypt data transmitted between the App and our backend. Our database, hosted via Supabase, provides encryption at rest by default.</li>
              <li>Access Controls: We implement Row Level Security on our backend to ensure that App Users can only access data pertaining to their authorized restaurant. Access to our backend systems by Zorgo LLC personnel is protected by two-factor authentication.</li>
              <li>Ephemeral Storage: Printer IP addresses and model numbers are stored ephemerally (temporarily) in the App&apos;s memory (Redux state) and are only used during an active printing session. This information is not persistently stored by the App.</li>
              <li>Google Account Security: Google Sign-In is managed by Google&apos;s secure authentication mechanisms.</li>
            </ul>
            <p>Please be aware that no method of transmission over the Internet, or method of electronic storage, is 100% secure. While we strive to use commercially acceptable means to protect your Personal Information, we cannot guarantee its absolute security.</p>
          </section>

          <section>
            <h2>6. Data Retention</h2>
            <p>We retain information as follows:</p>
            <h3>Google Account Information (Name, Email, Profile Picture, UID) and Restaurant Configurations:</h3>
            <p>This information associated with your Zorgo App account and any restaurant configurations made by an owner through the App are retained as long as the App User account is active. This information will be deleted upon an App User&apos;s request (see &quot;Your Rights and Choices&quot; below).</p>
            <h3>Historical Order Data (Including End Customer Personal Information):</h3>
            <p>All historical order data (including end customer name, phone number, items ordered, price, order time) that is processed by our systems and made accessible through the Zorgo App is retained by Zorgo LLC indefinitely on our backend systems. This data is retained for Zorgo LLC&apos;s internal analytics and business intelligence purposes, such as tracking revenue and service usage. This order data is not deleted when an App User&apos;s account is deleted, nor can it be deleted upon request by an end customer or App User.</p>
            <h3>Printer Information:</h3>
            <p>Printer model numbers and LAN IP addresses are used ephemerally for printing and are not retained by the App or our backend systems after the printing session.</p>
          </section>

          <section>
            <h2>7. Your Rights and Choices</h2>
            <p>We aim to provide you with reasonable control over your personal information.</p>
            <h3>Access to Your Information:</h3>
            <ul>
              <li>App Users: You can access and review your Google Account information (name, email, profile picture) within the App or through your Google account settings. You can view relevant order data for your restaurant and, if you are an owner, your restaurant configurations directly within the Zorgo App.</li>
              <li>End Customers: If you are an end customer whose information is contained within an order processed by a restaurant using Zorgo, you may inquire about your data by contacting Zorgo LLC at clawsorgo@gmail.com.</li>
            </ul>
            <h3>Correction of Your Information:</h3>
            <ul>
              <li>App Users: You can correct your Google Account information through your Google account settings. Restaurant owners can correct their restaurant configurations (e.g., menu items, promotions) directly within the Zorgo App.</li>
              <li>If you believe there is an error in the historical order data displayed in the App, please contact us at clawsorgo@gmail.com to request a correction. We will address such requests in accordance with applicable law.</li>
            </ul>
            <h3>Deletion of Your Information:</h3>
            <ul>
              <li>App User Accounts and Restaurant Configurations: If you are an App User and wish to delete your Zorgo App account (which includes your Google Account link and profile information used by Zorgo) and/or, if you are an owner, your restaurant configurations made through the App, you must email your request to clawsorgo@gmail.com. Upon receiving and verifying your request, we will delete this specific information from our systems.</li>
              <li>Historical Order Data: As stated in the &quot;Data Retention&quot; section, historical order data (containing end customer personal information) is retained indefinitely by Zorgo LLC for its internal analytics purposes and will not be deleted, even if an App User&apos;s account is deleted or an end customer makes such a request.</li>
            </ul>
            <h3>Object to Processing / Withdraw Consent:</h3>
            <ul>
              <li>You can withdraw your consent to our processing of your Google Account information and restaurant configuration data by ceasing to use the Zorgo App and requesting the deletion of your App User account as described above.</li>
              <li>You cannot opt-out of the processing of historical order data for Zorgo LLC&apos;s internal analytics purposes, as this data is retained and used as described in this policy.</li>
            </ul>
            <h3>Data Portability:</h3>
            <ul>
              <li>We do not offer a data portability service for restaurant order data or configuration data at this time.</li>
            </ul>
            <p>To exercise any of these rights (where applicable), please contact us at clawsorgo@gmail.com. We will respond to your request within a reasonable timeframe and in accordance with applicable laws.</p>
          </section>

          <section>
            <h2>8. Children&apos;s Privacy</h2>
            <p>
              The Zorgo App is not intended for or directed at individuals under the age of 13 (or the relevant age of consent in your jurisdiction). We do not knowingly collect personal information from children under 13. If we become aware that a child under 13 has provided us with personal information, we will take steps to delete such information. If you believe that we might have any information from or about a child under 13, please contact us at clawsorgo@gmail.com.
            </p>
          </section>

          <section>
            <h2>9. International Data Transfers</h2>
            <p>
              Your information, including personal data, may be transferred to — and maintained on — computers located outside of your state, province, country, or other governmental jurisdiction where the data protection laws may differ from those in your jurisdiction. Our service providers (such as Google, Vercel, and AWS/Supabase) operate globally. If you are located outside the United States and choose to use the Zorgo App, please note that we transfer data, including Personal Data, to the United States and other locations where our service providers operate, for processing. Your consent to this Privacy Policy followed by your submission of such information represents your agreement to that transfer.
            </p>
          </section>

          <section>
            <h2>10. Changes to This Privacy Policy</h2>
            <p>
              We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on our website where the Zorgo App is promoted or where this policy is typically hosted. You are advised to review this Privacy Policy periodically for any changes. Changes to this Privacy Policy are effective when they are posted on this page (or on our website). Your continued use of the App after we post any modifications to the Privacy Policy will constitute your acknowledgment of the modifications and your consent to abide and be bound by the modified Privacy Policy.
            </p>
          </section>

          <section>
            <h2>11. Contact Us</h2>
            <p>
              If you have any questions or concerns about this Privacy Policy or our data practices, please contact Zorgo LLC at: clawsorgo@gmail.com
            </p>
          </section>
        </div>
      </article>
    </div>
  );
} 