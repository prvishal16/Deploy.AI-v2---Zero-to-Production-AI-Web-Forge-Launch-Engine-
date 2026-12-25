import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SandboxFrame from "../components/ui/SandboxFrame.jsx";
import Brand from "../components/ui/Brand.jsx";
import Footer from "../components/ui/Footer.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import Button from "../components/ui/Button.jsx";

export default function Preview() {
  const [code, setCode] = useState("");
  const [source, setSource] = useState(null);

  useEffect(() => {
    const channel = new BroadcastChannel("deployai.preview");
    channel.onmessage = (event) => {
      const data = event?.data;
      if (data && data.type === "deployai.preview-code" && typeof data.code === "string") {
        setCode(data.code);
        setSource("playground");
      }
    };
    return () => {
      channel.close();
    };
  }, []);

  const titleMatch = String(code).match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : "Preview";

  if (!code) {
    return (
      <div className="min-h-dvh bg-mist text-navy">
        <header className="border-b-2 border-navy bg-paper px-4 py-4 sm:px-6">
          <Brand />
        </header>
        <main className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
          <EmptyState
            title="Preview is empty"
            description="Open Preview from the Playground editor to see live code here. Edits update automatically."
            action={
              <Button to="/">
                Open Playground
              </Button>
            }
          />
        </main>
        <Footer />
      </div>
    );
  }

  if (!source) {
    return null;
  }

  return (
    <div className="min-h-dvh bg-mist text-navy flex flex-col">
      <header className="border-b-2 border-navy bg-paper px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Brand />
            <span className="text-xs font-bold text-navy/60">Preview</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-navy/60">
            <span>Source: {source || "playground"}</span>
          </div>
        </div>
      </header>
      <main className="flex-1 overflow-hidden bg-white">
        <SandboxFrame html={code} title={title || "Preview"} className="h-full w-full border-0 bg-white" />
      </main>
      <Footer compact />
    </div>
  );
}