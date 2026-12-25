const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");

const RAPIDAPI_KEY = defineSecret("RAPIDAPI_KEY");
const RAPIDAPI_HOST = "football-live-streaming-api.p.rapidapi.com";
const API_BASE = `https://${RAPIDAPI_HOST}`;

function setCors(req, res) {
  const origin = req.get("origin") || "";
  const allowed = new Set([
    "https://korapluslive.online",
    "https://www.korapluslive.online",
    "http://localhost:5500",
    "http://127.0.0.1:5500",
  ]);

  if (allowed.has(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
  }
  res.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type");
  res.set("Access-Control-Max-Age", "3600");
}

exports.footballMatches = onRequest(
  {
    region: "us-central1",
    secrets: [RAPIDAPI_KEY],
    timeoutSeconds: 30,
    memory: "256MiB",
  },
  async (req, res) => {
    setCors(req, res);

    if (req.method === "OPTIONS") {
      return res.status(204).send("");
    }
    if (req.method !== "GET") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    try {
      const page = String(req.query.page || "1");
      if (!/^[1-9]\d{0,3}$/.test(page)) {
        return res.status(400).json({ error: "Invalid page" });
      }

      const params = new URLSearchParams({ page });

      if (req.query.status !== undefined) {
        const status = String(req.query.status);
        if (!["live", "vs"].includes(status)) {
          return res.status(400).json({ error: "status must be live or vs" });
        }
        params.set("status", status);
      }

      if (req.query.date !== undefined) {
        const date = String(req.query.date);
        if (!/^\d{8}$/.test(date)) {
          return res.status(400).json({ error: "date must use DDMMYYYY" });
        }
        params.set("date", date);
      }

      const upstream = await fetch(`${API_BASE}/matches?${params.toString()}`, {
        method: "GET",
        headers: {
          "X-RapidAPI-Key": RAPIDAPI_KEY.value(),
          "X-RapidAPI-Host": RAPIDAPI_HOST,
        },
      });

      const bodyText = await upstream.text();
      let body;
      try {
        body = JSON.parse(bodyText);
      } catch {
        body = { error: "Upstream returned a non-JSON response" };
      }

      if (!upstream.ok) {
        console.error("RapidAPI error", upstream.status, body);
        return res.status(upstream.status).json({
          error: "Football API request failed",
          upstreamStatus: upstream.status,
          details: body,
        });
      }

      // Short browser/CDN cache to reduce unnecessary API usage.
      res.set("Cache-Control", "public, max-age=30, s-maxage=30");
      return res.status(200).json(body);
    } catch (error) {
      console.error("footballMatches error", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  }
);
