import LegalLayout from "../components/LegalLayout.jsx";

export default function Terms() {
  return (
    <LegalLayout title="Terms of Service" updated="25 December 2026">
      <p>
        These terms describe how Deploy.AI works in plain language. By creating an account or using the service you agree to them. If you do not agree, please do not use the service.
      </p>

      <section>
        <h2>1. What Deploy.AI does</h2>
        <p className="mt-2">
          Deploy.AI generates website source code (HTML, CSS and JavaScript) from a text prompt using third-party AI models, lets you edit that code yourself or with AI assistance, and can publish a generated draft as a public web page at a shareable link. Generated pages are hosted as-is and are not reviewed by a human before publishing.
        </p>
      </section>

      <section>
        <h2>2. Accounts</h2>
        <ul className="mt-2">
          <li>You can sign in with Google or with an email and password. Keep your password private; you are responsible for activity on your account.</li>
          <li>Shared test accounts are provided for evaluating the product. They cannot publish sites, edit or delete seeded sample projects, or make payments, and have daily usage limits.</li>
          <li>We may suspend accounts that abuse the service or violate these terms.</li>
        </ul>
      </section>

      <section>
        <h2>3. Credits and payments</h2>
        <ul className="mt-2">
          <li>New accounts receive 100 free credits. Generating a site costs 50 credits and each AI edit costs 25 credits. Publishing, manual code edits, duplicating and downloading are free.</li>
          <li>If a charged generation or edit fails, is cancelled, or is rejected as unusable, the credits are refunded automatically.</li>
          <li>Paid credit packs are one-time purchases priced in Indian Rupees (INR). Credits never expire and are added once the payment is confirmed. Each successful purchase includes a downloadable receipt with your billing details.</li>
          <li>Credits have no cash value and cannot be transferred between accounts. Except where required by law or where a payment was charged without credits being delivered, purchases are non-refundable. Contact us if a payment succeeded but your credits did not arrive.</li>
        </ul>
      </section>

      <section>
        <h2>4. Acceptable use</h2>
        <ul className="mt-2">
          <li>Do not use Deploy.AI to generate or publish illegal content, malware, phishing pages, content that infringes others' rights, or content that harasses or threatens anyone.</li>
          <li>Do not attempt to bypass credit limits, rate limits, security controls or other users' ownership of their sites.</li>
          <li>You are responsible for the prompts you submit and for reviewing generated code before you publish or rely on it.</li>
        </ul>
      </section>

      <section>
        <h2>5. AI-generated content</h2>
        <p className="mt-2">
          AI output can be wrong, incomplete or similar to output generated for others. Always review and test a site before publishing it. We do not guarantee that generated code is error-free, secure, legally compliant or fit for a particular purpose. Third-party AI providers process prompts and code according to their own terms.
        </p>
      </section>

      <section>
        <h2>6. Published sites and availability</h2>
        <p className="mt-2">
          Published pages remain available until you unpublish or delete them. We may remove content or restrict access where required by law or where it violates these terms. The service is provided “as is” and may be changed or interrupted at any time.
        </p>
      </section>

      <section>
        <h2>7. Limitation of liability</h2>
        <p className="mt-2">
          To the extent permitted by law, Deploy.AI is not liable for indirect or consequential losses, lost profits, or losses arising from your use of generated content or published pages. Our total liability for any claim is limited to the amount you paid us in the three months before the claim.
        </p>
      </section>

      <section>
        <h2>8. Changes and contact</h2>
        <p className="mt-2">
          We may update these terms as the product changes; material changes will be reflected in the “last updated” date above. Questions? Reach out through the contact details on the project's repository or the account you signed up with.
        </p>
      </section>
    </LegalLayout>
  );
}
