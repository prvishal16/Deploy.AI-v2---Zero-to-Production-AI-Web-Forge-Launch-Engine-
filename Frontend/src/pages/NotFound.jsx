import { useEffect } from "react";
import { Link } from "react-router-dom";
import Brand from "../components/ui/Brand.jsx";

export default function NotFound() {
  useEffect(() => {
    document.title = "Page not found — Deploy.AI";
  }, []);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-mist px-4 py-10 text-navy">
      <div className="w-full max-w-lg border-2 border-navy bg-white p-7 text-center shadow-block-lg">
        <div className="flex justify-center">
          <Brand />
        </div>
        <p className="mt-7 text-6xl font-extrabold tracking-tight text-cobalt">404</p>
        <h1 className="mt-2 text-2xl font-extrabold">This page does not exist</h1>
        <p className="mt-2 text-sm text-navy/70">
          The link may be broken, or the site may have been unpublished or deleted by its owner.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center justify-center border-2 border-navy bg-cobalt px-4 py-2.5 text-sm font-bold text-white shadow-block hover:bg-cobalt-deep active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            Back to home
          </Link>
          <Link
            to="/dashbord"
            className="inline-flex items-center justify-center border-2 border-navy bg-white px-4 py-2.5 text-sm font-bold hover:bg-mist"
          >
            Open dashboard
          </Link>
        </div>
      </div>
      <p className="text-xs text-navy/60">© 2026 prvishal16. All rights reserved.</p>
    </div>
  );
}
