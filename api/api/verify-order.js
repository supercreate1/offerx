// GET /api/verify-order?order_id=FK...
// Confirms the real payment status with Cashfree after the redirect.
export default async function handler(req, res) {
  const orderId = req.query.order_id;
  if (!orderId) return res.status(400).json({ error: "order_id required" });

  const appId = process.env.CASHFREE_APP_ID;
  const secret = process.env.CASHFREE_SECRET_KEY;
  const env = process.env.CASHFREE_ENV === "production" ? "production" : "sandbox";
  if (!appId || !secret) return res.status(500).json({ error: "Cashfree keys are not set" });

  const base = env === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";

  const r = await fetch(base + "/orders/" + encodeURIComponent(orderId), {
    headers: { "x-client-id": appId, "x-client-secret": secret, "x-api-version": "2023-08-01" }
  });
  const data = await r.json();
  if (!r.ok) return res.status(r.status).json({ error: data.message || "Lookup failed" });

  return res.status(200).json({
    order_id: data.order_id,
    status: data.order_status,
    paid: data.order_status === "PAID",
    amount: data.order_amount
  });
}
