// Replace once the 10DLC number is provisioned on the Twilio master account.
const SENDER_NUMBER = "+1 (XXX) XXX-XXXX";

export default function SmsTermsPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <article className="legal">
        <h1>Zorgo Staff Alerts — SMS Terms &amp; Conditions</h1>
        <p className="text-muted-foreground">
          Effective Date: 8/6/26<br />
          Last Updated: {new Date('2026-08-06').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
        </p>

        <div className="mt-8 space-y-6">
          <section>
            <h2>1. About This Program</h2>
            <p>
              Zorgo Staff Alerts is an SMS notification program operated by Zorgo Inc (&quot;Zorgo,&quot; &quot;we,&quot; &quot;us,&quot; or &quot;our&quot;) for authorized restaurant personnel who use the Zorgo platform. The program sends operational, account-related text messages to staff, managers, and owners who have explicitly opted in from their Zorgo account settings.
            </p>
            <p>
              These terms apply only to the SMS program. Your use of the Zorgo platform generally is also governed by our <a href="/privacy-policy">Privacy Policy</a>.
            </p>
          </section>

          <section>
            <h2>2. What Messages You Will Receive</h2>
            <p>Messages in this program are operational and account-related. They are not marketing messages. Depending on the alerts you enable, you may receive:</p>
            <ul>
              <li>Notification that a new catering order has been placed at a location you selected</li>
              <li>Notification that a catering order you were alerted about was changed or cancelled</li>
              <li>One-time verification codes used to confirm that a mobile number belongs to you</li>
              <li>Confirmation messages when you opt in or opt out of the program</li>
            </ul>
            <p>Example message:</p>
            <blockquote>
              Zorgo: New catering order #4821 at Amigos Street Tacos (Downtown) for Fri 8/14, 11:30am — 45 guests, $612.00. View: zorgotech.com/catering Reply STOP to stop, HELP for help.
            </blockquote>
            <p>
              We will not send you promotional or marketing content through this program, and we will not use your number for any campaign other than the one described here.
            </p>
          </section>

          <section>
            <h2>3. Message Frequency</h2>
            <p>
              Message frequency varies. The number of messages you receive depends on catering order activity at the locations you have subscribed to and on which alerts you have enabled. You may receive no messages on some days and several on others.
            </p>
          </section>

          <section>
            <h2>4. Cost</h2>
            <p>
              Zorgo does not charge you for participating in this program. <strong>Message and data rates may apply.</strong> Any charges are billed by and payable to your mobile service provider. Contact your carrier for details about your plan.
            </p>
          </section>

          <section>
            <h2>5. How to Opt In</h2>
            <p>
              Participation is entirely voluntary and is not a condition of employment or of any purchase. To opt in:
            </p>
            <ol>
              <li>Sign in to your Zorgo account at <a href="https://zorgotech.com">zorgotech.com</a>. Accounts are invite-only and are issued by your employer.</li>
              <li>Open your profile and notification settings.</li>
              <li>Enter your mobile number and check the consent box confirming you agree to receive text messages from Zorgo.</li>
              <li>Enter the one-time verification code we text to that number. This confirms the number belongs to you.</li>
            </ol>
            <p>
              The consent checkbox is never pre-selected. Your consent is recorded with a timestamp and can be withdrawn at any time.
            </p>
          </section>

          <section>
            <h2>6. How to Opt Out</h2>
            <p>
              You can cancel at any time. Reply <strong>STOP</strong> to any message from this program. You will receive a single confirmation message, and we will send you no further messages in this program.
            </p>
            <p>
              You may also turn alerts off from your notification settings in the Zorgo dashboard. Opting out of SMS does not affect your Zorgo account, your access to the platform, or any email notifications you have enabled.
            </p>
            <p>
              If you opt out and later want messages again, you can opt back in from your notification settings using the same steps described in Section 5.
            </p>
          </section>

          <section>
            <h2>7. Help</h2>
            <p>
              Reply <strong>HELP</strong> to any message from {SENDER_NUMBER} for assistance, or email us at clawsorgo@gmail.com.
            </p>
          </section>

          <section>
            <h2>8. Carriers Are Not Liable</h2>
            <p>
              Carriers are not liable for delayed or undelivered messages. Message delivery is subject to effective transmission by your mobile service provider and is outside our control.
            </p>
          </section>

          <section>
            <h2>9. Supported Carriers</h2>
            <p>
              This program is supported by major U.S. carriers, including AT&amp;T, Verizon Wireless, T-Mobile, US Cellular, Boost Mobile, Cricket Wireless, MetroPCS, Google Fi, and Virgin Mobile, as well as many smaller regional carriers. Carrier support may change without notice, and carriers are not liable for delayed or undelivered messages.
            </p>
          </section>

          <section>
            <h2>10. Eligibility</h2>
            <p>
              To participate you must be at least 18 years old, be an authorized user of a Zorgo account issued by your employer, and use a mobile number in the United States that belongs to you or that you are authorized to enroll. Do not enroll a number that is not yours.
            </p>
            <p>
              If your mobile number changes or you give it up, please update or remove it in your notification settings so that alerts do not reach someone else.
            </p>
          </section>

          <section>
            <h2>11. Privacy</h2>
            <p>
              Your mobile number and your consent record are handled as described in our <a href="/privacy-policy">Privacy Policy</a>. <strong>No mobile information will be shared with third parties or affiliates for marketing or promotional purposes.</strong> Text messaging originator opt-in data and consent are not shared with any third parties.
            </p>
          </section>

          <section>
            <h2>12. Changes to These Terms</h2>
            <p>
              We may update these SMS Terms &amp; Conditions from time to time. Changes are effective when posted on this page. Your continued participation in the program after we post changes constitutes your acceptance of the updated terms.
            </p>
          </section>

          <section>
            <h2>13. Contact Us</h2>
            <p>
              Questions about this SMS program can be sent to Zorgo Inc at clawsorgo@gmail.com.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
