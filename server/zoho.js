// Zoho CRM (India data centre) access with a Self Client refresh token.
// Credentials come from .env and never leave this server.

const ACCOUNTS_URL = process.env.ZOHO_ACCOUNTS_URL || "https://accounts.zoho.in";
const API_URL = process.env.ZOHO_API_URL || "https://www.zohoapis.in";
const FIELDS = "Product_Name,Length,Width,Height,Weight";

let cachedToken = null; // { token, expires }

async function accessToken() {
  if (cachedToken && Date.now() < cachedToken.expires) return cachedToken.token;

  const { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN } = process.env;
  if (!ZOHO_CLIENT_ID || !ZOHO_CLIENT_SECRET || !ZOHO_REFRESH_TOKEN) {
    throw new Error(
      "Zoho credentials missing. Copy .env.example to .env and fill in ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET and ZOHO_REFRESH_TOKEN."
    );
  }

  const res = await fetch(`${ACCOUNTS_URL}/oauth/v2/token`, {
    method: "POST",
    body: new URLSearchParams({
      refresh_token: ZOHO_REFRESH_TOKEN,
      client_id: ZOHO_CLIENT_ID,
      client_secret: ZOHO_CLIENT_SECRET,
      grant_type: "refresh_token",
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(`Zoho login failed (${data.error || res.status}). Check the values in .env.`);
  }
  // Renew a minute before Zoho's expiry (normally 1 hour).
  cachedToken = { token: data.access_token, expires: Date.now() + ((data.expires_in || 3600) - 60) * 1000 };
  return cachedToken.token;
}

const num = (v) => {
  const n = Number(v);
  return v == null || v === "" || !Number.isFinite(n) ? null : n;
};

/** All CRM products: [{ name, length, width, height, weight }] (cm / grams). */
export async function fetchProducts() {
  const token = await accessToken();
  const products = [];
  let pageToken = null;

  do {
    const url = new URL(`${API_URL}/crm/v8/Products`);
    url.searchParams.set("fields", FIELDS);
    url.searchParams.set("per_page", "200");
    if (pageToken) url.searchParams.set("page_token", pageToken);

    const res = await fetch(url, { headers: { Authorization: `Zoho-oauthtoken ${token}` } });
    if (res.status === 204) break; // no records
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) cachedToken = null;
      throw new Error(`Zoho CRM error (${data.code || res.status}${data.message ? ": " + data.message : ""}).`);
    }

    for (const r of data.data || []) {
      products.push({
        name: r.Product_Name ?? "",
        length: num(r.Length),
        width: num(r.Width),
        height: num(r.Height),
        weight: num(r.Weight),
      });
    }
    pageToken = data.info?.more_records ? data.info.next_page_token : null;
  } while (pageToken);

  return products;
}
