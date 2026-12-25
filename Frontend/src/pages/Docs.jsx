import SiteHeader from "../components/SiteHeader.jsx";
import Footer from "../components/ui/Footer.jsx";

export default function Docs() {
  return (
    <div className="min-h-dvh bg-mist text-navy">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold text-navy/60">Docs</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Using Deploy.AI</h1>
        <ul className="mt-8 space-y-4 text-sm text-navy/75 leading-relaxed">
          <li>
            <strong className="text-navy">Generation.</strong> Describe the site you need. Deploy.AI writes, previews, and launches your fully responsive website — clean, optimized, production-ready code that you can refine in the editor.
          </li>
          <li>
            <strong className="text-navy">Editor.</strong> Open any generated site in the editor. Change code by hand, or ask for AI-assisted edits. Every manual save creates a version you can diff and restore.
          </li>
          <li>
            <strong className="text-navy">Publishing.</strong> One click publishes your site to a public <code className="font-mono text-xs">/site/:slug</code> link anyone can open. You can also copy a self-contained share link that carries the page with it, so it opens even without a running site.
          </li>
          <li>
            <strong className="text-navy">Credits.</strong> Generating a site costs 50 credits and an AI edit costs 25. New accounts start with 100 credits; paid packs add more.
          </li>
          <li>
            <strong className="text-navy">Test accounts.</strong> <code className="font-mono text-xs">free@deploy.ai</code> and <code className="font-mono text-xs">pro@deploy.ai</code> are shared demo logins. Seeded sample projects are read-only; your own sites are private to your account.
          </li>
        </ul>
      </main>
      <Footer />
    </div>
  );
}
