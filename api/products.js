// Vercel serverless function: GET /api/products.
// Same response as the local Express route in server/index.js.
// Zoho credentials come from Vercel -> Project -> Settings -> Environment Variables.
import { fetchProducts } from "../server/zoho.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  res.setHeader("Cache-Control", "no-store");
  try {
    const products = await fetchProducts();
    res.status(200).json({ products, fetchedAt: new Date().toISOString() });
  } catch (e) {
    console.error("[/api/products]", e.message);
    res.status(502).json({ error: e.message });
  }
}
