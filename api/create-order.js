// POST /api/create-order
// Creates a Cashfree order server-side so the secret key never reaches the browser.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const appId = process.env.CASHFREE_APP_ID;
  const secret = process.env.CASHFREE_SECRET_KEY;
  const env = process.env.CASHFREE_ENV === "production" ? "production" : "sandbox";
  if (!appId || !secret) return res.status(500).json({ error: "Cashfree keys are not set" });

  const { amount, customer } = req.body || {};
  const value = Number(amount);
  if (!value || value < 1) return res.status(400).json({ error: "Invalid amount" });

  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const orderId = "FK" + Date.now() + Math.floor(100 + Math.random() * 899);

  const body = {
    order_id: orderId,
    order_amount: Math.round(value * 100) / 100,
    order_currency: "INR",
    customer_details: {
      customer_id: "cust_" + Date.now(),
      customer_name: (customer && customer.name) || "Guest",
      customer_email: (customer && customer.email) || "guest@example.com",
      customer_phone: (customer && customer.phone) || "9999999999"
    },
    order_meta: { return_url: `${proto}://${host}/?order_id=${orderId}` },
    order_note: "Diwali sale order"
  };

  const base = env === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";

  try {
    const r = await fetch(base + "/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": appId,
        "x-client-secret": secret,
        "x-api-version": "2023-08-01"
      },
      body: JSON.stringify(body)
    });
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: data.message || "Cashfree rejected the order", detail: data });
    return res.status(200).json({ payment_session_id: data.payment_session_id, order_id: data.order_id, env });
  } catch (err) {
    return res.status(500).json({ error: "Could not reach Cashfree", detail: String(err) });
  }
}
