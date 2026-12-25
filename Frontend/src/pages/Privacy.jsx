import LegalLayout from "../components/LegalLayout.jsx";

export default function Privacy() {
  return (
    <LegalLayout title="Privacy Policy" updated="25 December 2026">
      <p>
        This policy explains what Deploy.AI stores about you, why, and who processes it. It describes the current codebase; if you self-host or fork the project, the operator of that deployment is responsible for the data it holds.
      </p>

      <section>
        <h2>1. Information we store</h2>
        <ul className="mt-2">
          <li><strong className="font-semibold text-navy">Account details:</strong> your name, email address, profile picture URL (when provided by Google) and, for email/password accounts, a salted hash of your password. We never store your plain password.</li>
          <li><strong className="font-semibold text-navy">Your sites:</strong> the prompts you submit, the generated HTML and your saved edits, AI edit conversations, publish status and public link slug.</li>
          <li><strong className="font-semibold text-navy">Balance and usage:</strong> your credit balance, plan, daily usage counters and timestamps of AI requests (used for limits and abuse prevention).</li>
          <li><strong className="font-semibold text-navy">Payments:</strong> order records containing a receipt number, the pack purchased, amount, currency, status, payment method, payment reference and the billing details (name, email, phone, address and optional GSTIN) you enter at checkout for your receipt. Card, UPI and bank credentials are never stored; when a live payment processor is connected, card, UPI and bank details are entered directly into the processor's checkout and never reach our servers.</li>
        </ul>
      </section>

      <section>
        <h2>2. Cookies</h2>
        <p className="mt-2">
          We set one session cookie (HTTP-only) to keep you signed in. It is required for the service to work. We do not use advertising cookies or third-party analytics trackers.
        </p>
      </section>

      <section>
        <h2>3. Who else processes your data</h2>
        <ul className="mt-2">
          <li><strong className="font-semibold text-navy">Google / Firebase:</strong> used for “Sign in with Google”. Google receives authentication requests when you choose that option.</li>
          <li><strong className="font-semibold text-navy">AI model providers (e.g. OpenRouter, Groq):</strong> receive your prompt and, for edits, the current page code and recent edit instructions, in order to generate a response.</li>
          <li><strong className="font-semibold text-navy">Razorpay:</strong> processes payments and sends us payment status callbacks.</li>
          <li><strong className="font-semibold text-navy">Hosting and database provider:</strong> stores the data listed above on our behalf.</li>
        </ul>
      </section>

      <section>
        <h2>4. Public pages</h2>
        <p className="mt-2">
          When you publish a site, its HTML is publicly readable at its link. Your prompts, AI conversations, email address and credit balance are never included in a published page. Do not publish pages containing personal information you do not want to be public.
        </p>
      </section>

      <section>
        <h2>5. Retention and your choices</h2>
        <ul className="mt-2">
          <li>Data is kept while your account exists. You can unpublish or delete individual sites at any time from the dashboard.</li>
          <li>To request a copy of your data or deletion of your account, contact the operator using the contact details on the project's repository. We aim to respond within a reasonable period, subject to legal record-keeping obligations for payments.</li>
          <li>Signing out ends your session on that device.</li>
        </ul>
      </section>

      <section>
        <h2>6. Security and children</h2>
        <p className="mt-2">
          Passwords are hashed, sessions use HTTP-only cookies, signed payment webhooks are verified, and generated HTML is displayed in a sandboxed frame. No system is perfectly secure, so please use a unique password. The service is not directed at children under 13.
        </p>
      </section>
    </LegalLayout>
  );
}
