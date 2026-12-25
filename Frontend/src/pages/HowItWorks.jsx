import SiteHeader from "../components/SiteHeader.jsx";
import Footer from "../components/ui/Footer.jsx";

const STEPS = [
  { title: "Describe it", body: "Say what the site is for, who it serves and what it must include." },
  { title: "Refine it", body: "Edit the generated HTML, CSS and JavaScript yourself, or ask for AI-assisted changes." },
  { title: "Publish it", body: "Get a public link you can share. Anyone can open it without creating an account." },
];

export default function HowItWorks() {
  return (
    <div className="min-h-dvh bg-mist text-navy">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold text-navy/60">How it works</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">From brief to link in three steps</h1>
        <p className="mt-2 max-w-2xl text-sm text-navy/70">No account is required to look around. Sign in to save sites, credits and version history.</p>
        <div className="mt-12 grid gap-8 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <div key={step.title} className="border-2 border-navy bg-white p-6 shadow-block">
              <div className="border-2 border-navy bg-signal flex h-10 w-10 shrink-0 items-center justify-center text-xs font-black text-navy">{index + 1}</div>
              <h3 className="mt-6 text-lg font-extrabold">{step.title}</h3>
              <p className="mt-4 text-sm text-navy/75">{step.body}</p>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}