import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchProducts } from "./zoho.js";

const app = express();

app.get("/api/products", async (_req, res) => {
  try {
    const products = await fetchProducts();
    res.json({ products, fetchedAt: new Date().toISOString() });
  } catch (e) {
    console.error("[/api/products]", e.message);
    res.status(502).json({ error: e.message });
  }
});

// After `npm run build`, this server also serves the app itself.
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
app.use(express.static(dist));

const PORT = Number(process.env.PORT) || 3001;
app.listen(PORT, "127.0.0.1", () => {
  console.log(`Billing tracker server on http://127.0.0.1:${PORT}`);
});
