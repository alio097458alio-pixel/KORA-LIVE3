/*
 * Kora Plus Live API client
 * After deploying Firebase Function, replace FUNCTION_URL below
 * with the HTTPS URL printed by Firebase.
 */
const KORA_API_FUNCTION_URL = "PASTE_YOUR_FIREBASE_FUNCTION_URL_HERE";

async function getKoraMatches({ status, date, page = 1 } = {}) {
  if (!KORA_API_FUNCTION_URL.startsWith("https://")) {
    throw new Error("Set KORA_API_FUNCTION_URL in public/kora-api.js first.");
  }

  const params = new URLSearchParams({ page: String(page) });
  if (status) params.set("status", status);
  if (date) params.set("date", date); // DDMMYYYY

  const response = await fetch(`${KORA_API_FUNCTION_URL}?${params.toString()}`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || `API error: ${response.status}`);
  }
  return data;
}

// Examples:
// const live = await getKoraMatches({ status: "live", page: 1 });
// const today = await getKoraMatches({ date: "25122026", page: 1 });
window.getKoraMatches = getKoraMatches;
