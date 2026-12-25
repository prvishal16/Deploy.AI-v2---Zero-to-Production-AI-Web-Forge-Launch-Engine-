import Footer from "../components/ui/Footer.jsx";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { FaArrowRight, FaArrowUpRightFromSquare, FaDownload, FaRegCreditCard, FaReceipt } from "react-icons/fa6";
import SiteHeader from "../components/SiteHeader.jsx";
import { getErrorMessage, isUnauthorized } from "../api.js";
import { formatDate, formatPrice, getPlan } from "../config/plan.js";
import { initialsOf } from "../lib/format.js";
import { downloadReceipt, openReceipt, receiptNumberFor } from "../lib/receipt.js";
import { clearSession } from "../redux/userSlice.js";
import { useServices } from "../services/mode.jsx";
import { useToast } from "../components/ui/toastContext.js";

const STATUS_STYLE = {
  paid: "bg-signal",
  created: "bg-white",
  failed: "bg-danger-soft",
  cancelled: "bg-mist",
};

const btnBase =
  "inline-flex items-center justify-center gap-2 border-2 border-navy px-4 py-2.5 text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:cursor-not-allowed disabled:opacity-55";
const btnPrimary = `${btnBase} bg-cobalt text-white shadow-block hover:bg-cobalt-deep`;
const btnGhost = `${btnBase} bg-white text-navy hover:bg-mist`;

export default function ProfilePage() {
  const user = useSelector((state) => state.user.userData);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const services = useServices();
  const toast = useToast();

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");

  const plan = getPlan(user?.plan);

  useEffect(() => {
    document.title = "Your profile — Deploy.AI";
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setOrdersLoading(true);
      setOrdersError("");
      try {
        const res = await services.payments.history();
        if (active) setOrders(res?.orders || []);
      } catch (error) {
        if (!active) return;
        if (isUnauthorized(error)) {
          dispatch(clearSession());
          return;
        }
        setOrdersError(getErrorMessage(error, "Could not load payment history."));
      } finally {
        if (active) setOrdersLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [dispatch, services]);

  const handleLogout = async () => {
    try {
      await services.auth.logout();
    } catch {
      // Clear the local session regardless.
    }
    dispatch(clearSession());
    navigate("/");
  };

  const handleDownloadReceipt = (order) => {
    const fileName = downloadReceipt(order, user);
    toast.success(`Receipt downloaded: ${fileName}`);
  };

  return (
    <div className="min-h-dvh bg-mist text-navy">
      <SiteHeader />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <p className="text-xs font-semibold text-navy/60">Account</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Your profile</h1>

        <section className="mt-6 border-2 border-navy bg-white p-5 shadow-block-lg sm:p-6">
          <div className="flex flex-wrap items-center gap-4">
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt=""
                referrerPolicy="no-referrer"
                className="h-16 w-16 border-2 border-navy object-cover"
              />
            ) : (
              <span className="grid h-16 w-16 place-items-center border-2 border-navy bg-cobalt text-xl font-extrabold text-white" aria-hidden="true">
                {initialsOf(user?.name || user?.email)}
              </span>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-xl font-extrabold">{user?.name}</h2>
              <p className="truncate text-sm text-navy/70">{user?.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span
                  className={`border-2 border-navy px-2 py-0.5 text-xs font-bold ${
                    user?.plan === "free" ? "bg-mist" : "bg-signal"
                  }`}
                >
                  {plan.name} plan
                </span>
                {user?.isTestAccount && (
                  <span className="border-2 border-navy bg-white px-2 py-0.5 text-xs font-bold">Shared test account</span>
                )}
              </div>
            </div>
          </div>

          <dl className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="border-2 border-navy bg-mist p-4">
              <dt className="text-xs font-semibold text-navy/65">Credits left</dt>
              <dd className="mt-1 text-2xl font-extrabold">{user?.credit ?? 0}</dd>
            </div>
            <div className="border-2 border-navy bg-mist p-4">
              <dt className="text-xs font-semibold text-navy/65">Plan</dt>
              <dd className="mt-1 text-2xl font-extrabold">{plan.name}</dd>
            </div>
            <div className="border-2 border-navy bg-mist p-4">
              <dt className="text-xs font-semibold text-navy/65">Member since</dt>
              <dd className="mt-1 text-lg font-extrabold">{formatDate(user?.createdAt) || "—"}</dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link to="/dashbord" className={btnPrimary}>
              Go to dashboard
              <FaArrowRight size={12} aria-hidden="true" />
            </Link>
            <Link to="/generate" className={btnGhost}>
              Generate a site
            </Link>
            {user?.plan === "free" ? (
              <Link to="/upgrade" className={btnGhost}>
                Upgrade plan
              </Link>
            ) : (
              <Link to="/upgrade" className={btnGhost}>
                Buy more credits
              </Link>
            )}
            <button type="button" onClick={handleLogout} className={`${btnGhost} text-danger hover:bg-danger-soft`}>
              Sign out
            </button>
          </div>
        </section>

        <section className="mt-8" aria-labelledby="payments-title">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="payments-title" className="flex items-center gap-2 text-xl font-extrabold">
                <FaRegCreditCard size={16} aria-hidden="true" />
                Payment history
              </h2>
              <p className="mt-1 text-sm text-navy/70">Credit purchases and their verification status.</p>
            </div>
          </div>

          <div className="mt-4 border-2 border-navy bg-white">
            {ordersLoading ? (
              <div className="flex items-center gap-3 p-5 text-sm text-navy/70" role="status">
                <span className="h-4 w-4 animate-spin border-2 border-cobalt border-t-transparent" aria-hidden="true" />
                Loading payments…
              </div>
            ) : ordersError ? (
              <p role="alert" className="p-5 text-sm text-danger">{ordersError}</p>
            ) : orders.length === 0 ? (
              <p className="p-5 text-sm text-navy/70">
                No payments yet. Paid plans add credits to your account; each purchase appears here with its status.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <caption className="sr-only">Your payments</caption>
                  <thead className="border-b-2 border-navy bg-mist text-xs">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-bold">Date</th>
                      <th scope="col" className="px-4 py-2.5 font-bold">Receipt no.</th>
                      <th scope="col" className="px-4 py-2.5 font-bold">Plan</th>
                      <th scope="col" className="px-4 py-2.5 font-bold">Amount</th>
                      <th scope="col" className="px-4 py-2.5 font-bold">Credits</th>
                      <th scope="col" className="px-4 py-2.5 font-bold">Status</th>
                      <th scope="col" className="px-4 py-2.5 font-bold">Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => (
                      <tr key={order.id} className="border-b-2 border-navy/10 last:border-0">
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-navy/75">
                          {formatDate(order.paidAt || order.createdAt, { day: "numeric", month: "short", year: "numeric" })}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-navy/80">{receiptNumberFor(order)}</td>
                        <td className="px-4 py-3 font-semibold">{getPlan(order.plan).name}</td>
                        <td className="whitespace-nowrap px-4 py-3">{formatPrice(order.amount / 100, order.currency)}</td>
                        <td className="px-4 py-3">{order.credited ? `+${order.credits}` : `—`}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-block whitespace-nowrap border-2 border-navy px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[order.status] || "bg-white"}`}>
                            {order.status === "paid" ? "Paid" : order.status === "created" ? "Pending" : order.status === "failed" ? "Failed" : "Cancelled"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {order.status === "paid" ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDownloadReceipt(order)}
                                className="inline-flex items-center gap-1 border-2 border-navy bg-white px-2 py-1 text-xs font-bold hover:bg-mist focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
                              >
                                <FaDownload size={10} aria-hidden="true" />
                                Download
                              </button>
                              <button
                                type="button"
                                onClick={() => openReceipt(order, user)}
                                className="inline-flex items-center gap-1 text-xs font-bold text-cobalt underline underline-offset-2 hover:text-cobalt-deep"
                              >
                                <FaReceipt size={10} aria-hidden="true" />
                                View
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-navy/40">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="mt-3 text-xs text-navy/65">
            Receipts are available to download for every paid order. Need help with an order? Quote the receipt number when you{" "}
            <a
              href={`mailto:${import.meta.env.VITE_SUPPORT_EMAIL || "support@deploy.ai"}`}
              className="font-bold text-cobalt underline underline-offset-2"
            >
              contact support
              <FaArrowUpRightFromSquare size={9} className="ml-1 inline" aria-hidden="true" />
            </a>
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
