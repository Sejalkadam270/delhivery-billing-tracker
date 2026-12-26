// One-time Zoho setup: swaps a Self Client grant code for a refresh token and saves it to .env.
// Run in your own terminal:  npm run zoho:setup
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import readline from "node:readline";
import { stdin as input, stdout as output } from "node:process";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(root, ".env");
const examplePath = path.join(root, ".env.example");

function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const existing = fs.existsSync(envPath) ? parseEnv(fs.readFileSync(envPath, "utf8")) : {};
const env = {
  ZOHO_ACCOUNTS_URL: "https://accounts.zoho.in",
  ZOHO_API_URL: "https://www.zohoapis.in",
  PORT: "3001",
  ...existing,
};

// Read answers line by line (works both typed and piped).
const rl = readline.createInterface({ input, terminal: false });
const lines = rl[Symbol.asyncIterator]();
const question = async (prompt) => {
  output.write(prompt);
  const { value, done } = await lines.next();
  if (!done && !input.isTTY) output.write("\n");
  return done ? "" : value;
};
const ask = async (label, current) => {
  const hint = current ? " (press Enter to keep the saved one)" : "";
  const answer = (await question(`${label}${hint}: `)).trim();
  return answer || current || "";
};

console.log("\nZoho CRM setup (India data centre)");
console.log("Get these from https://api-console.zoho.in -> Self Client.");
console.log("Grant code scope: ZohoCRM.modules.products.READ\n");

const clientId = await ask("Client ID", env.ZOHO_CLIENT_ID);
const clientSecret = await ask("Client Secret", env.ZOHO_CLIENT_SECRET);
const code = (await question("Grant code (generate a fresh one, it expires in minutes): ")).trim();
rl.close();

if (!clientId || !clientSecret || !code) {
  console.error("\nClient ID, Client Secret and grant code are all required. Nothing saved.");
  process.exit(1);
}

const res = await fetch(`${env.ZOHO_ACCOUNTS_URL}/oauth/v2/token`, {
  method: "POST",
  body: new URLSearchParams({ grant_type: "authorization_code", client_id: clientId, client_secret: clientSecret, code }),
});
const data = await res.json().catch(() => ({}));

if (!data.refresh_token) {
  const why = data.error || `HTTP ${res.status}`;
  console.error(`\nZoho did not return a refresh token (${why}). Nothing saved.`);
  if (why === "invalid_code") console.error("The grant code expired or was already used. Generate a new one and run this again quickly.");
  if (why === "invalid_client") console.error("Client ID or Client Secret is wrong.");
  if (data.access_token) console.error("This code was already used once. Generate a new grant code.");
  process.exit(1);
}

env.ZOHO_CLIENT_ID = clientId;
env.ZOHO_CLIENT_SECRET = clientSecret;
env.ZOHO_REFRESH_TOKEN = data.refresh_token;

// Write .env in the same layout as .env.example, keeping any extra keys.
const template = fs.existsSync(examplePath) ? fs.readFileSync(examplePath, "utf8") : "";
const written = new Set();
let text = template.replace(/^([A-Z0-9_]+)=.*$/gm, (_, key) => {
  written.add(key);
  return `${key}=${env[key] ?? ""}`;
});
for (const [key, value] of Object.entries(env)) if (!written.has(key)) text += `\n${key}=${value}`;
fs.writeFileSync(envPath, text.trimEnd() + "\n");

console.log("\n✓ Refresh token saved to .env");
if (data.api_domain && data.api_domain !== env.ZOHO_API_URL) {
  console.log(`Note: Zoho says your API domain is ${data.api_domain}. Update ZOHO_API_URL in .env to match.`);
}
console.log("Now restart the server: npm start\n");
