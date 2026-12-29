// POST /api/create-order
// Creates a Cashfree Payment Link and returns its hosted URL.
// Links need no domain whitelisting.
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
  const linkId = "FK" + Date.now();

  const body = {
    link_id: linkId,
    link_amount: Math.round(value * 100) / 100,
    link_currency: "INR",
    link_purpose: "Order payment",
    customer_details: {
      customer_name: (customer && customer.name) || "Guest",
      customer_email: (customer && customer.email) || "guest@example.com",
      customer_phone: (customer && customer.phone) || "9999999999"
    },
    link_meta: { return_url: `${proto}://${host}/?order_id=${linkId}` },
    link_notify: { send_sms: false, send_email: false }
  };

  const base = env === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";

  try {
    const r = await fetch(base + "/links", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": appId,
        "x-client-secret": secret,
        "x-api-version": "2022-09-01"
      },
      body: JSON.stringify(body)
    });
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: data.message || "Cashfree rejected the link", detail: data });
    return res.status(200).json({ link_url: data.link_url, order_id: data.link_id, env });
  } catch (err) {
    return res.status(500).json({ error: "Could not reach Cashfree", detail: String(err) });
  }
}
