import { useEffect, useState } from "react";
import { decodeShare } from "../services/share.js";
import SandboxFrame from "../components/ui/SandboxFrame.jsx";
import Brand from "../components/ui/Brand.jsx";
import Footer from "../components/ui/Footer.jsx";

export default function SharedPage() {
  const [state, setState] = useState({ status: "loading", title: "", code: "", message: "" });

  useEffect(() => {
    let active = true;
    const load = async () => {
      setState({ status: "loading", title: "", code: "", message: "" });
      try {
        const html = await decodeShare(window.location.hash);
        if (!active) return;
        const titleMatch = String(html).match(/<title>([\s\S]*?)<\/title>/i);
        setState({
          status: "ready",
          title: titleMatch ? titleMatch[1].trim() : "Shared site",
          code: html,
          message: "",
        });
      } catch (error) {
        if (!active) return;
        setState({ status: "error", title: "", code: "", message: error.message || "This share link is incomplete or damaged." });
      }
    };
    load();
    window.addEventListener("hashchange", load);
    return () => {
      window.removeEventListener("hashchange", load);
    };
  }, []);

  if (state.status === "loading") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-mist px-6" role="status" aria-live="polite">
        <div className="flex items-center gap-3 border-2 border-navy bg-paper px-5 py-4 text-sm font-semibold text-navy shadow-block">
          <span className="h-4 w-4 animate-spin border-2 border-cobalt border-t-transparent" aria-hidden="true" />
          Loading shared page…
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex min-h-dvh flex-col bg-mist text-navy">
        <header className="border-b-2 border-navy bg-paper px-4 py-4 sm:px-6">
          <Brand />
        </header>
        <main className="flex flex-1 items-center justify-center px-4 py-10">
          <div className="w-full max-w-lg border-2 border-navy bg-paper p-6 shadow-block-lg sm:p-8">
            <p className="text-xs font-semibold text-navy/60">Share link</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight">This link could not be opened</h1>
            <p className="mt-3 text-sm leading-relaxed text-navy/75">{state.message}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="/"
                className="inline-flex items-center border-2 border-navy bg-cobalt px-4 py-2.5 text-sm font-bold text-white shadow-block hover:bg-cobalt-deep"
              >
                Go to Deploy.AI
              </a>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-white">
      <SandboxFrame html={state.code} title={state.title} className="h-full w-full border-0 bg-white" />
      <a
        href="/"
        className="fixed bottom-3 right-3 z-10 inline-flex items-center gap-1.5 border-2 border-navy bg-white px-2.5 py-1.5 text-[11px] font-bold text-navy shadow-[3px_3px_0_0_var(--color-navy)] hover:bg-mist focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
      >
        Made with Deploy.AI
      </a>
    </div>
  );
}