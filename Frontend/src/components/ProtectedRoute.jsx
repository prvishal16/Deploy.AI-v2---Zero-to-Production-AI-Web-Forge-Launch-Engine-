import { useSelector } from "react-redux";
import { Navigate, Outlet, useLocation } from "react-router-dom";

export default function ProtectedRoute() {
  const status = useSelector((state) => state.user.status);
  const location = useLocation();

  if (status === "loading") {
    return (
      <div className="grid min-h-dvh place-items-center bg-mist px-6" role="status" aria-live="polite">
        <div className="flex items-center gap-3 border-2 border-navy bg-paper px-5 py-4 text-sm font-semibold text-navy shadow-block">
          <span className="h-4 w-4 animate-spin border-2 border-cobalt border-t-transparent" aria-hidden="true" />
          Checking your session…
        </div>
      </div>
    );
  }

  if (status !== "authenticated") {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }

  return <Outlet />;
}
