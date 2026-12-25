import { useEffect } from "react";
import { Link } from "react-router-dom";
import SiteHeader from "./SiteHeader.jsx";
import Footer from "./ui/Footer.jsx";

export function LegalLayout({ title, updated, children }) {
  useEffect(() => {
    document.title = `${title} — Deploy.AI`;
  }, [title]);

  return (
    <div className="flex min-h-dvh flex-col bg-mist text-navy">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-xs font-semibold text-navy/60">Last updated: {updated}</p>
        <div className="mt-6 space-y-6 border-2 border-navy bg-paper p-5 text-sm leading-relaxed text-navy/85 shadow-block-lg sm:p-7 [&_h2]:text-lg [&_h2]:font-extrabold [&_h2]:text-navy [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
          {children}
        </div>
        <p className="mt-6 text-xs text-navy/60">
          <Link to="/" className="font-bold text-cobalt underline underline-offset-2">
            Back to Deploy.AI home
          </Link>
        </p>
      </main>
      <Footer />
    </div>
  );
}

export default LegalLayout;
