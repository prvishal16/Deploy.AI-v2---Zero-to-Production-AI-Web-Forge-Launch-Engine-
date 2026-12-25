import { formatDate, formatPrice, getPlan } from "../config/plan.js";

const METHOD_LABELS = {
  card: "Card",
  upi: "UPI",
  netbanking: "Net banking",
  wallet: "Wallet",
  razorpay: "Razorpay",
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function receiptNumberFor(order) {
  if (order?.receiptNo) return String(order.receiptNo);
  const datePart = String(order?.createdAt || order?.paidAt || new Date().toISOString()).slice(0, 10).replace(/-/g, "");
  const suffix = String(order?.id || order?.razorpayOrderId || "000000")
    .replace(/[^a-z0-9]/gi, "")
    .slice(-6)
    .toUpperCase()
    .padStart(6, "0");
  return `DPL-${datePart}-${suffix}`;
}

export function receiptFileName(order) {
  return `DeployAI-receipt-${receiptNumberFor(order)}.html`;
}

export function methodLabel(method) {
  if (!method) return "—";
  return METHOD_LABELS[String(method).toLowerCase()] || String(method);
}

export function buildReceiptHtml(order, user) {
  const plan = getPlan(order.plan);
  const receiptNo = receiptNumberFor(order);
  const paidDate = order.paidAt || order.createdAt;
  const dateText = formatDate(paidDate, { day: "numeric", month: "long", year: "numeric" });
  const amount = formatPrice((order.amount || 0) / 100, order.currency || "INR");
  const billing = order.billing || {};
  const customerName = billing.name || user?.name || "Customer";
  const customerEmail = billing.email || user?.email || "";
  const addressLines = [billing.address, [billing.city, billing.state].filter(Boolean).join(", "), billing.pin ? `PIN ${billing.pin}` : "", billing.country || "India"]
    .filter((line) => String(line || "").trim())
    .map((line) => `<br>${escapeHtml(line)}`);
  const isPaid = order.status === "paid";
  const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL || "support@deploy.ai";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Receipt ${escapeHtml(receiptNo)} — Deploy.AI</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px 16px; background: #eef0fb; color: #10164f; font-family: "Segoe UI", system-ui, -apple-system, sans-serif; line-height: 1.5; }
  .sheet { max-width: 760px; margin: 0 auto; background: #ffffff; border: 2px solid #10164f; box-shadow: 8px 8px 0 0 #10164f; }
  .top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 16px; padding: 24px 28px; background: #10164f; color: #ffffff; }
  .brand { display: flex; align-items: center; gap: 10px; font-size: 20px; font-weight: 800; letter-spacing: -0.01em; }
  .brand span { display: inline-grid; place-items: center; width: 32px; height: 32px; border: 2px solid #ffffff; background: #ffd23f; color: #10164f; font-weight: 900; }
  .brand b { color: #ffd23f; }
  .tag { border: 2px solid #ffffff; padding: 4px 10px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; align-self: flex-start; }
  .body { padding: 28px; }
  h1 { margin: 0 0 4px; font-size: 26px; letter-spacing: -0.02em; }
  .muted { color: rgba(16, 22, 79, 0.65); font-size: 13px; }
  .meta { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 20px; margin: 18px 0 22px; padding-bottom: 20px; border-bottom: 2px solid rgba(16, 22, 79, 0.12); }
  .meta h2 { margin: 0 0 6px; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(16, 22, 79, 0.6); }
  .meta p { margin: 0; font-size: 14px; }
  .meta .value { font-weight: 700; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
  th { padding: 10px 12px; border: 2px solid #10164f; background: #eef0fb; text-align: left; font-size: 12px; letter-spacing: 0.04em; text-transform: uppercase; }
  th.right, td.right { text-align: right; }
  td { padding: 12px; border: 2px solid #10164f; font-size: 14px; vertical-align: top; }
  .item-title { font-weight: 700; }
  .item-sub { color: rgba(16, 22, 79, 0.65); font-size: 12px; margin-top: 2px; }
  .total-row td { background: #ffd23f; font-weight: 800; font-size: 16px; }
  .status { display: inline-block; border: 2px solid #10164f; padding: 2px 8px; font-size: 11px; font-weight: 700; background: #ffd23f; }
  .status.pending { background: #ffffff; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 6px; }
  .box { border: 2px solid rgba(16, 22, 79, 0.15); padding: 12px 14px; }
  .box h3 { margin: 0 0 6px; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(16, 22, 79, 0.6); }
  .box p { margin: 0; font-size: 13px; }
  .mono { font-family: ui-monospace, Consolas, monospace; font-size: 12px; word-break: break-all; }
  .foot { margin-top: 24px; padding-top: 16px; border-top: 2px solid rgba(16, 22, 79, 0.12); font-size: 12px; color: rgba(16, 22, 79, 0.65); }
  .foot p { margin: 0 0 4px; }
  @media (max-width: 560px) { .grid { grid-template-columns: 1fr; } .body { padding: 20px; } }
  @media print { body { background: #ffffff; padding: 0; } .sheet { border: 0; box-shadow: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div class="brand"><span>D</span>Deploy<b>.AI</b></div>
      <div class="tag">${isPaid ? "Paid" : escapeHtml(String(order.status || "Pending"))}</div>
    </div>
    <div class="body">
      <h1>Payment receipt</h1>
      <p class="muted">Thank you for building with Deploy.AI. Keep this receipt for your records.</p>

      <div class="meta">
        <div>
          <h2>Receipt number</h2>
          <p class="value mono">${escapeHtml(receiptNo)}</p>
        </div>
        <div>
          <h2>${isPaid ? "Paid on" : "Created on"}</h2>
          <p class="value">${escapeHtml(dateText || "—")}</p>
        </div>
        <div>
          <h2>Status</h2>
          <p><span class="status ${isPaid ? "" : "pending"}">${isPaid ? "Paid in full" : escapeHtml(String(order.status || "Pending"))}</span></p>
        </div>
      </div>

      <div class="grid" style="margin-bottom: 22px;">
        <div class="box">
          <h3>Billed to</h3>
          <p><strong>${escapeHtml(customerName)}</strong>${customerEmail ? `<br>${escapeHtml(customerEmail)}` : ""}${billing.phone ? `<br>${escapeHtml(billing.phone)}` : ""}${addressLines.join("")}${billing.gstin ? `<br>GSTIN: ${escapeHtml(billing.gstin)}` : ""}</p>
        </div>
        <div class="box">
          <h3>Sold by</h3>
          <p><strong>Deploy.AI</strong><br>AI website builder<br>India<br><span class="mono">${escapeHtml(supportEmail)}</span></p>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th class="right">Credits</th>
            <th class="right">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <div class="item-title">${escapeHtml(plan.name)} credit pack</div>
              <div class="item-sub">One-time purchase · credits never expire</div>
            </td>
            <td class="right">${Number(order.credits || plan.credits || 0).toLocaleString("en-IN")}</td>
            <td class="right">${escapeHtml(amount)}</td>
          </tr>
          <tr class="total-row">
            <td colspan="2">Total ${isPaid ? "paid" : "due"}</td>
            <td class="right">${escapeHtml(amount)}</td>
          </tr>
        </tbody>
      </table>

      <div class="grid">
        <div class="box">
          <h3>Payment method</h3>
          <p>${escapeHtml(methodLabel(order.paymentMethod))}${order.paymentMethod && order.paymentMethod !== "razorpay" ? ` · ${escapeHtml(order.currency || "INR")}` : ""}</p>
        </div>
        <div class="box">
          <h3>Payment reference</h3>
          <p class="mono">${escapeHtml(order.razorpayPaymentId || order.razorpayOrderId || order.id || "—")}</p>
        </div>
      </div>

      <div class="foot">
        <p>${isPaid ? `Credits of +${Number(order.credits || 0).toLocaleString("en-IN")} were added to ${escapeHtml(customerEmail || "your account")} after payment confirmation.` : "This receipt is for a payment that is not completed yet. No credits are added until payment succeeds."}</p>
        <p>Questions about this payment? Write to <strong>${escapeHtml(supportEmail)}</strong> quoting receipt number <strong>${escapeHtml(receiptNo)}</strong>.</p>
        <p>© 2026 prvishal16. All rights reserved.</p>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function downloadReceipt(order, user) {
  const html = buildReceiptHtml(order, user);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = receiptFileName(order);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return receiptFileName(order);
}

export function openReceipt(order, user) {
  const html = buildReceiptHtml(order, user);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const opened = window.open(url, "_blank", "noopener,noreferrer");
  if (!opened) {
    URL.revokeObjectURL(url);
    downloadReceipt(order, user);
    return false;
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
