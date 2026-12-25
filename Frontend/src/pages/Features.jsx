import SiteHeader from "../components/SiteHeader.jsx";
import Footer from "../components/ui/Footer.jsx";

const FEATURES = [
  {
    title: "AI-powered generation",
    body: "Describe your idea — a portfolio, a menu, a landing page, an online store — and Deploy.AI writes and previews a complete production-ready website in seconds.",
  },
  {
    title: "Fully responsive",
    body: "Every generated website is mobile-first and looks pixel-perfect on all screen sizes. Check desktop, tablet and mobile previews before you publish.",
  },
  {
    title: "Production ready",
    body: "From prompt to live website in seconds. Clean, optimized code ready to ship — publish on a link you can share, or refine it with AI or by hand in the editor.",
  },
];

export default function Features() {
  return (
    <div className="min-h-dvh bg-mist text-navy">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold text-navy/60">Features</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Everything you need from prompt to production</h1>
        <p className="mt-2 max-w-2xl text-sm text-navy/70">
          AI-powered website generation: describe your idea and Deploy.AI writes, previews, and launches your fully responsive website in seconds.
        </p>
        <div className="mt-12 grid gap-8 sm:grid-cols-3">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="border-2 border-navy bg-white p-6 shadow-block">
              <h3 className="text-lg font-extrabold">{feature.title}</h3>
              <p className="mt-4 text-sm text-navy/75">{feature.body}</p>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
