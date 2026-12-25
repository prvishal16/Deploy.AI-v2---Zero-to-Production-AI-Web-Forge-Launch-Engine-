import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { FaArrowRight, FaBars, FaChevronDown, FaXmark } from "react-icons/fa6";
import Brand from "./ui/Brand.jsx";
import Button from "./ui/Button.jsx";
import { clearSession } from "../redux/userSlice.js";
import { initialsOf } from "../lib/format.js";
import { useServices } from "../services/mode.jsx";

const NAV_ITEMS = [
  { to: "/", label: "Home", end: true },
  { to: "/features", label: "Features" },
  { to: "/playground", label: "Playground" },
  { to: "/templates", label: "Templates" },
  { to: "/pricing", label: "Pricing" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/docs", label: "Docs" },
  { to: "/dashbord", label: "Dashboard" },
];

const desktopLink = ({ isActive }) =>
  `inline-flex items-center border-2 whitespace-nowrap px-2 py-1.5 text-[13px] font-semibold transition-colors ${
    isActive ? "border-navy bg-navy text-white" : "border-transparent text-navy hover:border-navy hover:bg-mist"
  }`;

export default function SiteHeader() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const services = useServices();
  const user = useSelector((state) => state.user.userData);
  const authed = useSelector((state) => state.user.status) === "authenticated";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const handleLogout = useCallback(async () => {
    try {
      await services.auth.logout();
    } catch {
      // Local session is cleared even if the server is unreachable.
    }
    dispatch(clearSession());
    setMenuOpen(false);
    setDrawerOpen(false);
    navigate("/");
  }, [dispatch, navigate, services]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [drawerOpen]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setDrawerOpen(false);
      }
    };
    const onClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  const closeDrawer = () => setDrawerOpen(false);
  const closeMenus = () => {
    setMenuOpen(false);
    setDrawerOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b-2 border-navy bg-paper">
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center gap-x-2 px-4 py-2 sm:px-6 xl:h-16 xl:flex-nowrap xl:py-0">
        <Brand />
        <nav aria-label="Main" className="order-last mt-2 hidden w-full items-center justify-center gap-0.5 md:flex xl:order-none xl:ml-2 xl:mt-0 xl:w-auto xl:justify-start">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={desktopLink}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 whitespace-nowrap">
          {authed ? (
            <>
              <Link
                to="/upgrade"
                title="Credits — buy more"
                className="hidden items-center gap-1.5 border-2 border-navy bg-mist px-2.5 py-1.5 text-xs font-bold text-navy transition-colors hover:bg-signal sm:inline-flex"
              >
                {user?.credit ?? 0} credits
              </Link>
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex h-9 items-center gap-1.5 border-2 border-navy bg-cobalt px-2 text-xs font-bold text-white transition-colors hover:bg-cobalt-deep"
                  aria-label="Account menu"
                  aria-haspopup="true"
                  aria-expanded={menuOpen}
                >
                  <span className="grid h-5 w-5 place-items-center text-[11px]">{initialsOf(user?.name || user?.email)}</span>
                  <FaChevronDown size={9} aria-hidden="true" />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 z-50 mt-2 w-56 border-2 border-navy bg-paper shadow-block-lg">
                    <div className="border-b-2 border-navy/10 px-3 py-2.5">
                      <p className="truncate text-sm font-bold text-navy">{user?.name || "Account"}</p>
                      <p className="truncate text-xs text-navy/60">{user?.email}</p>
                    </div>
                    <Link to="/profile" onClick={closeMenus} className="block border-b-2 border-navy/10 px-3 py-2.5 text-sm font-medium text-navy hover:bg-mist">
                      Profile &amp; billing
                    </Link>
                    <Link to="/upgrade" onClick={closeMenus} className="block border-b-2 border-navy/10 px-3 py-2.5 text-sm font-medium text-navy hover:bg-mist sm:hidden">
                      {user?.credit ?? 0} credits · Buy more
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="block w-full px-3 py-2.5 text-left text-sm font-medium text-danger hover:bg-danger-soft"
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Button to="/login" variant="secondary" size="sm" className="hidden sm:inline-flex">
                Sign in
              </Button>
              <Button to="/login" size="sm" className="hidden sm:inline-flex">
                Start free
                <FaArrowRight size={10} aria-hidden="true" />
              </Button>
            </>
          )}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex h-9 w-9 shrink-0 items-center justify-center border-2 border-navy bg-paper text-navy transition-colors hover:bg-mist md:hidden"
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            aria-controls="site-drawer"
          >
            <FaBars size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {drawerOpen && (
        <div className="md:hidden">
          <div className="fixed inset-0 z-50 bg-navy/60" onClick={closeDrawer} aria-hidden="true" />
          <aside
            id="site-drawer"
            className="fixed inset-y-0 right-0 z-50 flex w-80 max-w-[88vw] flex-col border-l-2 border-navy bg-paper shadow-[-8px_0_0_0_rgba(16,22,79,0.18)]"
            aria-label="Site menu"
          >
            <div className="flex items-center justify-between border-b-2 border-navy px-4 py-3">
              <Brand />
              <button
                type="button"
                onClick={closeDrawer}
                className="flex h-9 w-9 items-center justify-center border-2 border-navy bg-paper text-navy hover:bg-mist"
                aria-label="Close menu"
              >
                <FaXmark size={14} aria-hidden="true" />
              </button>
            </div>

            <nav className="min-h-0 flex-1 overflow-y-auto p-4" aria-label="Mobile">
              <ul className="space-y-1.5">
                {NAV_ITEMS.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={closeDrawer}
                      className={({ isActive }) =>
                        `flex items-center justify-between border-2 px-3 py-2.5 text-sm font-bold transition-colors ${
                          isActive ? "border-navy bg-navy text-white" : "border-navy/15 text-navy hover:border-navy hover:bg-mist"
                        }`
                      }
                    >
                      {item.label}
                      <FaArrowRight size={10} aria-hidden="true" className="opacity-50" />
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="space-y-2 border-t-2 border-navy bg-mist p-4">
              {authed ? (
                <>
                  <div className="flex items-center justify-between border-2 border-navy bg-paper px-3 py-2 text-xs font-bold">
                    <span>{user?.name || "Account"}</span>
                    <span className="border-2 border-navy bg-signal px-1.5 py-0.5">{user?.credit ?? 0} cr</span>
                  </div>
                  <Button to="/profile" variant="secondary" size="sm" className="w-full" onClick={closeDrawer}>
                    Profile &amp; billing
                  </Button>
                  <Button to="/upgrade" size="sm" className="w-full" onClick={closeDrawer}>
                    Buy more credits
                  </Button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full border-2 border-navy bg-paper px-3 py-2 text-xs font-bold text-danger hover:bg-danger-soft"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Button to="/login" size="sm" className="w-full" onClick={closeDrawer}>
                    Start free
                    <FaArrowRight size={10} aria-hidden="true" />
                  </Button>
                  <Button to="/login" variant="secondary" size="sm" className="w-full" onClick={closeDrawer}>
                    Sign in
                  </Button>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </header>
  );
}
